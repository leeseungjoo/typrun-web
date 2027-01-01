import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useEnterMotion } from '../../lib/enterMotion';
import './ranking.css';

/** 응답이 금방 오면 '불러오는 중' 글자가 깜빡이지 않게 이만큼 기다렸다 보인다 */
const LOADING_NOTE_DELAY_S = 0.4;

interface EnterProps {
  order?: number;
  baseDelay?: number;
  className?: string;
  children: ReactNode;
}

/** 등장 모션을 받는 덩어리 하나 — ⚠ className 에 `transition` 을 넣지 말 것(lib/enterMotion 주석) */
export function Enter({ order = 0, baseDelay = 0, className, children }: EnterProps) {
  const enter = useEnterMotion(order, baseDelay);
  return (
    <motion.div {...enter} className={className}>
      {children}
    </motion.div>
  );
}

function LoadingNote({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <motion.div
      role="status"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: LOADING_NOTE_DELAY_S, duration: 0.3 }}
      className={`rk-loading ${className}`}
    >
      {t('rankings.loading')}
    </motion.div>
  );
}

/** 처음 받는 동안 자리만 잡아 둔다(로드 완료 시 아래가 튀지 않게) */
export function LoadingBlock() {
  return (
    <div className="min-h-[280px] flex items-center justify-center">
      <LoadingNote />
    </div>
  );
}

/**
 * 다시 받는 동안(리그 넘김·새로고침) 옛 글은 즉시 감추되 자리는 지키고, 새 글이 오면 version 이 바뀌어 처음부터 등장.
 * 퇴장 모션은 두지 않는다(즉시 교체).
 */
export function Reloadable({ load, version, children }: { load: boolean; version: number; children: ReactNode }) {
  return (
    <div className="relative" aria-busy={load}>
      {load && <LoadingNote className="absolute inset-x-0 top-12 text-center" />}
      <div key={version} className={load ? 'invisible' : undefined}>
        {children}
      </div>
    </div>
  );
}
