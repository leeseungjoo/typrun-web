// 아이템 정의 — 단판(GamePage)·배틀(useBattleEngine) 공용 단일 소스.
// 이름·설명은 여기 두지 않는다 — 사전(i18n items.*)에 있고 lib/itemText.ts 로 꺼낸다(영어 화면에 한국어가 나오지 않게).
// positive 플래그가 핵심: 배틀에선 positive=자기 버프, negative(positive:false)=상대 공격으로 발사한다.
// ⚠ 부스터 배율·저격/폭탄 점수·콤보부스트·시간연장은 API 서버의 점수 검증(typrain-server/src/lib/scoreGuard.ts)에
//   사본이 있다. 더 후하게 바꾸면 서버 사본도 같이 바꿔 먼저 배포할 것 — 안 그러면 정상 기록이 저장 거부된다.

export type ItemEffect =
  // 슬롯 (1~5 키 발동)
  | 'slow_motion' | 'freeze' | 'clear_all' | 'booster'
  | 'time_extend' | 'shield' | 'snipe' | 'combo_boost'
  // 즉시 발동
  | 'heal' | 'blur' | 'speedup' | 'word_burst' | 'combo_break';

export interface ItemDef {
  effect: ItemEffect;
  icon: string;
  slot: boolean;   // true = 인벤토리 저장, false = 즉시 발동
  weight: number;  // 드롭 가중치
  positive: boolean; // true = 자기 버프 / false = 상대 공격(배틀)
}

export interface InventoryItem extends ItemDef {
  id: number;
}

export type TimedEffect = 'slow_motion' | 'freeze' | 'booster' | 'blur' | 'speedup';

export interface ActiveEffect {
  id: number;
  effect: TimedEffect;
  endsAt: number; // performance.now() ms
}

export const MAX_INVENTORY = 5;
export const ITEM_DROP_CHANCE = 0.15; // 단어 스폰 시 아이템 부착 확률
export const SLOW_DURATION_MS = 6000;
export const FREEZE_DURATION_MS = 3000;
export const BOOSTER_DURATION_MS = 10000;
export const BLUR_DURATION_MS = 5000;
export const SPEEDUP_DURATION_MS = 3000;
export const BOOSTER_MULTIPLIER = 10;
export const SLOW_FACTOR = 0.4;
export const SPEEDUP_FACTOR = 1.5;
export const BOMB_SCORE_PER_WORD = 50;
export const BOMB_MAX = 5; // 폭탄: 화면 단어 중 랜덤 최대 N개만 터뜨림(수정요청: 전체 X)
export const TIME_EXTEND_SEC = 10;
export const SNIPE_BONUS = 100;
export const COMBO_BOOST = 5;
export const WORD_BURST_COUNT = 4;

export const ITEM_POOL: ItemDef[] = [
  // ===== 슬롯 (1~5 키 발동) =====
  { effect: 'slow_motion',  icon: '🐢',   slot: true,  positive: true,  weight: 10 },
  { effect: 'freeze',       icon: '🧊',   slot: true,  positive: true,  weight: 7 },
  { effect: 'booster',      icon: '⚡',   slot: false, positive: true,  weight: 8 },
  { effect: 'clear_all',    icon: '💣',   slot: true,  positive: true,  weight: 6 },
  { effect: 'time_extend',  icon: '⏰',   slot: true,  positive: true,  weight: 6 },
  { effect: 'shield',       icon: '🛡',   slot: true,  positive: true,  weight: 7 },
  { effect: 'snipe',        icon: '🎯',   slot: true,  positive: true,  weight: 6 },
  { effect: 'combo_boost',  icon: '💎',   slot: true,  positive: true,  weight: 5 },
  // ===== 즉시 발동 (배틀에선 negative=상대에게 발사) =====
  { effect: 'heal',         icon: '❤️‍🩹', slot: false, positive: true,  weight: 8 },
  { effect: 'blur',         icon: '👁‍🗨', slot: false, positive: false, weight: 6 },
  { effect: 'speedup',      icon: '💨',   slot: false, positive: false, weight: 6 },
  { effect: 'word_burst',   icon: '🌪',   slot: false, positive: false, weight: 5 },
  { effect: 'combo_break',  icon: '🥚',   slot: false, positive: false, weight: 5 },
];

const TOTAL_WEIGHT = ITEM_POOL.reduce((sum, it) => sum + it.weight, 0);

/** 가중치에 따라 아이템 하나를 고른다. rand 를 주면 그 난수로(오늘의 도전 — 모두에게 같은 아이템이 붙게). */
export const randomItemDef = (rand: () => number = Math.random): ItemDef => {
  let r = rand() * TOTAL_WEIGHT;
  for (const it of ITEM_POOL) {
    r -= it.weight;
    if (r <= 0) return it;
  }
  return ITEM_POOL[0];
};

/** effect 코드로 ItemDef 조회(상대 공격 수신 시 아이콘/이름 표시용). */
export function itemByEffect(effect: ItemEffect): ItemDef | undefined {
  return ITEM_POOL.find((i) => i.effect === effect);
}
