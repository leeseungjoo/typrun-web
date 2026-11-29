// 행사·렌탈 소개 페이지(/kiosk)로 들어오는 입구들이 함께 쓰는 값.

/** 키오스크 렌탈 사이트(사랑공장) — 장비 목록과 견적 폼이 있다 */
export const RENTAL_SITE_URL = 'https://boinkxr.typrun.com';

/** 소개 페이지 경로(라우터 basename 기준 — 한국어는 /kr/kiosk) */
export const RENTAL_PATH = '/kiosk';

/** 소개 페이지로 들어온 자리. 링크의 router state 로 넘기고 방문 이벤트 meta 에 남긴다 */
export type RentalEntrySource = 'main' | 'school' | 'footer' | 'direct';

const ENTRY_SOURCES: readonly RentalEntrySource[] = ['main', 'school', 'footer', 'direct'];

/** 링크에 붙일 router state */
export function rentalLinkState(from: RentalEntrySource): { from: RentalEntrySource } {
  return { from };
}

/** router state(믿을 수 없는 값)에서 들어온 자리를 꺼낸다. 없거나 모르는 값이면 'direct'(주소로 바로 옴) */
export function rentalEntrySource(state: unknown): RentalEntrySource {
  if (typeof state !== 'object' || state === null) return 'direct';
  const from = (state as { from?: unknown }).from;
  return ENTRY_SOURCES.find((s) => s === from) ?? 'direct';
}
