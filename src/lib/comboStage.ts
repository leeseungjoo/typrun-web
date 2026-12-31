// 콤보 이정표 — 숫자는 맞힐 때마다 캐릭터 발밑에서 뜨고, 5마다 크게 뜬다(2026-12-31 사장).
// 점수 규칙과는 무관하다(점수 배수는 lib/score).

/** 이만큼 쌓일 때마다 크게 뜬다 */
export const COMBO_MARK_EVERY = 5;

/**
 * 콤보가 prev → next 로 오르면서 지나친 이정표(가장 큰 것). 없으면 null.
 * '콤보부스트' 아이템은 한 번에 5가 올라 이정표를 건너뛰므로 같은지가 아니라 지나쳤는지를 본다.
 */
export function comboMark(prev: number, next: number): number | null {
  const mark = Math.floor(next / COMBO_MARK_EVERY) * COMBO_MARK_EVERY;
  return mark > Math.max(prev, 0) ? mark : null;
}

/** 콤보 구간에 붙는 말. 효과음처럼 쓰는 영어라 두 언어 화면이 같다 */
export const tierLabel = (combo: number): string =>
  combo >= 20 ? 'INSANE!' : combo >= 10 ? 'ON FIRE!' : combo >= 5 ? 'COMBO!' : '';

/** 콤보 구간의 글자색(Tailwind) */
export const tierColor = (combo: number): string =>
  combo >= 20 ? 'text-red-400' : combo >= 10 ? 'text-orange-300' : combo >= 5 ? 'text-yellow-300' : 'text-white';
