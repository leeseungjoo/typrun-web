// 게임 입력칸 안내 문구 고르기. 휴대폰은 입력칸이 좁아 긴 안내의 끝이 잘린다(배틀은 절반만 보였다, 2026-12-29).
// 폰 문구에는 1~5 번호 키 안내를 넣지 않는다 — 폰에서는 아이템 칸을 눌러 쓴다.

/** 휴대폰 배치로 바뀌는 폭 — components/game/heist/heist.css 의 좁은 화면 구간과 같아야 한다 */
export const PHONE_LAYOUT = '(max-width: 760px)';

export type InputHintKind = 'game' | 'beginner' | 'battle';

const HINT_KEYS = {
  game: { wide: 'game.inputPlaceholder', phone: 'game.inputPlaceholderPhone' },
  beginner: { wide: 'game.inputPlaceholderSuper', phone: 'game.inputPlaceholderSuperPhone' },
  battle: { wide: 'battle.inputPlaceholder', phone: 'battle.inputPlaceholderPhone' },
} as const satisfies Record<InputHintKind, { wide: string; phone: string }>;

export function inputHintKey(kind: InputHintKind, isPhone: boolean): string {
  return HINT_KEYS[kind][isPhone ? 'phone' : 'wide'];
}
