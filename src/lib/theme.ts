// 사이트 배경 테마.
//  · 'heist'     — 밤 도시를 달리는 도둑(2026-11-17 사장 결정: 공부 컨셉 대신 도둑 런, 화면 구도는 올리브영 타자게임 형태).
//                  게임 화면이 HeistScene + 올리브영 구도 표시줄로 바뀐다. 그 밖의 페이지 배경은 별비.
//  · 'classroom' — 전 페이지 칠판 배경 + 분필 낙서, 게임 러너 배경은 책장·책상·분필받이 (2026-10-19~11-17)
//  · 'starfall'  — 이전 별비 배경 + 도시 스카이라인
// 수업 화면(/class/… — 학생 입장·반 랭킹·결과 · 수업에서 시작한 게임)은 이 값과 무관하게 항상 칠판이다.
export type SiteTheme = 'starfall' | 'classroom' | 'heist';

export const SITE_THEME: SiteTheme = 'heist';

// 선생님 쪽 화면(/school 안내 · /school/manage 수업 만들기)은 사이트 화면이라 사이트 테마(도둑 런)를 따른다(2026-12-02 사장:
// 안내만 바꿨더니 '수업 만들기'로 넘어갈 때 칠판이 튀어나와 일관성이 떨어졌다). 칠판은 교실에 띄우고 학생이 보는 수업 화면에만 남긴다.
const CLASSROOM_PREFIXES = ['/class/'];

/** 칠판 배경을 쓰는 수업 화면 주소인지(로케일 접두 /kr 을 뗀 라우터 경로 기준). 수업에서 시작한 게임은 별도로 판정한다. */
export function isClassroomPath(pathname: string): boolean {
  return CLASSROOM_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}
