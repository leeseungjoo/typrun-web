// 떨어지는 단어의 '규칙 높이'와 '그리는 자리'를 잇는다 — 일반 게임(GamePage)의 도둑 런 화면이 쓴다.
//
// 규칙: 단어는 화면 세로 105% 까지 내려가면 놓침이다(MISS_Y). 그런데 화면 아래에는 입력 판이 있어서, 규칙 높이 그대로
// 그리면 단어가 판 뒤에 완전히 숨은 채 6~8초를 더 내려간 뒤에야 하트가 깎였다(2026-12-31 실측 — 왜 깎였는지 안 보인다).
// 그래서 규칙과 시간은 그대로 두고 그리는 자리만 고르게 눌러, 놓치는 바로 그 순간 칸의 아랫변이 입력 판 윗변에 닿게 한다.
//
// ⚠ 판정(MISS_Y)과 낙하 속도는 여기서 바꾸지 않는다. 화면에서 눈에 보이는 빠르기만 규칙 속도보다 느리다.

/** 단어가 '놓침'이 되는 규칙 높이(%) */
export const MISS_Y = 105;

/** 단어가 지나가는 길 — 화면 세로 대비 % */
export interface FallPath {
  /** 태어나는 높이(칸의 윗변이 놓인다) */
  top: number;
  /** 놓치는 순간 칸의 아랫변이 닿는 선 — 입력 판에서 가장 높은 변 */
  floor: number;
  /** 판이 시작 자리까지 올라온 아주 낮은 창인지 — 단어가 판을 지나 내려가므로, 치고 있는 글자를 가리지 않게 판 뒤에 그린다 */
  isBehindPanel: boolean;
}

const MIN_TRAVEL_PX = 96; // 단어 칸 두 개 높이 — 길이 이보다 짧으면 칸이 제자리에 서거나 거꾸로 올라간다

/**
 * 태어나는 높이(top)와 입력 판 윗변(panelTop)으로 단어의 길을 정한다(둘 다 화면 세로 %, stagePx = 화면 높이 px).
 * 아주 낮은 창(가로로 눕힌 폰에 자판까지 올라온 때)에서는 판이 시작 자리까지 올라온다 — 그때만 예전처럼 판 뒤로 내려보낸다.
 */
export function fallPathOf(top: number, panelTop: number, stagePx: number): FallPath {
  const floor = Math.max(panelTop, top + (MIN_TRAVEL_PX / stagePx) * 100);
  return { top, floor, isBehindPanel: floor > panelTop };
}

/** 캐릭터가 달리는 땅 — ground = 발이 닿는 선(화면 세로 비율), gapPx = 그 선에서 입력 판 윗변까지(콤보 숫자가 뜨는 자리), panelTop = 판 윗변(%) */
export interface GroundSlot { ground: number; gapPx: number; panelTop: number }

const COMBO_ROOM = { share: 0.046, minPx: 28 } as const; // 콤보 숫자가 들어갈 높이 — 1080 화면에서 50px
const HIGHEST_GROUND = 0.5; // 아주 낮은 창에서도 땅이 이보다 올라가면 캐릭터가 표시줄에 가린다

/**
 * 발을 입력 판 윗변에서 콤보 숫자 자리만큼 위에 둔다(2026-12-31 사장: 콤보는 캐릭터 밑에서).
 * 사이가 이미 넉넉한 화면(세로로 선 폰)은 원래 높이(base) 그대로고, 자판이 올라온 폰에서는 그만큼 땅도 올라온다.
 */
export function groundSlotOf(panelTop: number, stagePx: number, base: number): GroundSlot {
  const room = Math.max(COMBO_ROOM.share, COMBO_ROOM.minPx / stagePx);
  const ground = Math.round(Math.max(Math.min(base, panelTop / 100 - room), HIGHEST_GROUND) * 1000) / 1000;
  return { ground, gapPx: Math.max(0, Math.round((panelTop / 100 - ground) * stagePx)), panelTop };
}

/**
 * 규칙 높이 y 인 단어 칸을 놓는 법 — 화면 세로 top% 지점에, 칸을 제 높이의 lift% 만큼 끌어올려 둔다.
 * 태어날 때는 윗변이, 놓칠 때는 아랫변이 기준이 되므로 칸 높이(한 줄·두 줄, 글자 크기)를 몰라도 양 끝이 맞는다
 * (가로를 맞추는 fieldAnchor 와 같은 방법).
 */
export function fallPlace(y: number, path: FallPath): { top: number; lift: number } {
  const floor = Math.max(path.floor, path.top); // 아주 낮은 창에서도 위로 거슬러 올라가지 않는다
  const progress = Math.min(Math.max((y - path.top) / (MISS_Y - path.top), 0), 1);
  return { top: path.top + (floor - path.top) * progress, lift: progress * 100 };
}

/** 단어 칸의 가로 자리(left) — 칸의 x% 지점이 화면의 x% 지점에 오도록 fallTransform 이 제 폭의 x% 만큼 되민다(lib/fieldAnchor 와 같은 방법) */
export const fallLeft = (x: number): string => `${x}%`;

/**
 * 단어 칸을 옮기는 transform. stagePx = 게임 화면 높이(px).
 * ⚠ 떨어지는 자리를 top 으로 바꾸지 말 것 — top 은 매 프레임 배치를 새로 하면서 글자와 테두리를 '따로' 픽셀에 맞춘다.
 *   그래서 내려오는 동안 글자와 테두리가 서로 떨렸다(2026-12-31 사장). transform 은 다 그린 칸 한 장을 통째로 옮긴다.
 */
export function fallTransform(x: number, y: number, path: FallPath, stagePx: number): string {
  const { top, lift } = fallPlace(y, path);
  return `translate3d(${(-x).toFixed(3)}%, calc(${((top / 100) * stagePx).toFixed(2)}px - ${lift.toFixed(3)}%), 0)`;
}

/** 새 단어가 놓이는 가로 범위(%) */
export interface XRange { min: number; span: number }
export const X_RANGE: XRange = { min: 10, span: 80 };
/** 폰 — 칸 하나가 화면 폭의 1/3 쯤이라, 끝까지 써야 이어 나오는 셋이 세 줄기로 나뉜다 */
export const X_RANGE_PHONE: XRange = { min: 3, span: 94 };

const SPREAD_STEPS = 7; // 뽑은 자리에서 범위를 이만큼으로 나눠 옮겨 본다
// 바로 앞에 나온 단어(최근 것이 앞)와의 거리에 더해 주는 값(%) — 먼저 나온 단어일수록 위아래로 멀어져 있으니 가까워도 봐준다.
// 앞 두 개는 거의 그대로 견준다: 폰에서는 칸 하나가 다음 두 칸과 위아래로 겹친다
const AGE_BONUS = [0, 4, 24, 40] as const;
/** 앞에 나온 단어 몇 개까지 볼지 */
export const SPREAD_LOOKBACK = AGE_BONUS.length;

/**
 * 난수(0~1)로 뽑은 가로 자리를 바로 앞 단어들과 겹치지 않는 쪽으로 옮긴다.
 * 그리는 자리를 누르면서 위아래 사이가 좁아졌으므로, 같은 줄기에 이어 떨어지면 뒤 단어가 가려진다
 * (폰에서 손을 떼고 있을 때 가려진 글자: 그냥 난수 30% → 10%, 2026-12-31 시뮬레이션).
 * 새 난수를 뽑지 않는다 — 난수 개수가 달라지면 오늘의 도전의 다음 단어가 밀린다.
 * recent = 앞에 나온 단어들의 자리. 가장 최근 것이 앞.
 */
export function spreadX(roll: number, recent: readonly number[], range: XRange = X_RANGE): number {
  const seen = recent.slice(0, SPREAD_LOOKBACK);
  const shift = Math.min(Math.max(roll, 0), 1) * range.span;
  if (seen.length === 0) return range.min + shift;
  let best = range.min + shift;
  let bestGap = -1;
  for (let i = 0; i < SPREAD_STEPS; i += 1) {
    const x = range.min + ((shift + (i * range.span) / SPREAD_STEPS) % range.span);
    const gap = Math.min(...seen.map((r, age) => Math.abs(x - r) + AGE_BONUS[age]));
    if (gap > bestGap + 0.001) {
      best = x;
      bestGap = gap;
    }
  }
  return best;
}
