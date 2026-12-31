// 한 판이 끝난 모양 — 잡힘인지 도망 성공인지.
// 2026-12-31 사장: "딱 맞춰 넘어가지 말고, 마지막 생명이 떨어졌을 때 일정 시간 이상 버텼으면 성공이라고 표현".
// 보여 주는 말과 장면만 정한다. 점수·판 길이·서버로 보내는 기록(round_end 의 r=hp|time)은 그대로다.

/** caught = 잡힘 · escaped = 도망 성공 */
export type RoundEnding = 'caught' | 'escaped';

/**
 * 판 길이의 이만큼을 버티면 하트가 다 떨어져도 도망 성공 — 일반 리그(90초) 60초 · 오늘의 도전(60초) 40초 · 초보 리그(150초) 100초.
 * 끝까지 버틴 판만 성공으로 치면 랭킹 게임 다섯 판 중 하나(19%)뿐이고, 60초면 절반 가까이(46%)다(2026-12-28~31 의 417판).
 */
const ESCAPE_SHARE = 2 / 3;
const ESCAPE_STEP_SEC = 5;

/** 이만큼 버티면 도망 성공(초) */
export const escapeSecOf = (roundSec: number): number =>
  Math.round((roundSec * ESCAPE_SHARE) / ESCAPE_STEP_SEC) * ESCAPE_STEP_SEC;

/**
 * survivedSec = 버틴 시간. 화면에 보여 주는 값(반올림한 초)을 그대로 넘길 것 — '60초 버텼어요' 라면서 잡혔다고 하지 않게.
 * 시간이 다 돼서 끝난 판은 버틴 시간이 판 길이 이상이라 언제나 도망 성공이다.
 */
export const endingOf = (survivedSec: number, roundSec: number): RoundEnding =>
  survivedSec >= escapeSecOf(roundSec) ? 'escaped' : 'caught';

/** 마지막 장면을 보여 준 뒤 결과 화면으로 넘어갈 때까지(ms) */
export const ENDING_SCENE_MS: Readonly<Record<RoundEnding, number>> = { caught: 1400, escaped: 2200 };

/** 결과 화면으로 넘어온 값(router state)에서 끝난 모양을 읽는다. 판 길이를 모르는 옛 결과는 null */
export function endingFromState(state: unknown): RoundEnding | null {
  const r = state as { play_time_sec?: unknown; round_sec?: unknown } | null;
  return typeof r?.play_time_sec === 'number' && typeof r.round_sec === 'number' && r.round_sec > 0
    ? endingOf(r.play_time_sec, r.round_sec)
    : null;
}
