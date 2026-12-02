// 일반 리그 목록(리그 선택·랭킹)에 올릴 리그를 고른다.
// 예방교육 리그 넷은 일반 참여가 가장 낮아(2026-11 한 달 게임 시작 9~18회, 한글 타자 1,231회) 목록에서 내렸다(2026-12-02 사장:
// "참여 저조한 리그는 하이드"). 수업용으로 만든 리그라 지우거나 상태를 hidden 으로 바꾸지는 않는다 — 그러면 수업 만들기에서도 사라진다.
// 수업 만들기·선생님 안내(/school)의 리그 칩·주소로 직접 들어오는 길은 그대로 열려 있다.

/** 수업에서만 쓰는 리그(code). 일반 리그 선택·랭킹 목록에는 올리지 않는다. */
export const CLASS_ONLY_LEAGUE_CODES: ReadonlySet<string> = new Set([
  'prev_school_violence',
  'prev_cyber_violence',
  'digital_citizen',
  'prev_drug',
]);

/** 일반 목록에 올릴 리그만 남긴다. keepSeq = 주소로 지목해 들어온 리그는 수업용이어도 남긴다(랭킹 화면을 직접 연 경우). */
export function listedLeagues<T extends { code: string; seq: number }>(leagues: readonly T[], keepSeq?: number): T[] {
  return leagues.filter((c) => !CLASS_ONLY_LEAGUE_CODES.has(c.code) || c.seq === keepSeq);
}
