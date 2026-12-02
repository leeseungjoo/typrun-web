// 게임 끝 화면에서 비회원에게 건네는 말을 고른다(2026-12-02).
// 한두 판째는 지금처럼 "로그인하면 랭킹 N위", 여러 판 친 사람에게는 "벌써 N판째 — 기록을 계정에 남겨 두세요".
// 운영 실측(11월): 비회원으로 네 판 넘게 친 방문이 한 달 155회인데 매 판 같은 문구만 보고 떠났다.

/** 이 판수부터 판수를 넣어 말을 건넨다 */
export const NUDGE_FROM_PLAYS = 3;

export interface GuestNudge {
  /** rank = 랭킹 순위로 권한다 · keep = 쌓인 기록을 남기라고 권한다 */
  kind: 'rank' | 'keep';
  plays: number;
}

/** plays = 이 브라우저에서 이 리그를 친 판수(내 기록). 모르면 null. */
export function guestNudge(plays: number | null): GuestNudge {
  const count = plays ?? 0;
  return { kind: count >= NUDGE_FROM_PLAYS ? 'keep' : 'rank', plays: count };
}
