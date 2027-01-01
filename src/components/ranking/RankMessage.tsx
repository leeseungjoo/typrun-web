import type { ReactNode } from 'react';
import { Enter } from './RankMotion';

interface RankMessageProps {
  icon?: ReactNode;
  title: string;
  body?: ReactNode;
  /** 못 받아 왔을 때 — 제목을 붉게 */
  isError?: boolean;
  baseDelay?: number;
  children?: ReactNode;
}

/** 보여 줄 순위가 없을 때(빈 시즌 · 오류 · 운영 리그 없음)의 판 하나 */
export default function RankMessage({ icon, title, body, isError = false, baseDelay, children }: RankMessageProps) {
  return (
    <Enter baseDelay={baseDelay} className="np-panel rk-message">
      {icon && <span className="rk-message-icon">{icon}</span>}
      <p className={`rk-message-title ${isError ? 'is-error' : ''}`}>{title}</p>
      {body && <p className="rk-message-body">{body}</p>}
      {children}
    </Enter>
  );
}
