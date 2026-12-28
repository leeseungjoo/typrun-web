// 교실 모드 — 서버(typrain-server src/lib/classroom.ts)와 같은 입력 규칙. 순수 함수만 → scripts/classEntry.test.mjs.
const CODE_RE = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/;
// ㅤ(U+3164, 채움 문자)는 한글 자모 구간에 있지만 보이지 않는다 — 빈 이름처럼 보여 뺀다
const NICKNAME_RE = /^[0-9A-Za-z가-힣ㄱ-ㅣㅥ-ㆎ _-]+$/;

export const NICKNAME_MAX = 10;

/** 새 학생 입장이 잠겼을 때 서버가 주는 코드(/class/check · /class/score) */
export const ENTRY_LOCKED_CODE = '22';

/**
 * 다시 보내도 결과가 같은 실패(형식·조작 의심·없는 수업·종료·별명 중복·상한) — 재시도 버튼을 띄우지 않는다.
 * 입장 잠김(ENTRY_LOCKED_CODE)은 넣지 않는다: 선생님이 열어 주면 그대로 올릴 수 있다.
 */
export const FINAL_SUBMIT_CODES: ReadonlySet<string> = new Set(['10', '11', '12', '20', '21', '43']);

/** 수업 코드 정규화 — 공백 제거·대문자, 헷갈리는 0/O/1/I/L 제외 6자. */
export function normalizeClassCode(raw: string): string | null {
  const code = raw.replace(/\s+/g, '').toUpperCase();
  return CODE_RE.test(code) ? code : null;
}

/** 입력한 별명 정리 — 앞뒤·겹친 공백을 줄이고, 맥에서 붙여 넣어 풀어진 자모(ㅁㅣㄴ)를 글자로 모은다. */
export function cleanNickname(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/g, ' ');
}

/** 별명 1차 확인 — 금칙어·중복은 서버 check 가 본다. */
export function isNicknameShapeOk(nick: string): boolean {
  return [...nick].length <= NICKNAME_MAX && NICKNAME_RE.test(nick);
}
