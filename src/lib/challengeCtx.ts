// 도전장 링크 — 한 판의 점수를 "내 점수 넘어 봐" 링크(/c/<code>)로 보내고, 받은 사람은 가입 없이 같은 리그를 친다(2026-12-02).
//  · 받은 도전장은 탭 저장소(sessionStorage)에 붙들어 두고, 그 리그의 결과 화면에서 넘었는지 견준다.
//  · 게임 규칙·점수 저장과는 무관하다 — 도전을 받은 판도 평소와 똑같은 일반 게임이다.

export interface ChallengeCtx {
  code: string;
  categorySeq: number;
  /** 넘어야 할 점수 */
  score: number;
  /** 보낸 회원의 닉네임. 비회원이 보냈으면 null */
  sender: string | null;
  /** 도전을 받은 시각(ms) */
  acceptedAt: number;
}

/** 도전을 받은 뒤 이 시간 동안만 결과 화면에서 견준다 — 한참 뒤 같은 리그를 다시 쳤을 때 옛 도전장이 따라오지 않게 */
export const CHALLENGE_ACTIVE_MS = 60 * 60 * 1000;

export interface ChallengeOutcome {
  /** win = 넘었다 · tie = 같은 점수 · lose = 못 넘었다 */
  kind: 'win' | 'lose' | 'tie';
  /** 도전 점수와의 차이(항상 0 이상) */
  diff: number;
  target: number;
  sender: string | null;
}

const STORAGE_KEY = 'typrun_challenge';
// 서버 lib/challenge.ts 와 같은 글자판(0/O·1/I/L 제외) 여덟 글자
const CODE_RE = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/;

export function normalizeChallengeCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  return CODE_RE.test(code) ? code : null;
}

/** 받은 도전장과 이번 판을 견준다. 도전장이 없거나, 다른 리그의 판이거나, 받은 지 오래됐으면 null. */
export function challengeOutcome(ctx: ChallengeCtx | null, result: { category_seq: number; score: number }, now: number): ChallengeOutcome | null {
  if (!ctx || ctx.categorySeq !== result.category_seq) return null;
  const age = now - ctx.acceptedAt;
  if (age < 0 || age > CHALLENGE_ACTIVE_MS) return null;
  const gap = result.score - ctx.score;
  return { kind: gap > 0 ? 'win' : gap < 0 ? 'lose' : 'tie', diff: Math.abs(gap), target: ctx.score, sender: ctx.sender };
}

export function parseChallengeCtx(raw: string | null): ChallengeCtx | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(raw) as Partial<ChallengeCtx> | null;
    if (!c || normalizeChallengeCode(c.code) !== c.code) return null;
    if (!Number.isInteger(c.categorySeq) || (c.categorySeq ?? 0) <= 0) return null;
    if (typeof c.score !== 'number' || !Number.isFinite(c.score)) return null;
    if (c.sender !== null && typeof c.sender !== 'string') return null;
    if (typeof c.acceptedAt !== 'number' || !Number.isFinite(c.acceptedAt)) return null;
    return { code: c.code as string, categorySeq: c.categorySeq as number, score: c.score, sender: c.sender ?? null, acceptedAt: c.acceptedAt };
  } catch {
    return null;
  }
}

/** 도전장 주소의 경로 — 지금 언어 경로(/kr)를 유지한다. */
export function challengePath(pathname: string, code: string): string {
  const localeRoot = pathname === '/kr' || pathname.startsWith('/kr/') ? '/kr' : '';
  return `${localeRoot}/c/${code}`;
}

/** 도전을 받는다 — 그 리그의 결과 화면이 이 값으로 견준다. */
export function acceptChallenge(ctx: ChallengeCtx): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(ctx));
  } catch {
    /* 저장소가 막힌 브라우저 — 결과 화면에서 견주기만 안 된다 */
  }
}

export function readChallenge(): ChallengeCtx | null {
  try {
    return parseChallengeCtx(sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}
