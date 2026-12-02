import { useTranslation } from 'react-i18next';
import { SOCIAL_PROVIDERS, type SocialProvider } from '../../lib/socialLogin';

interface GuestSavePanelProps {
  onSocial: (provider: SocialProvider) => void;
  onEmail: () => void;
  onPreviewCard: () => void;
}

function Check() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" className="shrink-0 mt-0.5 text-accent" aria-hidden>
      <path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * 타자 테스트 결과의 비회원 안내 — 가입하면 무엇이 남는지 세 가지를 보여 주고 바로 로그인하게 한다.
 * 로그인하고 돌아오면 방금 친 기록이 자동으로 저장된다(lib/typingPending).
 */
export default function GuestSavePanel({ onSocial, onEmail, onPreviewCard }: GuestSavePanelProps) {
  const { t } = useTranslation();
  return (
    <section className="card !p-4 w-full max-w-md text-left" aria-label={t('result.guestTitle')}>
      <h3 className="text-base font-bold text-center [word-break:keep-all]">{t('result.guestTitle')}</h3>
      <ul className="mt-3 flex flex-col gap-1.5 text-sm text-white/85">
        <li className="flex gap-2"><Check /><span className="[word-break:keep-all]">{t('result.benefitTrend')}</span></li>
        <li className="flex gap-2"><Check /><span className="[word-break:keep-all]">{t('result.benefitRank')}</span></li>
        <li className="flex gap-2">
          <Check />
          <span className="[word-break:keep-all]">
            {t('result.benefitCard')}{' '}
            <button type="button" className="underline underline-offset-2 text-accent hover:brightness-110" onClick={onPreviewCard}>
              {t('result.previewCard')}
            </button>
          </span>
        </li>
      </ul>
      <div className="grid grid-cols-3 gap-2 mt-4">
        {SOCIAL_PROVIDERS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onSocial(p.id)}
            aria-label={t('auth.continueWith', { provider: p.name })}
            className={`py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98] ${p.cls}`}
          >
            <span aria-hidden>{p.icon}</span>
            <span aria-hidden>{p.name}</span>
          </button>
        ))}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
        <button type="button" className="text-xs text-white/70 underline underline-offset-2 hover:text-white" onClick={onEmail}>
          {t('gameover.loginWithEmail')}
        </button>
        <span className="text-[11px] text-white/50">{t('result.autoSaveHint')}</span>
      </div>
    </section>
  );
}
