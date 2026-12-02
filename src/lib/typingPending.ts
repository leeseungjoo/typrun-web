// 타자 테스트 결과를 로그인하러 다녀오는 동안 붙들어 둔다(2026-12-02).
// 예전에는 "로그인하면 기록이 저장돼요"를 눌러 로그인하고 돌아오면 방금 친 기록이 사라져 있었다.
// 결과 화면에서 로그인 버튼을 누를 때만 붙들어 두고(그냥 치고 간 기록이 나중에 엉뚱한 계정에 들어가지 않게),
// 계정에 저장된 것을 확인한 뒤에 지운다(저장에 실패하면 남아 있어 다시 시도할 수 있다).
// 탭 저장소(sessionStorage)에만 두므로 탭을 닫으면 없어진다. 일반 게임의 typrun_pending_result 와는 별개다.
import type { TestResult } from './typingTest/score';

/** 이 시간이 지난 기록은 되살리지 않는다 — 한참 뒤에 로그인했는데 옛 기록이 저장되는 일을 막는다 */
export const PENDING_TTL_MS = 30 * 60 * 1000;

export interface PendingTyping {
  result: TestResult;
  /** 테스트를 마친 시각(ISO) — 인증 카드 날짜에 쓴다 */
  finishedAt: string;
}

const STORAGE_KEY = 'typrun_pending_typing';
const MODES = [15, 30, 60];

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

function isTestResult(v: unknown): v is TestResult {
  const r = v as TestResult | null;
  return (
    !!r &&
    (r.locale === 'ko' || r.locale === 'en') &&
    MODES.includes(r.durationSec) &&
    isCount(r.speed) &&
    isCount(r.raw) &&
    isCount(r.accuracy) &&
    isCount(r.consistency) &&
    typeof r.unitLabel === 'string' &&
    !!r.chars &&
    isCount(r.chars.correct) &&
    isCount(r.chars.incorrect) &&
    isCount(r.chars.extra) &&
    isCount(r.chars.missed)
  );
}

/** 저장해 둔 글자를 결과로 되돌린다. 모양이 틀리거나 오래됐으면 null. */
export function parsePending(raw: string | null, now: number): PendingTyping | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { result?: unknown; finishedAt?: unknown; at?: unknown } | null;
    if (!parsed || typeof parsed.at !== 'number') return null;
    const age = now - parsed.at;
    if (age < 0 || age > PENDING_TTL_MS) return null;
    if (!isTestResult(parsed.result)) return null;
    const finishedAt = typeof parsed.finishedAt === 'string' && !Number.isNaN(Date.parse(parsed.finishedAt)) ? parsed.finishedAt : new Date(parsed.at).toISOString();
    return { result: parsed.result, finishedAt };
  } catch {
    return null;
  }
}

/** 로그인하러 가기 직전에 방금 친 결과를 붙들어 둔다. */
export function stashPendingTyping(result: TestResult, finishedAt: string): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ result, finishedAt, at: Date.now() }));
  } catch {
    /* 저장소가 막힌 브라우저 — 로그인 뒤 자동 저장만 안 된다 */
  }
}

/** 붙들어 둔 결과를 본다(지우지 않는다). 없으면 null, 오래됐거나 깨졌으면 지우고 null. */
export function peekPendingTyping(): PendingTyping | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const pending = parsePending(raw, Date.now());
    if (raw && !pending) sessionStorage.removeItem(STORAGE_KEY);
    return pending;
  } catch {
    return null;
  }
}

/** 계정에 저장됐으면 붙들어 둔 결과를 지운다. */
export function clearPendingTyping(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* 저장소가 막힌 브라우저 — 지울 것도 없다 */
  }
}
