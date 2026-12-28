// 떨어지는 단어 상자와 점수 표시를 게임 화면의 가로 x% 자리에 놓는 법 — 일반 게임(GamePage)과 배틀(BattleGame)이 같이 쓴다.
//
// 상자의 x% 지점을 화면의 x% 지점에 맞춘다. 왼쪽 끝을 맞추면 오른쪽에서, 가운데를 맞추면(-50%) 양쪽에서 긴 단어가 잘린다.
// 이렇게 하면 상자가 화면보다 넓지만 않으면 어디서 태어나도 통째로 보인다. 단어의 x 값(난수)과 판정은 건드리지 않는다.
//
// ⚠ 가로 위치를 Tailwind 의 -translate-x-* 로 옮기지 말 것 — framer-motion 이 transform 을 인라인으로 써서 클래스가 조용히 사라진다.
//   2026-12-28 까지 그래서 상자의 왼쪽 끝이 x% 에 놓였고, 폰에서 영어 단어 넷 중 하나가 잘리고 한글은 글자 중간에서 꺾였다.

/** motion 요소의 style 에 펼쳐 쓴다. originX 까지 같은 지점이라 커졌다 작아져도 한쪽으로 밀려 나가지 않는다 */
export const fieldAnchor = (xPct: number) => ({ left: `${xPct}%`, x: `${-xPct}%`, originX: xPct / 100 });

/** 단어를 그리는 순서 — 나중에 나온 것부터 그려, 겹친 자리에서는 먼저 나온(더 아래, 지금 쳐야 할) 단어가 위에 보인다.
 *  폰에서 자판이 올라오면 화면이 낮아져 단어 사이가 상자 높이보다 좁아진다 */
export const olderOnTop = <T>(words: readonly T[]): T[] => [...words].reverse();

/** 단어 상자의 폭 — 한 줄로 편다. 화면보다 넓은 문장만 줄을 바꾼다 */
export const WORD_BOX_FIT = 'w-max max-w-[94%]';

/** 점수 표시의 폭 — 1.2배로 부푼 순간에도 화면을 넘지 않게 단어 상자보다 좁다 */
export const POPUP_BOX_FIT = 'w-max max-w-[80%]';

/** 상자 안 글자 — 줄은 띄어쓰기에서만 바꾼다(글자 중간에서 꺾이면 띄어 칠지 붙여 칠지 헷갈린다). 화면보다 긴 한 낱말만 예외 */
export const WORD_TEXT_FIT = 'text-center text-balance break-keep [overflow-wrap:anywhere]';
