// 타자 테스트(monkeytype식) — 깔끔/즉시시작/무로그인. locale-aware(한글 타수 · 영문 WPM).
// UI 문자열은 i18n(t), 콘텐츠 언어(한글/English) 토글은 별개. 콘텐츠 기본값은 UI 언어를 따른다.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useTypingTest } from '../hooks/useTypingTest';
import { track } from '../lib/track';
import { metaLine } from '../lib/eventMeta';
import { useAuth } from '../contexts/AuthContext';
import { typingApi } from '../api/typing';
import Segmented from '../components/typing/Segmented';
import TypeStream from '../components/typing/TypeStream';
import TypingCardModal from '../components/typing/TypingCardModal';
import TypingResultCard, { type SaveState } from '../components/typing/TypingResultCard';
import { startSocialLogin, type SocialProvider } from '../lib/socialLogin';
import type { CardInput } from '../lib/typingCardModel';
import { clearPendingTyping, peekPendingTyping, stashPendingTyping } from '../lib/typingPending';
import { fromServerRecent, recordTypingPoint, summarizeTrend, type TrendSummary } from '../lib/typingTrend';
import type { TestLocale, TestResult } from '../lib/typingTest/score';

const DURATIONS = [15, 30, 60];
/** 로그인하고 돌아올 자리 — 방금 친 기록을 되살려 저장한다(lib/typingPending) */
const RETURN_PATH = '/test';

export default function TypingTestPage() {
  const nav = useNavigate();
  const { t, i18n } = useTranslation();
  const [locale, setLocale] = useState<TestLocale>(i18n.language?.startsWith('en') ? 'en' : 'ko');
  const [duration, setDuration] = useState(30);
  const [focused, setFocused] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  const test = useTypingTest(locale, duration);
  const { user, loading: authLoading } = useAuth();
  const [saveState, setSaveState] = useState<SaveState>({ saving: false });
  const [trend, setTrend] = useState<TrendSummary | null>(null);
  // 로그인하러 다녀온 사이 붙들어 둔 결과 — 돌아오면 다시 보여 주고 계정에 저장한다
  const [restored, setRestored] = useState<TestResult | null>(null);
  const [finishedAt, setFinishedAt] = useState(() => new Date().toISOString());
  const [cardInput, setCardInput] = useState<CardInput | null>(null);
  const savedResultRef = useRef<TestResult | null>(null);
  const pendingCheckedRef = useRef(false);
  // 지금 화면에 떠 있는 결과 — 저장 응답이 늦게 와도 다음 판의 화면을 덮어쓰지 않게 한다
  const activeResultRef = useRef<TestResult | null>(null);

  // 계정에 저장하고, 저장된 뒤의 계정 기록으로 타수 변화를 그린다.
  const saveToAccount = useCallback(async (r: TestResult) => {
    activeResultRef.current = r;
    setSaveState({ saving: true });
    setTrend(null);
    try {
      const res = await typingApi.saveResult({
        locale: r.locale,
        mode: r.durationSec,
        speed: r.speed,
        raw: r.raw,
        accuracy: r.accuracy,
        consistency: r.consistency,
        correct_chars: r.chars.correct,
        incorrect_chars: r.chars.incorrect,
        extra_chars: r.chars.extra,
        missed_chars: r.chars.missed,
      });
      // 저장됐으니 로그인하러 가며 붙들어 둔 결과는 이제 필요 없다
      clearPendingTyping();
      if (activeResultRef.current !== r) return;
      setSaveState({ saving: false, res });
    } catch (e) {
      if (activeResultRef.current === r) setSaveState({ saving: false, err: String(e) });
      return;
    }
    try {
      const stats = await typingApi.myStats();
      if (activeResultRef.current !== r) return;
      setTrend(summarizeTrend(fromServerRecent(stats.recent), r.locale, r.durationSec));
    } catch {
      /* 변화 그래프만 못 그린다 — 기록은 저장됐다 */
    }
  }, []);

  // 테스트가 끝나면 결과를 한 번만 처리한다. result 객체는 판마다 새로 생성 → ref 로 중복 방지.
  //  · 회원: 계정에 저장 → 계정 기록으로 타수 변화
  //  · 비회원: 이 브라우저 기록으로 타수 변화(로그인 버튼을 누르면 그때 결과를 붙들어 둔다)
  useEffect(() => {
    const r = test.result;
    if (test.status !== 'done' || !r) return;
    if (authLoading) return;
    if (savedResultRef.current === r) return;
    savedResultRef.current = r;
    const at = new Date().toISOString();
    setFinishedAt(at);
    setRestored(null);
    if (user) {
      void saveToAccount(r);
      return;
    }
    // 비회원 기록만 이 브라우저에 남긴다 — 회원 기록은 계정에 있고, 같은 PC 의 다른 사람 그래프에 섞이면 안 된다
    const history = recordTypingPoint({ locale: r.locale, mode: r.durationSec, speed: r.speed, accuracy: r.accuracy, at });
    activeResultRef.current = r;
    setSaveState({ saving: false });
    setTrend(summarizeTrend(history, r.locale, r.durationSec));
  }, [test.status, test.result, user, authLoading, saveToAccount]);

  // 로그인하고 돌아왔으면 붙들어 둔 결과를 되살려 계정에 저장한다(화면을 열 때 한 번만 본다).
  // 저장에 실패하면 붙들어 둔 결과가 남아 있어 '다시 저장'이나 다음 방문 때 다시 시도된다.
  useEffect(() => {
    if (authLoading || !user || pendingCheckedRef.current) return;
    pendingCheckedRef.current = true;
    const pending = peekPendingTyping();
    if (!pending) return;
    setLocale(pending.result.locale);
    setDuration(pending.result.durationSec);
    setFinishedAt(pending.finishedAt);
    setRestored(pending.result);
    void saveToAccount(pending.result);
  }, [authLoading, user, saveToAccount]);

  // 화면에 보여 줄 결과 — 방금 끝난 판, 없으면 로그인 뒤 되살린 결과(새 판을 시작하기 전까지)
  const shownResult = test.status === 'done' && test.result ? test.result : test.status === 'idle' ? restored : null;

  const clearResult = () => {
    activeResultRef.current = null;
    setRestored(null);
    setTrend(null);
    setCardInput(null);
  };
  const restartFromResult = () => {
    clearResult();
    test.restart();
  };
  const openCard = (r: TestResult) =>
    setCardInput({ nickname: user?.nickname ?? null, locale: r.locale, mode: r.durationSec, speed: r.speed, accuracy: r.accuracy, at: finishedAt });
  // 로그인하러 가기 직전에 지금 보이는 결과를 붙들어 둔다 — 돌아오면 계정에 저장된다
  const loginWithSocial = (provider: SocialProvider, meta: string) => {
    if (shownResult) stashPendingTyping(shownResult, finishedAt);
    startSocialLogin(provider, RETURN_PATH, meta);
  };
  const loginWithEmail = () => {
    if (shownResult) stashPendingTyping(shownResult, finishedAt);
    track('cta_login', 'email|typing');
    nav('/login', { state: { from: RETURN_PATH } });
  };

  const focusInput = () => inputRef.current?.focus();

  // 퍼널 측정: 첫 타격으로 테스트 시작(running) 시 1회 기록(게스트 포함). 다음 판 위해 idle 에서 리셋.
  const typingTrackedRef = useRef(false);
  useEffect(() => {
    if (test.status === 'running' && !typingTrackedRef.current) {
      typingTrackedRef.current = true;
      track('play_typing', locale);
    } else if (test.status === 'done' && typingTrackedRef.current) {
      typingTrackedRef.current = false;
      track('round_end', metaLine({ k: 'typing', ui: i18n.language, lang: locale, r: 'time', t: duration }));
    } else if (test.status === 'idle') {
      typingTrackedRef.current = false;
    }
  }, [test.status, locale, duration, i18n.language]);

  // 테스트 리셋(언어/시간 변경, 다시하기) 후 입력창 포커스
  useEffect(() => {
    if (test.status === 'idle') focusInput();
  }, [test.status, locale, duration]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab' || e.key === 'Escape') {
      e.preventDefault();
      restartFromResult();
      return;
    }
    test.onKeyDown(e);
  };

  // 모바일: 세로 중앙정렬하면 단어가 화면 한가운데→키보드에 가림. 상단정렬로 올려 키보드 위에 둔다. md+는 기존 중앙.
  return (
    <div className="min-h-screen flex flex-col items-center justify-start md:justify-center px-6 pt-20 pb-12 md:py-12">
      {/* 헤더 */}
      <div className="text-center mb-6">
        <h1 className="font-impact text-4xl md:text-5xl tracking-wide">{t('test.title')}</h1>
        <p className="text-white/45 text-sm mt-1">{t('test.sub')}</p>
      </div>

      {/* 컨트롤 — 콘텐츠 언어 / 시간 */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-7">
        <Segmented
          options={[
            { value: 'ko', label: t('test.langKo') },
            { value: 'en', label: t('test.langEn') },
          ]}
          value={locale}
          onChange={(v) => {
            if (v === locale) return; // 같은 값을 다시 누르면 테스트가 초기화되지 않으므로 결과도 그대로 둔다
            clearResult();
            setLocale(v as TestLocale);
          }}
        />
        <span className="w-px h-5 bg-white/15 mx-1" />
        <Segmented
          options={DURATIONS.map((d) => ({ value: d, label: `${d}s` }))}
          value={duration}
          onChange={(v) => {
            if (v === duration) return;
            clearResult();
            setDuration(v as number);
          }}
        />
      </div>

      {shownResult ? (
        <TypingResultCard
          result={shownResult}
          saveState={saveState}
          isLoggedIn={!!user}
          trend={trend}
          onRestart={restartFromResult}
          onStats={() => nav('/test/stats')}
          onLeaderboard={() => nav('/test/leaderboard')}
          onCard={() => openCard(shownResult)}
          onRetrySave={() => void saveToAccount(shownResult)}
          onSocialLogin={(provider) => loginWithSocial(provider, 'typing')}
          onEmailLogin={loginWithEmail}
        />
      ) : (
        <>
          {/* 라이브 통계 */}
          <div className="flex items-end gap-6 mb-4 h-12">
            <div className="text-center">
              <div className="font-impact text-3xl text-accent tabular-nums leading-none">
                {test.remainingSec}
              </div>
              <div className="text-[10px] text-white/40 mt-0.5">{t('test.time')}</div>
            </div>
            <div className="text-center">
              <div className="font-impact text-3xl text-white tabular-nums leading-none">
                {test.liveSpeed}
              </div>
              <div className="text-[10px] text-white/40 mt-0.5">
                {t(locale === 'ko' ? 'test.unitKo' : 'test.unitEn')}
              </div>
            </div>
          </div>

          {/* 단어 영역 — 단일 라인 가로 스크롤(타자기식). 공용 TypeStream 사용. */}
          <div
            className="relative w-full max-w-4xl cursor-text"
            onClick={focusInput}
          >
            <TypeStream
              words={test.words}
              wordIndex={test.wordIndex}
              current={test.current}
              typedWords={test.typedWords}
              locale={locale}
              focused={focused}
            />

            {!focused && (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="px-4 py-2 rounded-full bg-ink/70 border border-white/15 text-white/70 text-sm backdrop-blur">
                  {t('test.focus')}
                </span>
              </div>
            )}

            <input
              ref={inputRef}
              autoFocus
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              value={test.current}
              onChange={(e) => test.onInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onCompositionStart={test.onCompositionStart}
              onCompositionEnd={test.onCompositionEnd}
              onPaste={(e) => e.preventDefault()}
              onDrop={(e) => e.preventDefault()}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              className="absolute inset-0 w-full h-full opacity-0 cursor-text"
              style={{ caretColor: 'transparent' }}
              aria-label={t('test.title')}
            />
          </div>

          {/* 하단 액션 */}
          <div className="flex flex-wrap items-center justify-center gap-3 mt-8">
            <button
              className="btn-ghost text-sm"
              onClick={() => {
                test.restart();
                inputRef.current?.focus(); // 진행 중 입력칸은 마운트돼 있어 제스처 내 focus → 모바일 키보드 유지
              }}
            >
              ↻ {t('test.restart')}
            </button>
            <button className="btn-ghost text-sm" onClick={() => nav('/test/stats')}>
              {t('result.myRecords')}
            </button>
            <button className="btn-ghost text-sm" onClick={() => nav('/test/leaderboard')}>
              {t('result.leaderboard')}
            </button>
            <button className="btn-ghost text-sm" onClick={() => nav('/')}>
              {t('test.home')}
            </button>
          </div>
        </>
      )}

      {cardInput && (
        <TypingCardModal
          input={cardInput}
          onClose={() => setCardInput(null)}
          onLogin={(provider) => loginWithSocial(provider, 'typing_card')}
        />
      )}
    </div>
  );
}
