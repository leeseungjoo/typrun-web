// 주소 → 사이트 배경의 성격. 화면을 더하거나 옮기면 여기만 고친다(scripts/backdropTone.test.mjs 가 본다).
//   run    = 대기화면(메인)·종료화면: 게임 씬이 스스로 달리는 "달리는 화면"
//   page   = 사이 화면(리그·랭킹·프로필·로그인 등): 사람 없는 밤 도시 + 꽃잎, 글이 놓이는 가운데만 한 겹 더 덮는다
//   calm   = 글을 읽으며 치는 화면(타자 테스트·레이스): 같은 밤 도시인데 꽃잎이 없다 — 치는 동안 눈이 끌려가지 않게
//   quiet  = 떨어지는 단어·긴 글이 판 없이 놓이는 화면(배틀·탭 러너·약관): 밤 도시를 거의 가린다
//   relics = 선생님 안내·수업 만들기(/school…)와 수업 화면(/class/…): "세계의 유물" 그림 — 교실 화면에 도둑 도시를 깔지 않는다(2026-12-02)
//   none   = 게임 화면: 자기 씬(준비 단계 포함)을 직접 그리므로 바탕색만
export type BackdropTone = 'run' | 'page' | 'calm' | 'quiet' | 'relics' | 'none';

export const GAME_OVER_PATH = '/game-over';

const TONE_BY_PREFIX: ReadonlyArray<readonly [BackdropTone, readonly string[]]> = [
  ['run', [GAME_OVER_PATH]],
  ['none', ['/game/']],
  ['relics', ['/school', '/class/']],
  ['calm', ['/test', '/race']],
  ['quiet', ['/battle', '/tap', '/privacy', '/terms', '/draw']],
];

export function backdropTone(pathname: string): BackdropTone {
  if (pathname === '/') return 'run';
  return TONE_BY_PREFIX.find(([, prefixes]) => prefixes.some((p) => pathname.startsWith(p)))?.[0] ?? 'page';
}
