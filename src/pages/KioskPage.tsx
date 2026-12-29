import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence } from 'framer-motion';
import ContactModal from '../components/ContactModal';
import { PlayIcon } from '../components/heist/HeistIcons';
import { RENTAL_SITE_URL, rentalEntrySource } from '../lib/rental';
import { track, trackOnce } from '../lib/track';
import '../components/heist/heistMenu.css';
import '../components/heist/heistRental.css';

// 행사·렌탈 소개 페이지 /kr/kiosk — "이 게임을 키오스크째 빌려 준다"를 알리고 문의를 받는다.
// ⚠ scripts/prerender.mjs 의 'kr/kiosk' 본문과 같은 내용을 유지할 것(콘텐츠 패리티 — 다르면 클로킹으로 보인다).
// ⚠ 문구에는 실제로 해 줄 수 있는 것만 쓴다. 화면 크기(인치)·금액은 적지 않는다(견적으로 안내).
const STEPS = [1, 2, 3] as const;
const WHYS = [1, 2, 3, 4] as const;
// 이유 카드 배치: 첫 장(핵심)과 끝 장은 한 줄을 다 쓰고 가운데 둘은 나란히 — 빈칸이 남지 않게
const LEAD_WHY = 1;
const WIDE_WHYS: ReadonlySet<number> = new Set([1, 4]);
const USES = [1, 2, 3, 4, 5] as const;
const FAQS = [1, 2, 3, 4, 5] as const;

type CtaSpot = 'hero' | 'bottom';

export default function KioskPage() {
  const { t } = useTranslation();
  const { state } = useLocation();
  const [isContactOpen, setIsContactOpen] = useState(false);

  useEffect(() => {
    // 어느 입구로 들어왔는지 함께 남긴다 — 입구별 효과를 보려고(main·school·footer·direct)
    trackOnce('rental_visit', rentalEntrySource(state));
  }, [state]);

  const openContact = (spot: CtaSpot) => () => {
    track('rental_cta', spot);
    setIsContactOpen(true);
  };

  return (
    <div className="min-h-screen px-5 pt-14 pb-16 max-w-3xl mx-auto">
      <Link to="/" className="text-sm text-white/60 hover:text-white rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
        {t('kiosk.backHome')}
      </Link>

      <header className="hr-hero mt-5">
        <p className="hr-kicker">{t('kiosk.kicker')}</p>
        <h1 className="hr-title">{t('kiosk.title')}</h1>
        <p className="hr-sub">{t('kiosk.subtitle')}</p>
        <div className="hr-hero-actions">
          <button type="button" className="hm-btn hm-btn--go" onClick={openContact('hero')}>
            <span className="hm-btn-text">
              {t('kiosk.cta')}
              <small>{t('kiosk.ctaSub')}</small>
            </span>
          </button>
          <a
            className="hr-textlink"
            href={RENTAL_SITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track('rental_cta', 'site')}
          >
            {t('kiosk.devices')} <span aria-hidden>↗</span>
          </a>
        </div>
        <p className="hr-proof">{t('kiosk.proof')}</p>
      </header>

      <section className="mt-10" aria-labelledby="kiosk-steps">
        <h2 id="kiosk-steps" className="hr-h2">{t('kiosk.stepsTitle')}</h2>
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {STEPS.map((n) => (
            <li key={n} className="hm-panel hr-card">
              <span className="hr-step-no" aria-hidden>{n}</span>
              <h3 className="hr-h3">{t(`kiosk.step${n}Title`)}</h3>
              <p className="hr-body">{t(`kiosk.step${n}Body`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-10" aria-labelledby="kiosk-why">
        <h2 id="kiosk-why" className="hr-h2">{t('kiosk.whyTitle')}</h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {WHYS.map((n) => (
            <li key={n} className={`hm-panel hr-card ${WIDE_WHYS.has(n) ? 'sm:col-span-2' : ''} ${n === LEAD_WHY ? 'hr-card--lead' : ''}`}>
              <h3 className="hr-h3">{t(`kiosk.why${n}Title`)}</h3>
              <p className="hr-body">{t(`kiosk.why${n}Body`)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10" aria-labelledby="kiosk-uses">
        <h2 id="kiosk-uses" className="hr-h2">{t('kiosk.usesTitle')}</h2>
        <ul className="flex flex-wrap gap-2">
          {USES.map((n) => (
            <li key={n} className="hr-use">{t(`kiosk.use${n}`)}</li>
          ))}
        </ul>
      </section>

      <section className="mt-10" aria-labelledby="kiosk-faq">
        <h2 id="kiosk-faq" className="hr-h2">{t('kiosk.faqTitle')}</h2>
        <dl className="space-y-3">
          {FAQS.map((n) => (
            <div key={n} className="hm-panel hr-card">
              <dt className="hr-h3">{t(`kiosk.faq${n}Q`)}</dt>
              <dd className="hr-body">{t(`kiosk.faq${n}A`)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="hm-panel hr-bottom mt-10" aria-labelledby="kiosk-bottom">
        <h2 id="kiosk-bottom" className="hr-h2 !mb-1">{t('kiosk.bottomTitle')}</h2>
        <p className="hr-body">{t('kiosk.bottomBody')}</p>
        <div className="hr-bottom-actions">
          <Link to="/league" className="hm-btn hm-btn--rank">
            <PlayIcon />
            {t('kiosk.bottomPlay')}
          </Link>
          <button type="button" className="hm-btn hm-btn--go" onClick={openContact('bottom')}>
            {t('kiosk.cta')}
          </button>
        </div>
      </section>

      <AnimatePresence>
        {isContactOpen && <ContactModal onClose={() => setIsContactOpen(false)} defaultKind="rental" />}
      </AnimatePresence>
    </div>
  );
}
