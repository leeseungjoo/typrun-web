// 떨어지는 단어 칸(도둑 런) — 유리판 같은 모양은 예전 그대로고, 옮기는 방법과 내려앉는 자리만 바꿨다.
// ⚠ 자리는 바깥 칸의 transform 하나로만 옮긴다. top 을 바꾸거나 framer-motion 의 y 를 쓰면 글자와 테두리가
//   따로 픽셀에 맞춰져 내려오는 동안 서로 떨린다(2026-12-31 사장, lib/wordFall).
import { memo } from 'react';
import { WORD_BOX_FIT, WORD_TEXT_FIT, olderOnTop } from '../../../lib/fieldAnchor';
import { fallLeft, fallTransform } from '../../../lib/wordFall';
import type { MeasuredPath } from './useFallPath';
import './heistPlay.css';

interface FallingWord {
  id: number;
  word: { word: string };
  x: number; // 가로 자리(%)
  y: number; // 규칙 높이(%)
  item?: object;
}

/** 방금 화면을 떠난 단어 — hit = 맞혀서 줄어들며 사라진다, missed = 내려앉아 붉어졌다가 사라진다 */
export interface GoneWord {
  id: number;
  text: string;
  hasItem: boolean;
  how: 'hit' | 'missed';
  left: string;
  transform: string;
}

/** 떠나는 순간의 자리를 그대로 굳힌다 */
export function goneWordOf(a: FallingWord, how: GoneWord['how'], path: MeasuredPath): GoneWord {
  return { id: a.id, text: a.word.word, hasItem: !!a.item, how, left: fallLeft(a.x), transform: fallTransform(a.x, a.y, path, path.stagePx) };
}

function WordGlass({ text, hasItem }: { text: string; hasItem: boolean }) {
  return (
    <>
      {hasItem && <span className="hp-word-badge" aria-hidden>?</span>}
      {/* 낙하 글자 크기는 모든 테마 공통 30px. 2026-11-17 도둑 런만 70%(21px)로 줄였다가 운영 화면에서 너무 작아 같은 날 되돌림 */}
      <span className={`hp-word-glass text-3xl font-bold ${hasItem ? 'has-item' : ''} ${WORD_TEXT_FIT}`}>{text}</span>
    </>
  );
}

const GoneWords = memo(function GoneWords({ words }: { words: readonly GoneWord[] }) {
  return (
    <>
      {words.map((w) => (
        <div key={w.id} className={`hp-word-seat is-gone ${WORD_BOX_FIT}`} style={{ left: w.left, transform: w.transform }} aria-hidden>
          <div className={`hp-word is-${w.how}`}>
            <WordGlass text={w.text} hasItem={w.hasItem} />
          </div>
        </div>
      ))}
    </>
  );
});

interface HeistWordsProps {
  words: readonly FallingWord[];
  gone: readonly GoneWord[];
  path: MeasuredPath;
  /** '블러' 아이템에 걸린 동안 */
  isBlurred: boolean;
  /** 판이 끝났는지 — 남은 단어를 걷어 마지막 장면이 보이게 한다 */
  isOver: boolean;
}

export default function HeistWords({ words, gone, path, isBlurred, isOver }: HeistWordsProps) {
  return (
    <div className={`hp-words${path.isBehindPanel ? ' is-behind' : ''}${isBlurred ? ' is-blurred' : ''}${isOver ? ' is-over' : ''}`}>
      <GoneWords words={gone} />
      {olderOnTop(words).map((a) => (
        <div
          key={a.id}
          data-word={a.word.word} // 녹화·확인 도구가 화면에서 단어를 찾는 자리
          data-word-id={a.id}
          className={`hp-word-seat ${WORD_BOX_FIT} select-none pointer-events-none`}
          style={{ left: fallLeft(a.x), transform: fallTransform(a.x, a.y, path, path.stagePx) }}
        >
          <div className="hp-word">
            <WordGlass text={a.word.word} hasItem={!!a.item} />
          </div>
        </div>
      ))}
    </div>
  );
}
