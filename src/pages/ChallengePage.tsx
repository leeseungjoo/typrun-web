import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { challengeApi, type ChallengeInfo } from '../api/challenge';
import { PlayIcon } from '../components/heist/HeistIcons';
import '../components/heist/heistMenu.css';
import { acceptChallenge, normalizeChallengeCode } from '../lib/challengeCtx';
import { heistSfx } from '../lib/heistSfx';
import { sound } from '../lib/sound';
import { track } from '../lib/track';

type PageState = { status: 'loading' } | { status: 'ready'; info: ChallengeInfo } | { status: 'gone'; message: string };

// 도전장 받는 화면(/c/<code>) — "○○ 님이 보낸 도전장, 1,850점을 넘어 보세요". 가입 없이 바로 그 리그를 친다(2026-12-02).
// 도전을 받으면 탭 저장소에 붙들어 두고(lib/challengeCtx), 그 리그의 결과 화면이 넘었는지 견준다. 게임 자체는 평소와 같은 일반 게임이다.
export default function ChallengePage() {
  const nav = useNavigate();
  const { t } = useTranslation();
  const { code: rawCode } = useParams();
  const code = normalizeChallengeCode(rawCode);
  const [state, setState] = useState<PageState>({ status: 'loading' });

  useEffect(() => {
    if (!code) {
      setState({ status: 'gone', message: t('challenge.badLink') });
      return undefined;
    }
    let alive = true;
    setState({ status: 'loading' });
    challengeApi
      .get(code)
      .then((info) => {
        if (!alive) return;
        setState({ status: 'ready', info });
        track('challenge_open', code);
      })
      .catch((e: unknown) => {
        if (alive) setState({ status: 'gone', message: e instanceof Error ? e.message : String(e) });
      });
    return () => {
      alive = false;
    };
  }, [code, t]);

  useEffect(() => {
    sound.preload(['click']);
  }, []);

  const accept = (info: ChallengeInfo) => {
    sound.play('click');
    heistSfx.unlock(); // 게임 효과음이 첫 단어부터 나게, 누르는 순간 소리 장치를 깨운다
    acceptChallenge({ code: info.code, categorySeq: info.category_seq, score: info.score, sender: info.sender, acceptedAt: Date.now() });
    track('challenge_play', info.code);
    nav(`/game/${info.category_seq}`);
  };

  return (
    <div className="min-h-screen px-5 pt-16 pb-8 max-w-md mx-auto flex flex-col items-center justify-center text-center">
      {state.status === 'loading' && <p className="text-white/60" role="status">{t('challenge.loading')}</p>}

      {state.status === 'gone' && (
        <div className="hm-panel p-6 w-full" role="alert">
          <p className="text-white/85 [word-break:keep-all]">{state.message}</p>
          <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
            <button type="button" className="hm-btn hm-btn--go" onClick={() => nav('/league')}>
              {t('challenge.pickLeague')}
            </button>
            <button type="button" className="btn-ghost text-sm" onClick={() => nav('/')}>
              {t('challenge.home')}
            </button>
          </div>
        </div>
      )}

      {state.status === 'ready' && (
        <>
          <section className="hm-panel p-6 w-full">
            <p className="hm-daily-kicker">{t('challenge.kicker')}</p>
            <p className="text-sm text-white/80 mt-2 [word-break:keep-all] [overflow-wrap:anywhere]">
              {state.info.sender ? t('challenge.from', { name: state.info.sender }) : t('challenge.fromGuest')}
            </p>
            <div className="font-impact text-6xl md:text-7xl text-[var(--hm-amber)] leading-none mt-3 tabular-nums drop-shadow-[0_3px_0_rgba(0,0,0,0.45)]">
              {state.info.score.toLocaleString()}
            </div>
            <p className="text-base font-bold mt-2 [word-break:keep-all]">{t('challenge.beat')}</p>
            <p className="text-xs text-white/60 mt-3 [word-break:keep-all]">
              {t('challenge.league', { league: state.info.category_name })} · {t('challenge.record', { wpm: state.info.wpm, accuracy: Math.round(state.info.accuracy) })}
            </p>
          </section>

          <button type="button" className="hm-btn hm-btn--go hm-btn--tall w-full mt-4" onClick={() => accept(state.info)}>
            <PlayIcon />
            <span className="hm-btn-text">
              {t('challenge.accept')}
              <small>{t('challenge.acceptSub')}</small>
            </span>
          </button>
          <button type="button" className="btn-ghost text-sm mt-3 bg-[rgba(11,16,38,0.62)]" onClick={() => nav('/')}>
            {t('challenge.home')}
          </button>
        </>
      )}
    </div>
  );
}
