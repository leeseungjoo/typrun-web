import { useTranslation } from 'react-i18next';
import { PlayIcon } from '../heist/HeistIcons';
import '../heist/heistMenu.css';

/** 게임 시작 — 메인 메뉴의 '게임 시작'과 같은 버튼을 납작하게 */
export default function StartButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <button type="button" className="hm-btn hm-btn--go hm-btn--compact" onClick={onClick}>
      <PlayIcon />
      {t('main.start')}
    </button>
  );
}
