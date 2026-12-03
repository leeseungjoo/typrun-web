// 폰트를 화면에 쓰이기 전에 미리 '쓸 수 있는 상태'로 만들어 둔다.
// index.html 의 preload 는 파일만 받아 둔다 — 글꼴로 풀어 두는 일은 처음 쓰일 때 하므로, 그 한두 프레임 동안
// 기본 글꼴이 먼저 보였다가 바뀐다(점수·카운트다운 숫자가 '튄다'). 앱이 뜰 때 미리 불러 그 틈을 없앤다.

const SAMPLE_TEXT = '가나다 TYPRUN 0123456789';

// CSS font 속기 — 굵기 크기 이름. Pretendard 는 가변 폰트 한 파일이라 굵기 하나만 불러도 전부 준비된다
const WARM_FONTS = ['700 16px Pretendard', '400 16px Bangers'] as const;

export function warmFonts(): void {
  if (!document.fonts?.load) return;
  for (const font of WARM_FONTS) {
    // 실패해도 기본 글꼴로 보일 뿐이라 따로 알리지 않는다(네트워크가 끊긴 경우 등)
    document.fonts.load(font, SAMPLE_TEXT).catch(() => undefined);
  }
}
