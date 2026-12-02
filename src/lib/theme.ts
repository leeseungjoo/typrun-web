// 사이트 배경 테마.
//  · 'heist'     — 밤 도시를 달리는 도둑(2026-11-17 사장 결정: 공부 컨셉 대신 도둑 런, 화면 구도는 올리브영 타자게임 형태).
//                  게임 화면이 HeistScene + 올리브영 구도 표시줄로 바뀐다. 그 밖의 페이지 배경은 별비.
//  · 'classroom' — 전 페이지 칠판 배경 + 분필 낙서, 게임 러너 배경은 책장·책상·분필받이 (2026-10-19~11-17)
//  · 'starfall'  — 이전 별비 배경 + 도시 스카이라인
// 교실 모드 화면(수업 도구 /school/… · /class/… · 수업에서 시작한 게임)은 이 값과 무관하게 항상 칠판이다.
export type SiteTheme = 'starfall' | 'classroom' | 'heist';

export const SITE_THEME: SiteTheme = 'heist';

// 선생님 안내(/school)는 수업 도구가 아니라 사이트 소개 페이지 — 사이트 테마(도둑 런)를 따른다(2026-12-02 사장).
const SCHOOL_GUIDE_PATH = '/school';
const CLASSROOM_PREFIXES = ['/school/', '/class/'];

/** 칠판 배경을 쓰는 교실 모드 주소인지(로케일 접두 /kr 을 뗀 라우터 경로 기준). 수업에서 시작한 게임은 별도로 판정한다. */
export function isClassroomPath(pathname: string): boolean {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (p === SCHOOL_GUIDE_PATH) return false;
  return CLASSROOM_PREFIXES.some((prefix) => p.startsWith(prefix));
}
