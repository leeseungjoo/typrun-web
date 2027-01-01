// 단일 라인 타자기식 단어 뷰포트 — 현재 단어를 뷰포트 32% 지점에 고정하고 텍스트가 왼쪽으로 흐른다(줄바꿈 대신).
// TypingTestPage(시간제)·RacePage(거리제)가 공유한다. 입력/포커스 처리는 호출 페이지 책임, 여기는 표시만.
import { forwardRef, memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { renderWord, type WordState } from './wordRender';
import './typing.css';

const WORDS_AHEAD = 42; // 앞으로 칠 단어는 이만큼만 그려 둔다
const ANCHOR = 0.32;    // 지금 치는 단어가 머무는 자리(뷰포트 폭의 비율)

interface TypeStreamProps {
  words: string[];
  wordIndex: number;
  current: string;
  typedWords: string[];
  locale: string;
  focused: boolean;
}

export default function TypeStream({ words, wordIndex, current, typedWords, locale, focused }: TypeStreamProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const currentWordRef = useRef<HTMLSpanElement>(null);
  const [scrollX, setScrollX] = useState(0);

  // 진행할수록 텍스트가 왼쪽으로 흐른다(앞쪽은 0으로 클램프해 좌측정렬 유지)
  const recenter = useCallback(() => {
    const vp = viewportRef.current;
    const cw = currentWordRef.current;
    if (!vp || !cw) return;
    setScrollX(Math.min(0, vp.clientWidth * ANCHOR - cw.offsetLeft));
  }, []);
  useLayoutEffect(() => {
    recenter();
  }, [recenter, wordIndex, locale, focused, words]);
  useEffect(() => {
    window.addEventListener('resize', recenter);
    return () => window.removeEventListener('resize', recenter);
  }, [recenter]);

  // 이미 친 단어를 지우지 않는다 — 앞에서 하나씩 지우면 줄 전체가 그 폭만큼 튀어, 흐르지 않고 툭툭 끊긴다
  const visible = words.slice(0, wordIndex + WORDS_AHEAD);
  return (
    <div ref={viewportRef} className={`tt-view ${scrollX < 0 ? 'is-scrolled' : ''} ${focused ? '' : 'is-away'}`}>
      <div className="tt-line tt-text" style={{ transform: `translateX(${scrollX}px)` }} lang={locale}>
        {visible.map((word, i) => (
          <Word
            key={i}
            ref={i === wordIndex ? currentWordRef : undefined}
            target={word}
            typed={i < wordIndex ? typedWords[i] ?? '' : i === wordIndex ? current : ''}
            state={i < wordIndex ? 'done' : i === wordIndex ? 'current' : 'todo'}
          />
        ))}
      </div>
    </div>
  );
}

/** 단어 하나 — 글자를 칠 때마다 줄 전체가 아니라 지금 치는 단어만 다시 그린다. */
const Word = memo(
  forwardRef<HTMLSpanElement, { target: string; typed: string; state: WordState }>(function Word({ target, typed, state }, ref) {
    return (
      <span ref={ref} className={`tt-word is-${state}`}>
        {renderWord(target, typed, state)}
      </span>
    );
  }),
);
