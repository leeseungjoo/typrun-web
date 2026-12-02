// 오늘의 도전 "내 이름으로 올리기" — 손님으로 친 그날 기록을 로그인한 뒤 내 것으로 옮긴다(서버 /api/daily/claim, 2026-12-02).
// 도전 화면에서 로그인 버튼을 누를 때만 표시를 남기고, 로그인하고 돌아왔을 때 그 표시가 있으면 옮긴다.
// ⚠ 표시 없이(로그인만 했다고) 옮기지 않는다 — PC방·학교처럼 여럿이 쓰는 PC 에서 앞사람의 손님 기록이 뒷사람 계정으로 가면 안 된다.
//   그래서 표시는 10분만 살아 있고, 로그인하지 않은 채 도전 화면으로 돌아오면(로그인을 그만둔 것) 지운다.

const STORAGE_KEY = 'typrun_daily_claim';
/** 로그인 버튼을 누른 뒤 이 시간 안에 돌아와야 옮긴다 — 로그인을 그만두고 간 표시가 다음 사람에게 쓰이지 않게 */
export const CLAIM_INTENT_TTL_MS = 10 * 60 * 1000;

/** 붙들어 둔 표시가 이 도전(날짜·리그)의 것이고 아직 살아 있는지. */
export function isClaimIntentFor(raw: string | null, date: string, categorySeq: number, now: number): boolean {
  if (!raw) return false;
  try {
    const intent = JSON.parse(raw) as { date?: unknown; categorySeq?: unknown; at?: unknown } | null;
    if (!intent || intent.date !== date || intent.categorySeq !== categorySeq || typeof intent.at !== 'number') return false;
    const age = now - intent.at;
    return age >= 0 && age <= CLAIM_INTENT_TTL_MS;
  } catch {
    return false;
  }
}

/** 로그인하러 가기 직전에 남긴다(탭 저장소 — 탭을 닫으면 없어진다). */
export function markClaimIntent(date: string, categorySeq: number): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ date, categorySeq, at: Date.now() }));
  } catch {
    /* 저장소가 막힌 브라우저 — 로그인 뒤 자동으로 옮겨지지만 않는다 */
  }
}

export function hasClaimIntent(date: string, categorySeq: number): boolean {
  try {
    return isClaimIntentFor(sessionStorage.getItem(STORAGE_KEY), date, categorySeq, Date.now());
  } catch {
    return false;
  }
}

export function clearClaimIntent(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* 지울 것도 없다 */
  }
}
