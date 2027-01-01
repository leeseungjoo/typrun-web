// 타자 레이스(거리제) — 단어를 모두 입력해 결승선까지. M1: 싱글 플레이 + 라이브 트랙 + 완주 WPM + 로컬 PB.
// 실시간 대결(M2)·온라인 리더보드(서버 권위 채점, M3)는 후속. 현행 서버를 dumb-relay로 유지하는 게 이 모드의 핵심.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { useRace } from '../hooks/useRace';
import { useEnterMotion } from '../lib/enterMotion';
import { track } from '../lib/track';
import { RACE_DISTANCES, type RaceDistance, type RaceResult } from '../lib/race/raceScore';
import type { TestLocale } from '../lib/typingTest/score';
import Segmented from '../components/typing/Segmented';
import StatTile from '../components/typing/StatTile';
import TypeStream from '../components/typing/TypeStream';
import RaceTrack from '../components/race/RaceTrack';
import { CrownIcon, HomeIcon, RefreshIcon } from '../components/heist/LineIcons';
import '../components/heist/heistMenu.css';
import '../components/heist/nightPage.css';

interface PB {
  speed: number;
  finishMs: number;
}

function pbKey(locale: TestLocale, distance: RaceDistance): string {
  return `typrun_race_pb_${locale}_${distance}`;
}

function loadPB(locale: TestLocale, distance: RaceDistance): PB | null {
  try {
    const raw = localStorage.getItem(pbKey(locale, distance));
    if (!raw) return null;
    const v = JSON.parse(raw) as PB;
    if (typeof v.speed === 'number' && typeof v.finishMs === 'number') return v;
    return null;
  } catch {
    return null;
  }
}

function savePB(locale: TestLocale, distance: RaceDistance, pb: PB): void {
  try {
    localStorage.setItem(pbKey(locale, distance), JSON.stringify(pb));
  } catch {
    /* ignore */
  }
}

export default function RacePage() {
  const nav = useNavigate();
  const { t, i18n } = useTranslation();
  const [locale, setLocale] = useState<TestLocale>(i18n.language?.startsWith('en') ? 'en' : 'ko');
  const [distance, setDistance] = useState<RaceDistance>(30);
  const [focused, setFocused] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  const race = useRace(locale, distance);

  // 완주 시 로컬 PB 갱신(의심 기록 제외). result 객체는 판마다 새로 생성 → ref 로 1회만 처리.
  const [pb, setPb] = useState<PB | null>(() => loadPB(locale, distance));
  const [isNewBest, setIsNewBest] = useState(false);
  const handledResultRef = useRef<RaceResult | null>(null);

  useEffect(() => {
    // 언어/거리 변경 시 해당 PB 로 갱신
    setPb(loadPB(locale, distance));
    setIsNewBest(false);
  }, [locale, distance]);

  useEffect(() => {
    const r = race.result;
    if (race.status !== 'done' || !r) return;
    if (handledResultRef.current === r) return;
    handledResultRef.current = r;
    if (r.suspicious) {
      setIsNewBest(false);
      return;
    }
    const prev = loadPB(locale, distance);
    const better = !prev || r.speed > prev.speed;
    if (better) {
      const next: PB = { speed: r.speed, finishMs: r.finishMs };
      savePB(locale, distance, next);
      setPb(next);
      setIsNewBest(true);
    } else {
      setIsNewBest(false);
    }
  }, [race.status, race.result, locale, distance]);

  // 퍼널 측정: 첫 타격으로 레이스 시작 시 1회 기록(게스트 포함). idle 에서 리셋.
  const trackedRef = useRef(false);
  useEffect(() => {
    if (race.status === 'running' && !trackedRef.current) {
      trackedRef.current = true;
      track('play_race', locale);
    } else if (race.status === 'idle') {
      trackedRef.current = false;
    }
  }, [race.status, locale]);

  const focusInput = () => inputRef.current?.focus();
  useEffect(() => {
    if (race.status === 'idle') focusInput();
  }, [race.status, locale, distance]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab' || e.key === 'Escape') {
      e.preventDefault();
      race.restart();
      return;
    }
    race.onKeyDown(e);
  };

  return (
    <div className="np-page tt-page">
      <h1 className="hm-page-title">{t('race.title')}</h1>
      <p className="hm-page-sub">{t('race.sub')}</p>

      {/* 컨트롤 — 콘텐츠 언어 / 거리 */}
      <div className="tt-controls">
        <Segmented
          options={[
            { value: 'ko', label: t('test.langKo') },
            { value: 'en', label: t('test.langEn') },
          ]}
          value={locale}
          onChange={(v) => setLocale(v as TestLocale)}
        />
        <Segmented
          options={RACE_DISTANCES.map((d) => ({ value: d, label: t('race.words', { n: d }) }))}
          value={distance}
          onChange={(v) => setDistance(v as RaceDistance)}
        />
      </div>

      {race.status === 'done' && race.result ? (
        <ResultCard
          result={race.result}
          pb={pb}
          isNewBest={isNewBest}
          onRestart={race.restart}
          onHome={() => nav('/')}
        />
      ) : (
        <>
          <div className="np-panel tt-panel" onClick={focusInput}>
            {/* 라이브 속도 + 트랙 */}
            <div className="tt-meters tt-meters--race">
              <div><RaceTrack progress={race.progress} done={false} label={t('race.you')} /></div>
              <div className="tt-meter"><b>{race.liveSpeed}</b>{t(locale === 'ko' ? 'test.unitKo' : 'test.unitEn')}</div>
            </div>

            {/* 단어 영역 — 공용 TypeStream + 입력 오버레이 */}
            <div className="tt-stage">
            <TypeStream
              words={race.words}
              wordIndex={race.wordIndex}
              current={race.current}
              typedWords={race.typedWords}
              locale={locale}
              focused={focused}
            />
            {!focused && <div className="tt-wake"><span>{t('test.focus')}</span></div>}
            <input
              ref={inputRef}
              autoFocus
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              value={race.current}
              onChange={(e) => race.onInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onCompositionStart={race.onCompositionStart}
              onCompositionEnd={race.onCompositionEnd}
              onPaste={(e) => e.preventDefault()}
              onDrop={(e) => e.preventDefault()}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              className="tt-input"
              aria-label={t('race.title')}
            />
            </div>
          </div>

          {/* 하단 액션 + 안내 */}
          <div className="tt-actions">
            <button
              type="button"
              className="np-btn"
              onClick={() => {
                race.restart();
                inputRef.current?.focus();
              }}
            >
              <RefreshIcon />{t('race.restart')}<kbd className="np-key">Tab</kbd>
            </button>
            <button type="button" className="np-btn" onClick={() => nav('/')}><HomeIcon />{t('race.home')}</button>
          </div>
          <p className="np-caption mt-4">{t('race.go')}</p>
        </>
      )}
    </div>
  );
}

function ResultCard({
  result,
  pb,
  isNewBest,
  onRestart,
  onHome,
}: {
  result: RaceResult;
  pb: PB | null;
  isNewBest: boolean;
  onRestart: () => void;
  onHome: () => void;
}) {
  const { t } = useTranslation();
  const enter = useEnterMotion(0);
  const inSeconds = (ms: number) => t('test.sec', { n: (ms / 1000).toFixed(1) });
  return (
    <motion.div {...enter} className="np-panel tr-main rc-panel">
      <RaceTrack progress={1} done label={t('race.you')} />
      <p className="tr-speed"><b>{result.speed}</b>{t(result.locale === 'ko' ? 'test.unitKo' : 'test.unitEn')}</p>
      <dl className="tr-tiles">
        <StatTile label={t('race.finishTime')} value={inSeconds(result.finishMs)} />
        <StatTile label={t('test.accuracy')} value={`${result.accuracy}%`} />
        <StatTile label={t('test.consistency')} value={`${result.consistency}%`} />
      </dl>

      {/* 의심 기록 / 신기록 / 이 기기의 최고 기록 */}
      {result.suspicious && <p className="tr-note is-bad">{t('race.suspicious')}</p>}
      {!result.suspicious && isNewBest && <p className="tr-best"><CrownIcon />{t('race.newBest')}</p>}
      {!result.suspicious && !isNewBest && pb && (
        <p className="tr-note">{t('race.bestSpeed')} {pb.speed} · {t('race.bestTime')} {inSeconds(pb.finishMs)}</p>
      )}
      <p className="tr-chars">{t('race.localOnly')}</p>

      <div className="rc-actions">
        <button type="button" className="hm-btn hm-btn--go hm-btn--compact" onClick={onRestart}><RefreshIcon />{t('race.restart')}</button>
        <button type="button" className="np-btn" onClick={onHome}><HomeIcon />{t('race.home')}</button>
      </div>
    </motion.div>
  );
}
