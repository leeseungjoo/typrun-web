// 타자/레이스 공용 — 목표 단어 대비 입력 글자를 색으로 렌더(정타/오타/추가). 캐럿 포함. 색은 typing.css
// TypingTestPage·RacePage(TypeStream)가 공유해 표시 규칙이 한 곳에서 유지된다.
import type { ReactNode } from 'react';
import { isOnTheWay } from '../../lib/typingTest/hangul';

export type WordState = 'done' | 'current' | 'todo';

export function renderWord(target: string, typed: string, state: WordState): ReactNode {
  const len = Math.max(target.length, typed.length);
  const out: ReactNode[] = [];
  for (let j = 0; j < len; j++) {
    if (state === 'current' && j === typed.length) {
      out.push(<span key={`c${j}`} className="tt-caret" aria-hidden />);
    }
    const tc = target[j];
    const yc = typed[j];
    let cls = 'is-todo';
    let ch = tc ?? yc ?? '';
    if (yc !== undefined && tc !== undefined) {
      // 한글은 글자가 완성되기 전까지 목표와 다르다('ㅍ' → '표') — 치는 중인 끝 글자를 오타로 번쩍이지 않는다
      const isTyping = state === 'current' && j === typed.length - 1 && isOnTheWay(yc, target.slice(j));
      cls = yc === tc || isTyping ? 'is-ok' : 'is-bad';
    } else if (yc !== undefined && tc === undefined) {
      cls = 'is-extra';
      ch = yc;
    }
    out.push(<span key={j} className={cls}>{ch}</span>);
  }
  if (state === 'current' && typed.length >= len) {
    out.push(<span key="end" className="tt-caret" aria-hidden />);
  }
  return out;
}
