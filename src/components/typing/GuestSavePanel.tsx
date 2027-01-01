import { useTranslation } from 'react-i18next';
import { SOCIAL_PROVIDERS, type SocialProvider } from '../../lib/socialLogin';

interface GuestSavePanelProps {
  onSocial: (provider: SocialProvider) => void;
  onEmail: () => void;
  onPreviewCard: () => void;
}

function Check() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * 타자 테스트 결과의 비회원 안내 — 가입하면 무엇이 남는지 세 가지를 보여 주고 바로 로그인하게 한다.
 * 로그인하고 돌아오면 방금 친 기록이 자동으로 저장된다(lib/typingPending). 결과 판 안에 놓이므로 제 판은 없다.
 */
export default function GuestSavePanel({ onSocial, onEmail, onPreviewCard }: GuestSavePanelProps) {
  const { t } = useTranslation();
  return (
    <section className="tr-guest" aria-label={t('result.guestTitle')}>
      <h3>{t('result.guestTitle')}</h3>
      <ul>
        <li><Check /><span>{t('result.benefitTrend')}</span></li>
        <li><Check /><span>{t('result.benefitRank')}</span></li>
        <li>
          <Check />
          <span>
            {t('result.benefitCard')}{' '}
            <button type="button" className="tr-link is-gold" onClick={onPreviewCard}>{t('result.previewCard')}</button>
          </span>
        </li>
      </ul>
      <div className="tr-social">
        {SOCIAL_PROVIDERS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onSocial(p.id)}
            aria-label={t('auth.continueWith', { provider: p.name })}
            className={p.cls}
          >
            <span aria-hidden>{p.icon}</span>
            <span aria-hidden>{p.name}</span>
          </button>
        ))}
      </div>
      <p className="tr-foot">
        <button type="button" className="tr-link" onClick={onEmail}>{t('gameover.loginWithEmail')}</button>
        <span>{t('result.autoSaveHint')}</span>
      </p>
    </section>
  );
}
