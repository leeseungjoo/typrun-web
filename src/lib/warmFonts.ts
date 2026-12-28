// 폰트를 화면에 쓰이기 전에 미리 '쓸 수 있는 상태'로 만들어 둔다.
// index.html 의 preload 는 파일만 받아 둔다 — 글꼴로 풀어 두는 일은 처음 쓰일 때 하므로, 그 한두 프레임 동안
// 기본 글꼴이 먼저 보였다가 바뀐다(점수·카운트다운 숫자가 '튄다'). 앱이 뜰 때 미리 불러 그 틈을 없앤다.

interface WarmFont {
  /** CSS font 속기 — 굵기 크기 이름. 본문 글꼴은 가변 폰트 한 파일이라 굵기 하나만 불러도 전부 준비된다 */
  font: string;
  /** 이 글자를 쓸 수 있게 준비한다 */
  sample: string;
}

const NUMBER_FONT: WarmFont = { font: '400 16px Bangers', sample: 'TYPRUN 0123456789' };
const KOREAN_BODY: WarmFont = { font: '700 16px Pretendard', sample: '가나다 TYPRUN 0123456789' };
// 한글이 없는 화면은 라틴 글자만 든 작은 글꼴을 쓴다 — 여기서 Pretendard 를 부르면 2MB 를 받게 된다(src/index.css)
const LATIN_BODY: WarmFont = { font: "700 16px 'TypRun Latin'", sample: 'TYPRUN typrun 0123456789' };

export function warmFonts(locale: string): void {
  if (!document.fonts?.load) return;
  for (const { font, sample } of [locale === 'ko' ? KOREAN_BODY : LATIN_BODY, NUMBER_FONT]) {
    // 실패해도 기본 글꼴로 보일 뿐이라 따로 알리지 않는다(네트워크가 끊긴 경우 등)
    document.fonts.load(font, sample).catch(() => undefined);
  }
}
