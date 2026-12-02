// 타수 변화 — 타자 테스트 기록을 같은 조건(언어 · 측정 시간)끼리 모아 "지난번보다 +20타"와 작은 그래프를 만든다.
// 비회원은 이 브라우저에 남긴 기록으로, 회원은 서버에 쌓인 최근 기록으로 그린다(2026-12-02, 가입할 이유 만들기).

export type TrendLocale = 'ko' | 'en';

export interface TypingPoint {
  locale: TrendLocale;
  /** 측정 시간(초) — 15 · 30 · 60 */
  mode: number;
  /** 한글 타수(분당) / 영문 WPM */
  speed: number;
  /** 0~100 */
  accuracy: number;
  /** ISO 시각 */
  at: string;
}

export interface TrendSummary {
  /** 같은 조건의 최근 기록(오래된 것 → 이번). 맨 뒤가 이번 기록이다 */
  points: number[];
  /** 보관하고 있는 같은 조건의 기록 수 */
  count: number;
  /** 바로 앞 기록 대비 — 첫 기록이면 null */
  delta: number | null;
  /** 보관분의 첫 기록 대비 — 첫 기록이면 null */
  gainFromFirst: number | null;
  /** 이번 기록까지 넣은 내 최고 */
  best: number;
  /** 이번 기록이 그전 최고를 넘었다(첫 기록은 아니다) */
  isBest: boolean;
}

/** 이 브라우저에 보관하는 기록 수(언어·시간 구분 없이) */
export const HISTORY_KEEP = 60;
/** 그래프에 찍는 점 수 */
export const TREND_POINTS = 12;

/** 기록 하나를 덧붙인 새 목록(원본은 바꾸지 않는다). 보관 개수를 넘으면 오래된 것부터 버린다. */
export function appendPoint(history: readonly TypingPoint[], point: TypingPoint, keep = HISTORY_KEEP): TypingPoint[] {
  return [...history, point].slice(-keep);
}

/** 맨 뒤의 같은 조건 기록을 "이번 기록"으로 보고 요약한다. 같은 조건의 기록이 없으면 null. */
export function summarizeTrend(history: readonly TypingPoint[], locale: TrendLocale, mode: number): TrendSummary | null {
  const speeds = history.filter((p) => p.locale === locale && p.mode === mode).map((p) => p.speed);
  if (speeds.length === 0) return null;

  const current = speeds[speeds.length - 1];
  const earlier = speeds.slice(0, -1);
  const earlierBest = earlier.length > 0 ? Math.max(...earlier) : 0;
  return {
    points: speeds.slice(-TREND_POINTS),
    count: speeds.length,
    delta: earlier.length > 0 ? current - earlier[earlier.length - 1] : null,
    gainFromFirst: earlier.length > 0 ? current - earlier[0] : null,
    best: Math.max(earlierBest, current),
    isBest: earlier.length > 0 && current > earlierBest,
  };
}

interface ServerRecentEntry {
  locale: string;
  mode: number;
  speed: number;
  accuracy: number;
  date: string;
}

/** 서버의 최근 기록(최신이 앞)을 오래된 순의 기록 목록으로 바꾼다. */
export function fromServerRecent(recent: readonly ServerRecentEntry[]): TypingPoint[] {
  return recent
    .filter((r): r is ServerRecentEntry & { locale: TrendLocale } => r.locale === 'ko' || r.locale === 'en')
    .map((r) => ({ locale: r.locale, mode: r.mode, speed: r.speed, accuracy: r.accuracy, at: r.date }))
    .reverse();
}

const STORAGE_KEY = 'typrun_typing_history';

function isPoint(v: unknown): v is TypingPoint {
  const p = v as TypingPoint | null;
  return (
    !!p &&
    (p.locale === 'ko' || p.locale === 'en') &&
    typeof p.mode === 'number' &&
    typeof p.speed === 'number' &&
    typeof p.accuracy === 'number' &&
    typeof p.at === 'string'
  );
}

/** 이 브라우저에 남긴 타자 테스트 기록(오래된 순). 저장소를 못 읽으면 빈 목록. */
export function readTypingHistory(): TypingPoint[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter(isPoint) : [];
  } catch {
    return [];
  }
}

/** 기록 하나를 이 브라우저에 남기고 새 목록을 돌려준다. 저장소가 막혀 있으면 이번 화면에서만 쓴다. */
export function recordTypingPoint(point: TypingPoint): TypingPoint[] {
  const next = appendPoint(readTypingHistory(), point);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* 저장소가 막힌 브라우저 — 이번 화면에서만 보여 준다 */
  }
  return next;
}
