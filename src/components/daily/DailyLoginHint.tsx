import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { markClaimIntent } from '../../lib/dailyClaim';
import { SOCIAL_PROVIDERS, startSocialLogin, type SocialProvider } from '../../lib/socialLogin';
import { track } from '../../lib/track';

interface DailyLoginHintProps {
  /** 지금 보고 있는 도전(서버 날짜·리그) — 로그인 뒤 이 도전의 손님 기록을 옮긴다 */
  date: string;
  categorySeq: number;
  /** 오늘 손님으로 친 기록이 있는지(문구가 달라진다) */
  hasRecord: boolean;
  className?: string;
}

/** 로그인하고 돌아올 자리 — 도전 화면이 손님 기록을 내 이름으로 옮긴다(lib/dailyClaim) */
const RETURN_PATH = '/daily';

/**
 * 오늘의 도전 비회원 안내 — "손님 #A3F2 대신 내 이름으로 올리기". 도전 시작 화면과 결과 화면이 같이 쓴다.
 * ⚠ 일반 게임의 typrun_pending_result·score_save 와 무관하다. 로그인 뒤에도 기록은 /api/daily/claim 으로만 옮긴다.
 */
export default function DailyLoginHint({ date, categorySeq, hasRecord, className = '' }: DailyLoginHintProps) {
  const nav = useNavigate();
  const { t } = useTranslation();

  const social = (provider: SocialProvider) => {
    markClaimIntent(date, categorySeq);
    startSocialLogin(provider, RETURN_PATH, 'daily');
  };
  const email = () => {
    markClaimIntent(date, categorySeq);
    track('cta_login', 'email|daily');
    nav('/login', { state: { from: RETURN_PATH } });
  };

  return (
    <section className={`hm-panel p-4 w-full text-center ${className}`} aria-label={t('daily.loginHint')}>
      <p className="text-sm text-white/90 [word-break:keep-all]">{t(hasRecord ? 'daily.claimHint' : 'daily.loginHint')}</p>
      <div className="grid grid-cols-3 gap-2 mt-3">
        {SOCIAL_PROVIDERS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => social(p.id)}
            aria-label={t('auth.continueWith', { provider: p.name })}
            className={`py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98] ${p.cls}`}
          >
            <span aria-hidden>{p.icon}</span>
            <span aria-hidden>{p.name}</span>
          </button>
        ))}
      </div>
      <button type="button" className="mt-2.5 text-xs text-white/70 underline underline-offset-2 hover:text-white" onClick={email}>
        {t('gameover.loginWithEmail')}
      </button>
    </section>
  );
}
