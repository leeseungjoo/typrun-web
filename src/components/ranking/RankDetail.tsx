import { useRef } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import type { RankingEntry } from '../../api/types';
import { useModalDialog } from '../../hooks/useModalDialog';
import { CloseIcon } from '../heist/LineIcons';
import PlayerAvatar from '../heist/PlayerAvatar';
import RankMark from '../heist/RankMark';
import '../heist/nightPage.css';
import { relativeTime } from './relativeTime';
import './ranking.css';

/** 순위에 오른 사람 한 명 — 소개말 · 최고 점수 · 판수 */
export default function RankDetail({ entry, onClose }: { entry: RankingEntry; onClose: () => void }) {
  const { t } = useTranslation();
  const boxRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useModalDialog(boxRef, closeRef, onClose);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onClick={onClose}
      className="np-shade"
    >
      <motion.div
        ref={boxRef}
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.94, opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={entry.nickname}
        className="np-dialog rk-detail"
      >
        <button ref={closeRef} type="button" className="np-close" onClick={onClose} aria-label={t('widgets.close')}><CloseIcon /></button>
        <span className="rk-face">
          <PlayerAvatar player={entry} size={96} />
          <RankMark rank={entry.rank} />
        </span>
        <h2>{entry.nickname}</h2>
        <p className={entry.bio ? 'rk-bio' : 'rk-bio is-none'}>{entry.bio || t('rankings.noBio')}</p>
        <dl>
          <div><dt>{t('rankings.bestScore')}</dt><dd>{entry.best_score.toLocaleString()}</dd></div>
          <div><dt>{t('rankings.play')}</dt><dd>{t('rankings.plays', { count: entry.play_count })}</dd></div>
        </dl>
        <p className="rk-updated">{t('rankings.lastUpdated', { time: relativeTime(entry.updated_at, t) })}</p>
      </motion.div>
    </motion.div>
  );
}
