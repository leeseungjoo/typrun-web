// 이벤트에 붙이는 meta 한 줄 — '이름=값|이름=값'.
// 서버(typrun_events.meta)는 300자 문자열 한 칸이라, 이 모양이면 칸을 늘리지 않고도 골라 셀 수 있다.
//   예) SELECT substring(meta from 'ui=([^|]+)') AS ui, count(DISTINCT session_id) FROM typrun_events WHERE type='visit' GROUP BY 1

type MetaValue = string | number | undefined;

/** 값 하나의 최대 길이 — 가장 긴 시간대 이름(America/Argentina/ComodRivadavia, 32자)이 들어가고, 다 합쳐도 300자 안 */
const VALUE_MAX = 40;
const UNKNOWN = 'na';

function cleanValue(value: string | number): string {
  return String(value).replace(/[|=\s]+/g, '_').slice(0, VALUE_MAX) || UNKNOWN;
}

/** undefined 인 칸은 빼고, 빈 문자열은 'na'(브라우저가 알려 주지 않음)로 남긴다. */
export function metaLine(pairs: Record<string, MetaValue>): string {
  return Object.entries(pairs)
    .filter((entry): entry is [string, string | number] => entry[1] !== undefined)
    .map(([key, value]) => `${key}=${cleanValue(value)}`)
    .join('|');
}

export interface VisitEnv {
  /** 화면 언어(ko·en) — 주소가 아니라 실제로 보여 준 언어 */
  ui: string;
  browserLang: string;
  /** 나라 대신 시간대만 본다 — IP 로 위치를 찾지 않는다 */
  timeZone: string;
  /** 손가락으로 쓰는 기기인지 — 폰으로 온 사람은 칠 자판이 없어 첫 판 비율이 다르다 */
  isTouch: boolean;
}

export function buildVisitMeta(env: VisitEnv): string {
  return metaLine({ ui: env.ui, bl: env.browserLang, tz: env.timeZone, in: env.isTouch ? 'touch' : 'mouse' });
}

function readTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  } catch {
    return '';
  }
}

/** 지금 브라우저의 방문 기록 meta. */
export function visitMeta(ui: string): string {
  return buildVisitMeta({
    ui,
    browserLang: navigator.language ?? '',
    timeZone: readTimeZone(),
    isTouch: window.matchMedia?.('(pointer: coarse)').matches ?? false,
  });
}
