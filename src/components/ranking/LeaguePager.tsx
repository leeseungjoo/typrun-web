import { useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import type { Category } from '../../api/types';
import { useEnterMotion } from '../../lib/enterMotion';
import { BackIcon, GiftIcon, NextIcon } from '../heist/LineIcons';
import '../heist/nightPage.css';
import { Enter } from './RankMotion';

/** 집계 기간 — seq 는 어느 리그의 기간인지(리그를 넘기는 동안 옛 리그 날짜를 새 이름 밑에 보이지 않게) */
export interface ScoreMeta {
  seq: number;
  mode: 'event' | 'season';
  start: string | null;
  end: string | null;
}

interface LeaguePagerProps {
  current: Category;
  position: number;
  total: number;
  meta: ScoreMeta | null;
  onPrev: () => void;
  onNext: () => void;
}

/** 리그 넘기기 — 어느 리그의 순위인지와 집계 기간 */
export default function LeaguePager({ current, position, total, meta, onPrev, onNext }: LeaguePagerProps) {
  const { t } = useTranslation();
  const enter = useEnterMotion(0);
  // 페이저가 뜬 뒤 리그가 바뀌었는지 — 처음엔 페이저 전체가 들어오므로 리그 이름은 따로 움직이지 않는다
  // (탭을 오가며 페이저가 새로 뜰 때도 마찬가지 — 이름과 틀이 겹쳐 두 번 움직이지 않게)
  const [shownSeq, setShownSeq] = useState(current.seq);
  const [switched, setSwitched] = useState(false);
  if (current.seq !== shownSeq) {
    setShownSeq(current.seq);
    setSwitched(true);
  }
  return (
    <motion.div {...enter} className="np-panel rk-pager">
      <button type="button" className="hm-roundbtn" disabled={position <= 1} onClick={onPrev} aria-label={t('rankings.prevLeague')}>
        <BackIcon />
      </button>
      {/* 리그를 넘기면 가운데 글만 새로 들어온다(틀은 그대로) */}
      <LeagueTitle key={current.seq} animate={switched}>
        <p className="rk-pager-count">
          {t('rankings.leagueCount', { current: position, total })}
          {current.status === 'ended' && <span>{t('rankings.ended')}</span>}
        </p>
        <h2>{current.name}</h2>
        {meta?.start && meta?.end && (
          // 새 리그 기간이 오기 전에는 옛 리그 날짜를 감춘다(자리는 유지 — 페이저 높이가 들썩이지 않게)
          <p className={`rk-pager-term ${meta.seq === current.seq ? '' : 'invisible'}`}>
            {meta.mode === 'event' ? t('rankings.eventTally') : t('rankings.season')} {meta.start} ~ {meta.end}
          </p>
        )}
      </LeagueTitle>
      <button type="button" className="hm-roundbtn" disabled={position >= total} onClick={onNext} aria-label={t('rankings.nextLeague')}>
        <NextIcon />
      </button>
    </motion.div>
  );
}

function LeagueTitle({ animate, children }: { animate: boolean; children: ReactNode }) {
  const enter = useEnterMotion(0);
  return (
    <motion.div {...enter} initial={animate ? enter.initial : false} className="rk-pager-title">
      {children}
    </motion.div>
  );
}

/** 리그에 걸린 이벤트 안내 */
export function EventBanner({ title, body }: { title?: string | null; body?: string | null }) {
  return (
    <Enter order={1} className="np-panel rk-event">
      <GiftIcon />
      <div>
        {title && <h3>{title}</h3>}
        {body && <p>{body}</p>}
      </div>
    </Enter>
  );
}
