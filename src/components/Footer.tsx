import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LEGAL } from '../lib/legal';
import { RENTAL_PATH, rentalLinkState } from '../lib/rental';

interface FooterProps {
  /** 제휴/이벤트 문의 모달 열기 — 전달 시 운영사 옆에 작은 '제휴문의' 링크 노출 */
  onContact?: () => void;
}

/**
 * 메인 하단 푸터 — 법적 고지 + 운영사 링크 + (선택) 제휴문의.
 * 게임/결과 등 풀스크린 화면과 겹치지 않도록 메인 페이지에서만 사용.
 */
export default function Footer({ onContact }: FooterProps) {
  const { t, i18n } = useTranslation();
  // 렌탈은 국내 행사만 받는다 — 영어 화면에서는 링크를 내지 않는다
  const isKorean = !i18n.language?.startsWith('en');
  return (
    <footer className="w-full pb-6 pt-2 px-6 text-center">
      <nav className="flex flex-wrap items-center justify-center gap-3 text-[12px] text-white/45">
        <Link to="/school" className="hover:text-white/80 transition">{t('footer.school')}</Link>
        <span className="text-white/20">·</span>
        {isKorean && (
          <>
            <Link to={RENTAL_PATH} state={rentalLinkState('footer')} className="hover:text-white/80 transition">
              {t('footer.kiosk')}
            </Link>
            <span className="text-white/20">·</span>
          </>
        )}
        <Link to="/privacy" className="hover:text-white/80 transition">{t('footer.privacy')}</Link>
        <span className="text-white/20">·</span>
        <Link to="/terms" className="hover:text-white/80 transition">{t('footer.terms')}</Link>
        <span className="text-white/20">·</span>
        <a
          href={LEGAL.operatorSite}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-white/80 transition"
        >
          {t('footer.operator')}
        </a>
        <span className="text-white/20">·</span>
        <a
          href="https://sayihello.com"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-white/80 transition"
          title="sayihello — draw a face, say hello to the world"
        >
          sayihello
        </a>
        {onContact && (
          <>
            <span className="text-white/20">·</span>
            <button onClick={onContact} className="hover:text-white/80 transition">
              {t('footer.contact')}
            </button>
          </>
        )}
      </nav>
      <p className="mt-1.5 text-[11px] text-white/25">{t('footer.copyright')}</p>
    </footer>
  );
}
