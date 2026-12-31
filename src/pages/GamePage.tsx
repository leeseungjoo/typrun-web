import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '../api/client';
import { sound } from '../lib/sound';
import { chipBgm } from '../lib/chipBgm';
import { clearScore, tierFactor } from '../lib/score';
import { useAuth } from '../contexts/AuthContext';
import { useVisualViewportBox } from '../hooks/useKeyboardInset';
import { useInputHint } from '../hooks/useInputHint';
import RunnerScene from '../components/game/RunnerScene';
import HeistScene, { type HeistBurst } from '../components/game/heist/HeistScene';
import HeistWords, { goneWordOf, type GoneWord } from '../components/game/heist/HeistWords';
import HeistCombo, { type ComboPop } from '../components/game/heist/HeistCombo';
import HeistEnding from '../components/game/heist/HeistEnding';
import { readWordSpot, useFallPath } from '../components/game/heist/useFallPath';
import HeistDemoScene from '../components/heist/HeistDemoScene';
import { castForClass, castForLeague, parseCast, rememberCast } from '../components/game/heist/heistCast';
import HeistHud from '../components/game/heist/HeistHud';
import HeistControls from '../components/game/heist/HeistControls';
import HeistItemIcon from '../components/game/heist/HeistItemIcon';
import StageAnnounce from '../components/game/StageAnnounce';
import { STAGE_ANNOUNCE_SEC, buildStagePools, stageIndexAt, stagesForLeague } from '../lib/leagueStages';
import { SITE_THEME } from '../lib/theme';
import { getStoredSkin } from '../components/game/runnerAssets';
import { track } from '../lib/track';
import { metaLine } from '../lib/eventMeta';
import { loadClassCtx, randomId, type ClassGameResult } from '../lib/classroomCtx';
import { readDailyCtx, type DailyGameResult } from '../lib/dailyCtx';
import { mulberry32 } from '../lib/rng';
import { rankedRoundSec } from '../lib/roundLength';
import { ENDING_SCENE_MS, endingOf, escapeSecOf, type RoundEnding } from '../lib/roundEnding';
import { MISS_Y, SPREAD_LOOKBACK, X_RANGE, X_RANGE_PHONE, spreadX } from '../lib/wordFall';
import { comboMark, tierColor, tierLabel } from '../lib/comboStage';
import type { Word, Category } from '../api/types';
import {
  ITEM_POOL,
  randomItemDef,
  MAX_INVENTORY,
  ITEM_DROP_CHANCE,
  SLOW_DURATION_MS,
  FREEZE_DURATION_MS,
  BOOSTER_DURATION_MS,
  BLUR_DURATION_MS,
  SPEEDUP_DURATION_MS,
  BOOSTER_MULTIPLIER,
  SLOW_FACTOR,
  SPEEDUP_FACTOR,
  BOMB_SCORE_PER_WORD,
  TIME_EXTEND_SEC,
  SNIPE_BONUS,
  COMBO_BOOST,
  WORD_BURST_COUNT,
  type ItemEffect,
  type ItemDef,
  type InventoryItem,
  type TimedEffect,
  type ActiveEffect,
} from '../lib/items';
import { itemHint, itemName } from '../lib/itemText';
import { POPUP_BOX_FIT, WORD_BOX_FIT, WORD_TEXT_FIT, fieldAnchor, olderOnTop } from '../lib/fieldAnchor';

interface ActiveWord {
  id: number;
  word: Word;
  x: number;     // % from left (10~90)
  y: number;     // % from top  (0~100)
  speed: number; // %/sec
  item?: ItemDef; // 부착된 아이템 (있을 경우 정답 시 드롭)
}

interface ScorePopup {
  id: number;
  x: number;       // % from left
  y: number;       // % from top
  value: number;
  meaning?: string; // 있으면 점수 아래에 잠시 머무름
}

// ending = 도둑 런의 끝나는 장면(잡힘·도망 성공). 잠깐 보여 주고 over 에서 결과 화면으로 간다
type Phase = 'loading' | 'ready' | 'playing' | 'ending' | 'over';

// 일반 리그 한 판 길이는 lib/roundLength(12월 시즌부터 90초), 오늘의 도전은 서버가 내려준 값(60초)
// 생초보(초보 리그): 2분 30초. 5분은 너무 길다는 판단으로 절반으로 줄였다(2026-11-27 사장).
const SUPER_GAME_DURATION = 150;
// 생초보의 속도는 예전 5분 판과 같은 빠르기로 오른다 — 판만 줄이고 이 값까지 줄이면 낙하·리젠이 두 배 빨리 빨라져
// 초보에게 더 어려워진다. 그래서 2분 30초 판은 예전 5분 판의 앞 절반 속도까지만 간다.
const SUPER_RAMP_SEC = 300;
// 오늘의 도전 난수 갈래 — 한 시드에서 서로 다른 난수열 셋을 만든다(단어 순서 / 위치·아이템 / 아이템 효과).
// 갈래를 나눠야 아이템을 쓰든 말든 떨어지는 단어 순서가 모두에게 같다.
const DAILY_SPAWN_SALT = 0x9e3779b1;
const DAILY_FX_SALT = 0x85ebca6b;
// 연습 리그(is_ranking_league='N') 보정 — 기본 연습: 리젠을 지금보다 1.5배 빠르게
const PRACTICE_SPAWN_MUL = 2.0 / 1.5; // ≈1.333 (기존 2.0 → 리젠 1.5배 빠르게, 간격 짧아짐)
// 일반 리그 낙하 속도를 원래(4.4 → 10 %/초)의 몇 배로 낼지 — 2026-12-03 사장: "난이도가 좀 있네" 로 0.8,
// 같은 날 "그래도 빠르다, 조금만 더" 로 0.7. 배틀(hooks/useBattleEngine.ts)은 숫자를 따로 적어 두니 같이 바꿀 것
const FALL_SCALE = 0.7;
// 연습·초보 리그의 낙하 속도는 원래 속도의 0.6배로 고정 — 일반 속도를 낮춰도 실제 속도가 변하지 않게
// FALL_SCALE 로 나눠 상쇄한다(이미 느린 리그까지 더 늦추면 지루하다)
const PRACTICE_SPEED_MUL = 0.6 / FALL_SCALE;
const PRACTICE_INITIAL_HP = 5;        // 연습 리그는 생명 5개로 시작
// 생초보 모드(is_super_beginner='Y') — 아이용, 천천히 + 한 번에 1~2개만
const SUPER_SPAWN_MUL = 5.0;   // 리젠 간격 ×5 → 시작 약 10초 / 후반 약 3.5초 (덜 자주)
// 낙하 속도는 연습 리그와 같게 — 그 절반(옛 0.3)은 화면을 내려오는 데 80초라 너무 느렸다(2026-11-11). 쉬움은 리젠 간격으로 낸다
const SUPER_SPEED_MUL = PRACTICE_SPEED_MUL;
// 화면이 비면 리젠 간격을 기다리지 않고 곧바로 다음 단어를 낸다. 터지는 연출이 보일 만큼만 쉰다.
// 처음엔 생초보 전용이었고(간격이 최대 10초라) 2026-12-03 부터 모든 리그 — 판 끝 간격을 늘리면서
// 빨리 치는 사람이 단어를 기다리며 쉬지 않게 했다(사장: "고수들은 글자 없어지면 바로 또 나올 거니까")
const EMPTY_RESPAWN_MS = 300;
const SUPER_INITIAL_HP = 5;           // 생초보도 생명 5개
const INITIAL_HP = 5;
const MAX_HP = 8;
// 단어가 나오는 간격(ms) — 판 시작 → 판 끝. 일반 리그의 판 끝 간격은 2026-12-03 에 0.7초 → 1초로 늘렸다:
// 0.7초면 한 판(90초)에 73개쯤 나와 250타쯤 치는 사람은 낙하 속도를 낮춰도 끝까지 못 버틴다(1초면 62개쯤).
// 연습·초보 리그는 이미 간격 배율로 쉽게 맞춰 둔 값이라 예전 0.7초 기준 그대로 둔다
const SPAWN_MS_START = 2000;
const SPAWN_MS_MIN = 1000;
const EASY_SPAWN_MS_MIN = 700;
// 낙하 속도(%/초) — 판 시작 → 판 끝. 지금 3.08 → 7
const SPEED_START = 4.4 * FALL_SCALE;
const SPEED_MAX = 10 * FALL_SCALE;
// 단어가 태어나는 위치 — 상단 HUD(dim+blur 바) 바로 아래. HUD 뒤에서 시작하면 글자가 흐려져 안 읽힌다
const SPAWN_GAP_PX = 16;      // HUD 아랫변과 단어 사이 여백(아이템 '?' 배지가 위로 12px 튀어나옴)
const SPAWN_Y_FALLBACK = 8;   // HUD 높이를 못 잰 경우의 시작 위치(%)
// 도둑 런 표시줄(2줄)은 기존 한 줄 바보다 두껍다. 그 높이로 시작점을 잡으면 단어가 떨어질 거리가 줄어
// 난이도가 달라진다(1080p 에서 낙하 시간 약 10% 감소). 규칙을 그대로 두기 위해 기존 한 줄 바의 실측 높이로 계산한다.
// 2026-11-17 실측: 폭 400px 이상 65px, 미만은 줄바꿈으로 81px.
const LEGACY_HUD_PX = 65;
const LEGACY_HUD_NARROW_PX = 81;
const LEGACY_HUD_WRAP_WIDTH = 400;
const PHONE_MAX_WIDTH = 760;    // heist.css 의 폰 구간과 같은 값
const GONE_SHOW_MS = 500;       // 맞히거나 놓친 단어의 마지막 모습을 치우기까지(heistPlay.css 의 움직임보다 길게)
const BURST_SHOW_MS = 600;
const GOAL_CHIP_SEC = 2.6;      // '이만큼 버텼다' 알림이 떠 있는 시간
const HIT_TOAST_MS = 1500;
const WORDS_LIMIT = 1000;
const COMBO_TIMEOUT_MS = 4000;
const SUPER_COMBO_TIMEOUT_MS = COMBO_TIMEOUT_MS * 2; // 생초보 기본 하한 8초
// 콤보 유지시간은 현재 리젠 간격에 비례 — 항상 리젠보다 길게 (리젠 전에 콤보가 꺼지는 현상 방지)
const COMBO_SPAWN_FACTOR = 2.0;

let _wid = 0;
const newId = () => ++_wid;

// 타격감 — 단어 깰 때 사방으로 튀는 파편 18방향(고정각이라 결정적·가벼움). CSS 라 수량 늘려도 랙 없음.
const BURST_ANGLES = Array.from({ length: 18 }, (_, i) => (i * Math.PI) / 9);
// 살짝의 진동(폰) — 데미지/콤보 마일스톤에만(매타 진동은 과함).
function buzz(ms: number) {
  try { if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(ms); } catch { /* ignore */ }
}

// 파편 가루 레이어 — bursts 에만 의존하는 memo 컴포넌트. 게임의 매-프레임 리렌더(setActive)와 분리해
// 단어 깰 때만 렌더되고, 파편은 CSS 컴포지터 애니로 흘러내림(JS/재조정 비용 0) → 랙 방지.
const BurstLayer = memo(function BurstLayer({ bursts, layer }: { bursts: { id: number; x: number; y: number; combo: number }[]; layer: string }) {
  return (
    <>
      {bursts.map((b) => {
        const gold = b.combo >= 10;
        const color = gold ? '#FFD24C' : '#A99CFF';
        const glow = gold ? '0 0 5px rgba(255,200,0,.6)' : '0 0 4px rgba(150,130,255,.5)';
        return (
          <div
            key={b.id}
            className={`absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none ${layer}`}
            style={{ left: `${b.x}%`, top: `${b.y}%` }}
            aria-hidden
          >
            {BURST_ANGLES.map((ang, i) => {
              const sz = 5 + (i % 3) * 2; // 5/7/9px 변주 — 더 큰 가루
              const dist = 66 + (i % 5) * 22; // 66~154px — 더 넓게 흩어짐
              const dx = Math.cos(ang) * dist;
              const dy = Math.sin(ang) * dist + 34; // 중력 — 더 멀리 아래로 흘러내림
              return (
                <span
                  key={i}
                  className="dust absolute block rounded-full"
                  style={{
                    width: sz,
                    height: sz,
                    left: -(sz / 2),
                    top: -(sz / 2),
                    background: color,
                    boxShadow: glow,
                    '--dx': `${dx.toFixed(1)}px`,
                    '--dy': `${dy.toFixed(1)}px`,
                    animation: `dust ${(0.7 + (i % 3) * 0.14).toFixed(2)}s ease-out forwards`,
                  } as CSSProperties}
                />
              );
            })}
          </div>
        );
      })}
    </>
  );
});

export default function GamePage() {
  const { t, i18n } = useTranslation();
  const { categorySeq } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  // 교실 모드 — 수업 입장 화면이 router state 로 classCode 를 넘긴다. 리그가 다르면 무시(일반 게임).
  const loc = useLocation();
  const stateClassCode = (loc.state as { classCode?: string } | null)?.classCode;
  const classCtx = useMemo(() => {
    const ctx = loadClassCtx(stateClassCode);
    return ctx && ctx.categorySeq === Number(categorySeq) ? ctx : null;
  }, [stateClassCode, categorySeq]);
  // 오늘의 도전 — 도전 시작 화면이 router state 로 날짜·시드·판 길이를 넘긴다. 없거나 리그가 다르면 일반 게임.
  const dailyCtx = useMemo(() => readDailyCtx(loc.state, Number(categorySeq)), [loc.state, categorySeq]);
  const exitPath = classCtx ? `/class/${classCtx.code}` : dailyCtx ? '/daily' : '/league'; // 그만두기·뒤로가기 목적지
  const exitLabel = classCtx ? t('classroom.backToClass') : dailyCtx ? t('daily.backToDaily') : t('game.chooseLeague');
  // 도둑 런 화면(올리브영 구도). 수업에서 시작한 게임도 같은 화면이다(2026-12-02 — 그 전에는 수업 게임만 칠판 화면이었다).
  // 수업 게임은 캐릭터만 학생으로 바꾸고(castForClass), 표시줄의 로그인·이벤트 칩을 뺀다. 규칙·판정·결과 제출은 그대로.
  const isHeist = SITE_THEME === 'heist';
  const hitLayer = isHeist ? 'z-[31]' : 'z-20'; // 맞힌 자리의 점수와 파편 — 도둑 런의 떨어지는 단어(z 30)보다 앞
  const speedFillRef = useRef<HTMLDivElement>(null); // 속도 게이지 — HeistScene 이 직접 갱신
  const vvBox = useVisualViewportBox(); // 모바일 키보드 올라온 만큼 게임 화면을 '보이는 영역'으로 고정(낙하 시작점이 화면 밖으로 안 나가게)
  const [eventTitle, setEventTitle] = useState<string | null>(null);
  // 활성 친구추천 이벤트 → 게임화면 랭크확인(초대) 버튼
  useEffect(() => {
    api
      .referralRankings(undefined, 1)
      .then((d) => setEventTitle(d.event?.title ?? null))
      .catch(() => {});
  }, []);
  // 게임 중 이탈 — 점수 저장 안 됨 안내 후 이동
  const goWithConfirm = (path: string) => {
    if (phase === 'ending') return; // 끝나는 장면(1~2초) — 여기서 나가면 방금 친 판의 결과가 사라진다
    if (window.confirm(t('game.quitConfirm'))) nav(path);
  };

  // 콤보 마일스톤 화면 펀치 — 게임 화면을 살짝 줌(타격감). reduced-motion 존중. 마일스톤만이라 reflow 부담 없음.
  const punchRef = useRef<HTMLDivElement>(null);
  const screenPunch = () => {
    const el = punchRef.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    el.style.animation = 'none';
    void el.offsetWidth; // 리플로우 → 애니메이션 재시작
    el.style.animation = 'gamePunch 130ms ease-out';
  };

  // 낙하 시작 위치(% from top) — HUD 실제 높이를 재서 그 바로 아래. 모바일에서 HUD 가 두꺼워져도 따라간다
  const hudRef = useRef<HTMLDivElement>(null);
  const spawnTopPct = (): number => {
    const hudH = isHeist
      ? (window.innerWidth < LEGACY_HUD_WRAP_WIDTH ? LEGACY_HUD_NARROW_PX : LEGACY_HUD_PX)
      : hudRef.current?.offsetHeight ?? 0;
    const fieldH = punchRef.current?.clientHeight ?? 0;
    if (hudH === 0 || fieldH === 0) return SPAWN_Y_FALLBACK;
    return ((hudH + SPAWN_GAP_PX) / fieldH) * 100;
  };

  // 새 단어가 앞 단어와 같은 줄기로 떨어지지 않게 — 최근에 나온 가로 자리(최근 것이 앞)
  const recentXRef = useRef<number[]>([]);
  /** 난수(0~1)를 새 단어의 가로 자리(%)로. recent = 앞에 나온 단어들의 자리 */
  const placeX = (roll: number, recent: readonly number[]): number => {
    if (!isHeist) return X_RANGE.min + roll * X_RANGE.span;
    // 오늘의 도전은 누구에게나 같은 자리에 떨어져야 하므로 화면 폭을 보지 않는다
    const isPhoneRange = !dailyCtx && window.innerWidth <= PHONE_MAX_WIDTH;
    return spreadX(roll, recent, isPhoneRange ? X_RANGE_PHONE : X_RANGE);
  };

  const [words, setWords] = useState<Word[]>([]);
  const [catInfo, setCatInfo] = useState<Category | null>(null);
  const [isPractice, setIsPractice] = useState(false);
  const [isSuperBeginner, setIsSuperBeginner] = useState(false);
  const inputHint = useInputHint(isSuperBeginner ? 'beginner' : 'game');
  // 퍼널 측정용 판 종류 — 시작(play_game)과 끝(round_end)이 같은 이름을 쓴다
  const playKind = classCtx ? 'class' : dailyCtx ? 'daily' : isPractice ? 'practice' : isSuperBeginner ? 'beginner' : 'ranking';
  const [phase, setPhase] = useState<Phase>('loading');
  // 단어가 내려오는 길(도둑 런) — 규칙 높이를 표시줄 아래 ~ 입력 판 윗변 사이로 눌러 그린다(lib/wordFall)
  const { pathRef: fallPathRef, slot: groundSlot } = useFallPath(punchRef, spawnTopPct, isHeist && phase !== 'loading' && phase !== 'ready');
  const [readyCountdown, setReadyCountdown] = useState<number | null>(null); // 랭킹전 자동 시작 카운트
  const [active, setActive] = useState<ActiveWord[]>([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [hp, setHp] = useState(INITIAL_HP);
  const [correct, setCorrect] = useState(0);
  const [miss, setMiss] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [input, setInput] = useState('');
  const [inputWarn, setInputWarn] = useState(false); // 비정상 입력(음성/붙여넣기/매크로) 차단 안내
  const [err, setErr] = useState<string | null>(null);
  const [lastHit, setLastHit] = useState<{ id: number; word: Word } | null>(null);
  const [comboFx, setComboFx] = useState<ComboPop | null>(null);
  const [popups, setPopups] = useState<ScorePopup[]>([]);
  // 타격감 파편 버스트 — 단어 깬 자리(x,y%)에서 사방으로 터짐. ~0.6s 후 자동 제거.
  const [bursts, setBursts] = useState<{ id: number; x: number; y: number; combo: number }[]>([]);
  // 도둑 런 — 맞히거나 놓친 단어의 마지막 모습, 놓친 단어가 내려앉은 자리(먼지가 인다)
  const [gone, setGone] = useState<GoneWord[]>([]);
  const [landings, setLandings] = useState<HeistBurst[]>([]);
  const [muted, setMuted] = useState(sound.isMuted());
  const [inventory, setInventory] = useState<(InventoryItem | null)[]>(() =>
    Array<InventoryItem | null>(MAX_INVENTORY).fill(null),
  );
  const [effects, setEffects] = useState<ActiveEffect[]>([]);
  const [effectsTick, setEffectsTick] = useState(0); // 남은시간 표시용 강제 리렌더
  const [bonusTime, setBonusTime] = useState(0); // 시간연장 누적 (초)
  const [shields, setShields] = useState(0); // 방어막 스택
  const [lastItem, setLastItem] = useState<{ id: number; item: ItemDef } | null>(null);

  const activeRef = useRef<ActiveWord[]>([]);
  const comboRef = useRef(0);
  const effectsRef = useRef<ActiveEffect[]>([]);
  const inventoryRef = useRef<(InventoryItem | null)[]>([]);
  const shieldsRef = useRef(0);
  const bonusTimeRef = useRef(0);
  const lastHitAtRef = useRef(0); // performance.now() of last successful hit
  const itemsUsedRef = useRef(0); // 이 판에서 발동한 아이템 수(슬롯 사용 + 즉시 발동) — 결과와 함께 저장

  // 입력 보안 — 음성받아쓰기/붙여넣기/매크로(JS 주입) 차단용
  const inputRef = useRef<HTMLInputElement>(null);
  const sawTrustedKeyRef = useRef(false); // 마지막 onChange 이후 '신뢰된(isTrusted)' 키 입력 여부
  const isComposingRef = useRef(false);   // 한글 IME 조합 중 여부
  const warnTimerRef = useRef<number | null>(null);

  // 모드별 게임 시간 — 오늘의 도전은 서버가 정한 길이, 생초보 2분 30초, 그 외는 일반 리그 길이.
  // 일반 리그 길이는 이 화면에 들어온 순간 한 번만 정한다(판 도중에 바뀌면 낙하 속도가 튄다).
  const [rankedSec] = useState(() => rankedRoundSec());
  const gameDuration = dailyCtx ? dailyCtx.durationSec : isSuperBeginner ? SUPER_GAME_DURATION : rankedSec;
  // 판이 끝난 모양 — 하트가 다 떨어져도 정해진 시간 이상 버텼으면 도망 성공(lib/roundEnding).
  // 마지막 하트가 떨어진 그 화면에서 바로 정한다(phase 는 한 박자 뒤에 바뀐다) — 성공한 판에 경광등이 울리지 않게
  const goalSec = escapeSecOf(gameDuration);
  const survivedSec = Math.round(Math.min(gameDuration + bonusTime, elapsed));
  const isRoundOver = phase === 'ending' || phase === 'over' || (phase === 'playing' && hp === 0);
  const ending: RoundEnding | null = isHeist && isRoundOver ? endingOf(survivedSec, gameDuration) : null;
  const endRound = () => setPhase(isHeist ? 'ending' : 'over');
  // 오늘의 도전 난수 — 판이 시작될 때(게임 루프) 시드로 새로 만든다. 일반 게임은 null(Math.random).
  const dailyRngRef = useRef<{ word: () => number; spawn: () => number; fx: () => number } | null>(null);

  // 리그 단계(lib/leagueStages) — 단계가 있는 리그는 경과 시간에 맞는 묶음에서만 단어를 뽑는다. 없는 리그는 전체에서.
  // 오늘의 도전은 단계를 쓰지 않는다 — 단계는 경과 시간으로 묶음을 골라, 같은 n번째 단어가 보장되지 않는다
  const stages = useMemo(() => (dailyCtx ? null : stagesForLeague(catInfo?.code)), [catInfo, dailyCtx]);
  const stagePools = useMemo(() => (stages ? buildStagePools(words, stages) : null), [words, stages]);
  const pickWord = (atSec: number, rand: () => number = Math.random): Word => {
    const pool = stages && stagePools ? stagePools[stageIndexAt(stages, atSec)] : words;
    return pool[Math.floor(rand() * pool.length)];
  };
  const stageIndex = stages ? stageIndexAt(stages, elapsed) : -1;
  // 다음 단계가 열릴 때 알림음(첫 단계는 게임 시작음과 겹치므로 제외)
  useEffect(() => {
    if (phase === 'playing' && stageIndex > 0) sound.play('start');
  }, [stageIndex, phase]);

  useEffect(() => { activeRef.current = active; }, [active]);
  useEffect(() => { comboRef.current = combo; }, [combo]);
  useEffect(() => { effectsRef.current = effects; }, [effects]);
  useEffect(() => { inventoryRef.current = inventory; }, [inventory]);
  useEffect(() => { shieldsRef.current = shields; }, [shields]);
  useEffect(() => { bonusTimeRef.current = bonusTime; }, [bonusTime]);

  // 콤보 이펙트 자동 사라짐 (등장 후 1초 뒤 페이드 시작 — 도둑 런은 CSS 가 그 전에 사라지게 하고 여기서 치운다)
  useEffect(() => {
    if (!comboFx) return;
    const id = comboFx.id;
    const t = setTimeout(() => {
      setComboFx((cur) => (cur?.id === id ? null : cur));
    }, isHeist ? 1250 : 1000);
    return () => clearTimeout(t);
  }, [comboFx?.id]);

  // hit toast 자동 사라짐
  useEffect(() => {
    if (!lastHit) return;
    const id = lastHit.id;
    const t = setTimeout(() => {
      setLastHit((cur) => (cur?.id === id ? null : cur));
    }, HIT_TOAST_MS);
    return () => clearTimeout(t);
  }, [lastHit?.id]);

  // 아이템 픽업 토스트 자동 사라짐
  useEffect(() => {
    if (!lastItem) return;
    const id = lastItem.id;
    const t = setTimeout(() => {
      setLastItem((cur) => (cur?.id === id ? null : cur));
    }, 2500);
    return () => clearTimeout(t);
  }, [lastItem?.id]);

  // 사운드 프리로드
  useEffect(() => { sound.preload(); }, []);

  // 캐릭터 쌍 — 리그에 따라 도둑·학생·병아리·신부(heistCast.ts). 주소에 ?cast=bride 처럼 붙이면 그 쌍으로 미리 볼 수 있다.
  // 종료화면이 같은 캐릭터를 이어 보여 주도록 기억해 둔다. 그림만 바뀌고 게임 규칙은 같다.
  const cast =
    parseCast(new URLSearchParams(loc.search).get('cast')) ?? (classCtx ? castForClass(catInfo?.code) : castForLeague(catInfo?.code));
  useEffect(() => {
    if (isHeist && catInfo) rememberCast(cast);
  }, [isHeist, catInfo, cast]);

  // 배경음 — 도둑 런 게임 중에만 흐른다(교실 모드는 한 반이 동시에 치므로 넣지 않는다). 끝나거나 나가면 멈춘다
  useEffect(() => {
    if (!isHeist || phase !== 'playing') return;
    chipBgm.start();
    return () => chipBgm.stop();
  }, [isHeist, phase]);

  // 게임 중: 화면 어디서 키를 눌러도 항상 입력칸으로 포커스 (Enter 포함)
  useEffect(() => {
    if (phase !== 'playing') return;
    const refocus = (e: KeyboardEvent) => {
      const el = inputRef.current;
      if (!el || document.activeElement === el) return;
      // 단축키/기능키(F5, Ctrl+C, 새로고침 등)는 가로채지 않음
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      // 소리 조절 판 안에서 누른 키(슬라이더 화살표·Esc)도 가로채지 않는다 — 판이 조작 끝에 포커스를 돌려준다
      if (e.target instanceof Element && e.target.closest('.heist-sound-panel')) return;
      el.focus();
    };
    window.addEventListener('keydown', refocus);
    return () => window.removeEventListener('keydown', refocus);
  }, [phase]);

  // 단어 풀 + 카테고리 정보 로드 (연습/랭킹 구분)
  useEffect(() => {
    if (!categorySeq) return;
    setPhase('loading');
    Promise.all([
      api.words(Number(categorySeq), WORDS_LIMIT, dailyCtx?.seed),
      api.categories(),
    ])
      .then(([res, cats]) => {
        if (!res.words || res.words.length === 0) {
          setErr(t('game.emptyWordPool'));
          return;
        }
        const cat = cats.find((c) => c.seq === Number(categorySeq));
        setCatInfo(cat ?? null);
        // 오늘의 도전은 모두 같은 조건(일반 속도)으로 친다 — 리그 설정이 바뀌어도 속도·생명이 달라지지 않게
        const superBeginner = !dailyCtx && cat?.is_super_beginner === 'Y';
        // 연습(랭킹 미집계) 여부는 is_ranking_league 로만 정한다.
        // 생초보 속도 + 랭킹 리그(Y/Y) = 초보리그: 천천히 내려오되 점수는 랭킹에 집계된다.
        const practice = !dailyCtx && cat?.is_ranking_league === 'N';
        setIsSuperBeginner(superBeginner);
        setIsPractice(practice);
        setHp(superBeginner ? SUPER_INITIAL_HP : practice ? PRACTICE_INITIAL_HP : INITIAL_HP);
        setWords(res.words);
        setPhase('ready');
      })
      .catch((e) => setErr(String(e)));
  }, [categorySeq]);

  // 모든 모드: 시작 버튼 없이 5초 카운트(5,4,3,2,1) 후 자동 시작(기획 2026-06-15 수정요청3).
  useEffect(() => {
    if (phase !== 'ready') {
      setReadyCountdown(null);
      return;
    }
    setReadyCountdown(5);
    let remaining = 5;
    const id = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(id);
        setReadyCountdown(0);
        sound.play('start');
        setPhase('playing');
      } else {
        setReadyCountdown(remaining);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  // 게임 루프
  useEffect(() => {
    if (phase !== 'playing' || words.length === 0) return;

    let raf = 0;
    let last = performance.now();
    let spawnAcc = Infinity; // 시작하자마자 첫 단어 즉시 스폰 (첫 프레임에서 바로 발동)
    let emptyAcc = 0;        // 화면에 단어가 하나도 없는 채로 흐른 시간(ms)
    let tAcc = 0;
    let effectsTickAcc = 0;
    recentXRef.current = [];

    // 오늘의 도전: 시드로 만든 난수열을 쓴다 → 같은 날 같은 리그면 누구에게나 n번째 단어·위치·아이템이 같다
    dailyRngRef.current = dailyCtx
      ? {
          word: mulberry32(dailyCtx.seed),
          spawn: mulberry32((dailyCtx.seed ^ DAILY_SPAWN_SALT) >>> 0),
          fx: mulberry32((dailyCtx.seed ^ DAILY_FX_SALT) >>> 0),
        }
      : null;

    const spawnOne = (speed: number) => {
      const seeded = dailyRngRef.current;
      const rand = seeded?.spawn ?? Math.random;
      const w = pickWord(tAcc, seeded?.word);
      // 난수는 단어마다 항상 같은 개수(셋)를 뽑는다 — 아이템이 붙든 말든 다음 단어의 값이 밀리지 않게
      const itemRoll = rand();
      const xRoll = rand();
      const itemDef = randomItemDef(rand);
      const x = placeX(xRoll, recentXRef.current);
      recentXRef.current = [x, ...recentXRef.current].slice(0, SPREAD_LOOKBACK);
      setActive((prev) => [
        ...prev,
        {
          id: newId(),
          word: w,
          x,
          y: spawnTopPct(),
          speed,
          item: itemRoll < ITEM_DROP_CHANCE ? itemDef : undefined,
        },
      ]);
    };

    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      tAcc += dt;
      spawnAcc += dt * 1000;
      effectsTickAcc += dt * 1000;

      const effectiveDuration = gameDuration + bonusTimeRef.current;
      // 진행도(0~1) — 낙하 속도·리젠 간격이 이 값을 따라 오른다. 생초보는 판 길이가 아니라 SUPER_RAMP_SEC 기준
      const p = Math.min(1, tAcc / (isSuperBeginner ? SUPER_RAMP_SEC : effectiveDuration));
      const spawnMul = isSuperBeginner ? SUPER_SPAWN_MUL : isPractice ? PRACTICE_SPAWN_MUL : 1;
      const fallMul = isSuperBeginner ? SUPER_SPEED_MUL : isPractice ? PRACTICE_SPEED_MUL : 1;
      const spawnMsMin = isSuperBeginner || isPractice ? EASY_SPAWN_MS_MIN : SPAWN_MS_MIN;
      const spawnMs = (SPAWN_MS_START - (SPAWN_MS_START - spawnMsMin) * p) * spawnMul;
      const baseSpeed = (SPEED_START + (SPEED_MAX - SPEED_START) * p) * fallMul;

      // 활성 효과에 따른 속도 배율 (freeze > slow > speedup 순 우선)
      const fx = effectsRef.current;
      const isFreeze = fx.some((e) => e.effect === 'freeze');
      const isSlow = fx.some((e) => e.effect === 'slow_motion');
      const isSpeedup = fx.some((e) => e.effect === 'speedup');
      const speedMul = isFreeze ? 0 : isSlow ? SLOW_FACTOR : isSpeedup ? SPEEDUP_FACTOR : 1;

      setElapsed(tAcc);

      setActive((prev) => {
        const missed: ActiveWord[] = [];
        const next: ActiveWord[] = [];
        for (const a of prev) {
          const ny = a.y + a.speed * speedMul * dt;
          if (ny >= MISS_Y) {
            missed.push(a);
          } else {
            next.push({ ...a, y: ny });
          }
        }
        const bottomHits = missed.length;
        if (bottomHits > 0) {
          markMissed(missed);
          // 방어막 우선 소진
          const shieldsLeft = shieldsRef.current;
          const absorbed = Math.min(shieldsLeft, bottomHits);
          const damage = bottomHits - absorbed;
          if (absorbed > 0) setShields((s) => Math.max(0, s - absorbed));
          if (damage > 0) {
            setHp((h) => Math.max(0, h - damage));
            buzz(70); // 데미지 시 진동(폰) — 위기 체감
          }
          setMiss((m) => m + bottomHits);
          setCombo(0);
          sound.play('miss');
        }
        return next;
      });

      // 화면이 빈 채로 잠깐 지나면 리젠 간격과 무관하게 바로 한 단어를 낸다(모든 리그)
      emptyAcc = activeRef.current.length === 0 ? emptyAcc + dt * 1000 : 0;
      const isEmptyRespawn = emptyAcc >= EMPTY_RESPAWN_MS;
      if (spawnAcc >= spawnMs || isEmptyRespawn) {
        spawnAcc = 0;
        emptyAcc = 0;
        spawnOne(baseSpeed);
      }

      // 효과 만료 + 남은시간 표시용 주기적 리렌더
      setEffects((prev) => {
        const remaining = prev.filter((e) => e.endsAt > now);
        return remaining.length === prev.length ? prev : remaining;
      });
      if (effectsTickAcc >= 100) {
        effectsTickAcc = 0;
        if (effectsRef.current.length > 0) setEffectsTick((t) => t + 1);
      }

      // 콤보 타임아웃: 마지막 정답 후 일정시간 입력 못하면 초기화
      const comboBase = isSuperBeginner ? SUPER_COMBO_TIMEOUT_MS : COMBO_TIMEOUT_MS;
      const comboTimeout = Math.max(comboBase, spawnMs * COMBO_SPAWN_FACTOR);
      if (
        lastHitAtRef.current > 0 &&
        now - lastHitAtRef.current > comboTimeout &&
        comboRef.current > 0
      ) {
        setCombo(0);
        lastHitAtRef.current = 0;
      }

      if (tAcc >= effectiveDuration) {
        endRound();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, words, stagePools, isPractice, isSuperBeginner]);

  // HP 0 → 종료
  useEffect(() => {
    if (phase === 'playing' && hp === 0) endRound();
  }, [hp, phase]);

  // 끝나는 장면을 잠깐 보여 주고 결과 화면으로
  useEffect(() => {
    if (phase !== 'ending' || !ending) return;
    const id = setTimeout(() => setPhase('over'), ENDING_SCENE_MS[ending]);
    return () => clearTimeout(id);
  }, [phase, ending]);

  // 판이 끝나는 순간 한 번 — 소리(도망 성공의 소리는 씬이 낸다)와 퍼널 기록.
  // 끝까지 친 판: 이름이 play_ 로 시작하면 관리자 대시보드가 '플레이 시도'로 또 세므로 round_end 로 둔다
  useEffect(() => {
    if (!isRoundOver) return;
    if (ending !== 'escaped') sound.play('over');
    track('round_end', metaLine({ k: playKind, ui: i18n.language, lg: categorySeq, r: hp <= 0 ? 'hp' : 'time', t: survivedSec }));
  }, [isRoundOver]);

  // 게임 오버 시 결과 화면으로
  useEffect(() => {
    if (phase !== 'over') return;
    const playTime = Math.min(gameDuration + bonusTime, elapsed);
    const total = correct + miss;
    const accuracy = total === 0 ? 0 : correct / total;
    const wpm = playTime > 0 ? Math.round((correct / playTime) * 60) : 0;

    // 오늘의 도전 — 월간 랭킹 저장(score_save)을 거치지 않고 그날 순위표로. client_hash = 이 판 1회 제출 키.
    if (dailyCtx) {
      const result: DailyGameResult = {
        date: dailyCtx.date,
        category_seq: dailyCtx.categorySeq,
        category_name: catInfo?.name ?? '',
        duration_sec: dailyCtx.durationSec,
        score,
        max_combo: maxCombo,
        correct_count: correct,
        miss_count: miss,
        accuracy: Number(accuracy.toFixed(4)),
        wpm,
        play_time_sec: Math.round(playTime),
        items_used: itemsUsedRef.current,
        client_hash: randomId(16),
      };
      nav('/daily/result', { replace: true, state: { result } });
      return;
    }

    // 교실 모드 — 일반 저장(score_save)·로그인 CTA 를 거치지 않고 반 랭킹으로. resultId = 이 판 1회 제출 키.
    if (classCtx) {
      const result: ClassGameResult = {
        resultId: randomId(16),
        category_seq: Number(categorySeq),
        score,
        max_combo: maxCombo,
        correct_count: correct,
        miss_count: miss,
        accuracy: Number(accuracy.toFixed(4)),
        wpm,
        play_time_sec: Math.round(playTime),
        round_sec: gameDuration,
      };
      nav(`/class/${classCtx.code}/result`, { replace: true, state: { result } });
      return;
    }

    nav('/game-over', {
      replace: true,
      state: {
        category_seq: Number(categorySeq),
        is_practice: isPractice,
        score,
        max_combo: maxCombo,
        correct_count: correct,
        miss_count: miss,
        accuracy: Number(accuracy.toFixed(4)),
        wpm,
        play_time_sec: Math.round(playTime),
        items_used: itemsUsedRef.current,
        // 판 키 — 결과 화면을 새로고침하거나 뒤로 가기로 다시 열어도 서버가 같은 판을 한 번만 저장한다
        client_hash: randomId(16),
        // 이 판의 길이 — 결과 화면의 '내 기록'이 길이가 다른 판끼리 견주지 않게 한다
        round_sec: gameDuration,
      },
    });
  }, [phase]);

  // 퍼널 측정: 한 판 시작(playing 진입) 시 1회 기록(게스트 포함). 모드 구분 meta. 끝까지 친 판은 위의 round_end.
  const playTrackedRef = useRef(false);
  useEffect(() => {
    if (phase === 'playing' && !playTrackedRef.current) {
      playTrackedRef.current = true;
      track('play_game', playKind);
    }
  }, [phase, isPractice, isSuperBeginner]);

  // 플레이 중 브라우저 '뒤로가기' 가드 — 화면 안 '그만두기'와 동일하게 확인 후 이탈.
  // (HashRouter→BrowserRouter 컷오버로 백버튼이 실제 history를 pop → 확인 없이 튕기고
  //  진행 점수가 날아가던 문제 방지. sentinel 항목을 쌓아 첫 뒤로가기를 이 화면에서 가로챈다.)
  // 끝나는 장면에서는 묻지 않고 막기만 한다 — 그때 나가면 방금 친 판의 결과가 사라진다.
  const isGuarded = phase === 'playing' || phase === 'ending';
  const isEndingRef = useRef(false);
  isEndingRef.current = phase === 'ending';
  useEffect(() => {
    if (!isGuarded) return;
    window.history.pushState({ gameGuard: true }, '');
    const onPop = () => {
      if (!isEndingRef.current && window.confirm(t('game.quitConfirm'))) {
        nav(exitPath);
      } else {
        window.history.pushState({ gameGuard: true }, ''); // 취소 → 가드 복원
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [isGuarded, t, nav, exitPath]);

  // 비정상 입력 차단 시 잠깐 안내 플래시
  const flashInputWarn = () => {
    setInputWarn(true);
    if (warnTimerRef.current) window.clearTimeout(warnTimerRef.current);
    warnTimerRef.current = window.setTimeout(() => setInputWarn(false), 1200);
  };

  // 단어가 지금 화면에 그려진 자리 — 도둑 런은 규칙 높이와 그리는 자리가 달라 화면에서 직접 잰다
  const spotOf = (a: ActiveWord) =>
    (isHeist ? readWordSpot(punchRef.current, a.id) : null) ?? { x: a.x, y: a.y, top: a.y };

  /** 화면을 떠나는 단어의 마지막 모습을 그 자리에 잠깐 남긴다(도둑 런 — 다른 테마는 framer 의 exit 가 한다) */
  const leaveTrace = (targets: readonly ActiveWord[], how: GoneWord['how']) => {
    if (!isHeist) return;
    const path = fallPathRef.current;
    const ids = new Set(targets.map((a) => a.id));
    setGone((prev) => [...prev.filter((g) => !ids.has(g.id)), ...targets.map((a) => goneWordOf(a, how, path))]);
    setTimeout(() => setGone((prev) => prev.filter((g) => !ids.has(g.id))), GONE_SHOW_MS);
  };

  /** 놓친 단어 — 내려앉은 자리에 붉게 남기고 먼지를 낸다. 어느 단어 때문에 하트가 깎였는지 보이게 */
  const markMissed = (missed: readonly ActiveWord[]) => {
    if (!isHeist) return;
    setLandings(missed.map((a) => ({ id: newId(), x: spotOf(a).x, y: fallPathRef.current.floor })));
    leaveTrace(missed.map((a) => ({ ...a, y: MISS_Y })), 'missed');
  };

  /** 맞힌(터뜨린) 단어들의 한가운데에서 파편이 튄다 */
  const burstAt = (targets: readonly ActiveWord[], atCombo: number) => {
    const fresh = targets.map((a) => {
      const { x, y } = spotOf(a);
      return { id: newId(), x, y, combo: atCombo };
    });
    const ids = new Set(fresh.map((b) => b.id));
    setBursts((prev) => [...prev, ...fresh]);
    setTimeout(() => setBursts((prev) => prev.filter((b) => !ids.has(b.id))), BURST_SHOW_MS);
  };

  // Enter(또는 생초보 모드 스페이스) 시 매칭 검사 + 항상 클리어
  // override: onChange에서 공백 감지로 넘길 때 입력값 직접 전달 (IME 조합 race 회피)
  const onSubmitInput = (override?: string) => {
    if (phase !== 'playing') return; // 끝나는 장면 동안은 치지 못한다
    const t = (override ?? input).trim().toLowerCase();
    setInput('');
    if (!t) return;
    const hit = activeRef.current.find((a) => a.word.word.toLowerCase() === t);
    if (!hit) {
      // 틀린 Enter → 콤보 초기화
      if (comboRef.current > 0) setCombo(0);
      lastHitAtRef.current = 0;
      sound.play('wrong');
      return;
    }

    const nextCombo = comboRef.current + 1;
    const boosterOn = effectsRef.current.some((e) => e.effect === 'booster');
    const boosterMul = boosterOn ? BOOSTER_MULTIPLIER : 1;
    const gain = clearScore(hit.word.word.length, nextCombo, boosterMul);
    const isMark = comboMark(comboRef.current, nextCombo) !== null; // 5·10·15 … 를 지나는 순간
    const spot = spotOf(hit);
    leaveTrace([hit], 'hit');

    setActive((prev) => prev.filter((a) => a.id !== hit.id));
    setCombo(nextCombo);
    setMaxCombo((m) => Math.max(m, nextCombo));
    setCorrect((c) => c + 1);
    setScore((s) => s + gain);
    lastHitAtRef.current = performance.now();
    const id = Date.now();
    setLastHit({ id, word: hit.word });
    setComboFx({ id, combo: nextCombo, isMark });

    // 터진 자리에 점수 popup (뜻이 있으면 함께 잠시 표시)
    const popupId = newId();
    const meaning = hit.word.meaning?.trim() || undefined;
    setPopups((prev) => [...prev, { id: popupId, x: hit.x, y: spot.top, value: gain, meaning }]);
    setTimeout(() => {
      setPopups((prev) => prev.filter((p) => p.id !== popupId));
    }, meaning ? 1800 : 1000);

    // 타격감 — 깬 자리에 파편 버스트(콤보 높으면 금빛). 0.6s 후 정리.
    burstAt([hit], nextCombo);

    // 사운드: 매 정답 hit, 콤보 마일스톤(5마다)에는 combo도 추가
    sound.play('hit');
    if (isMark) {
      sound.play('combo');
      buzz(45); // 콤보 마일스톤 진동(폰)
      screenPunch(); // 콤보 달성 시 화면 펀치(살짝 줌) — 타격감 절정
    }

    // 아이템 드롭
    if (hit.item) {
      setLastItem({ id: newId(), item: hit.item });
      if (hit.item.slot) {
        // 슬롯 저장 — 빈 자리(가장 앞쪽)에만 채움. 슬롯 위치는 고정.
        setInventory((prev) => {
          const idx = prev.findIndex((s) => s == null);
          if (idx === -1) return prev; // 슬롯 가득
          const next = [...prev];
          next[idx] = { id: newId(), ...hit.item! };
          return next;
        });
      } else {
        // 즉시 발동
        applyEffect(hit.item.effect);
      }
    }
  };

  // 아이템 사용 — 인벤토리 슬롯 인덱스로 발동
  const useItemAt = (idx: number) => {
    if (phase !== 'playing') return;
    const item = inventoryRef.current[idx];
    if (!item) return;
    // 사용한 슬롯만 비움 — 나머지 슬롯은 당겨오지 않고 위치 고정.
    setInventory((prev) => {
      const next = [...prev];
      next[idx] = null;
      return next;
    });
    applyEffect(item.effect);
  };

  const addTimedEffect = (effect: TimedEffect, durationMs: number) => {
    const now = performance.now();
    setEffects((prev) => [
      ...prev.filter((e) => e.effect !== effect),
      { id: newId(), effect, endsAt: now + durationMs },
    ]);
  };

  const applyEffect = (effect: ItemEffect) => {
    itemsUsedRef.current += 1;
    switch (effect) {
      // ===== 슬롯 =====
      case 'slow_motion':
        addTimedEffect('slow_motion', SLOW_DURATION_MS);
        sound.play('combo');
        break;
      case 'freeze':
        addTimedEffect('freeze', FREEZE_DURATION_MS);
        sound.play('combo');
        break;
      case 'booster':
        addTimedEffect('booster', BOOSTER_DURATION_MS);
        sound.play('combo');
        break;
      case 'clear_all': {
        // 폭탄: 모든 단어 폭파, 단어당 점수 보너스 (콤보 X)
        const cleared = activeRef.current;
        const bonus = cleared.length * BOMB_SCORE_PER_WORD;
        const baseTs = Date.now();
        const newPopups: ScorePopup[] = cleared.map((a, i) => ({
          id: baseTs + i,
          x: a.x,
          y: spotOf(a).top,
          value: BOMB_SCORE_PER_WORD,
        }));
        burstAt(cleared, comboRef.current);
        leaveTrace(cleared, 'hit');
        setActive([]);
        setScore((s) => s + bonus);
        setCorrect((c) => c + cleared.length);
        setPopups((prev) => [...prev, ...newPopups]);
        newPopups.forEach((p) => {
          setTimeout(() => {
            setPopups((prev) => prev.filter((x) => x.id !== p.id));
          }, 1000);
        });
        sound.play('combo');
        sound.play('hit');
        break;
      }
      case 'time_extend':
        setBonusTime((t) => t + TIME_EXTEND_SEC);
        sound.play('combo');
        break;
      case 'shield':
        setShields((s) => s + 1);
        sound.play('combo');
        break;
      case 'snipe': {
        // 가장 아래쪽 단어 1개 즉시 폭파 (+SNIPE_BONUS)
        const list = activeRef.current;
        if (list.length === 0) {
          sound.play('wrong');
          break;
        }
        let target = list[0];
        for (const a of list) if (a.y > target.y) target = a;
        const top = spotOf(target).top;
        burstAt([target], comboRef.current);
        leaveTrace([target], 'hit');
        setActive((prev) => prev.filter((a) => a.id !== target.id));
        setScore((s) => s + SNIPE_BONUS);
        setCorrect((c) => c + 1);
        const pid = newId();
        setPopups((prev) => [...prev, { id: pid, x: target.x, y: top, value: SNIPE_BONUS }]);
        setTimeout(() => setPopups((prev) => prev.filter((p) => p.id !== pid)), 1000);
        sound.play('hit');
        break;
      }
      case 'combo_boost': {
        const next = comboRef.current + COMBO_BOOST;
        setCombo(next);
        setMaxCombo((m) => Math.max(m, next));
        lastHitAtRef.current = performance.now();
        if (isHeist) setComboFx({ id: Date.now(), combo: next, isMark: true });
        sound.play('combo');
        break;
      }
      // ===== 즉시 발동 =====
      case 'heal':
        setHp((h) => Math.min(MAX_HP, h + 1));
        sound.play('combo');
        break;
      case 'blur':
        addTimedEffect('blur', BLUR_DURATION_MS);
        sound.play('wrong');
        break;
      case 'speedup':
        addTimedEffect('speedup', SPEEDUP_DURATION_MS);
        sound.play('wrong');
        break;
      case 'word_burst': {
        // 즉시 N개 추가 스폰 (현재 진행도 기반 속도로)
        if (words.length === 0) break;
        const tNow = elapsed;
        const p = Math.min(1, tNow / (isSuperBeginner ? SUPER_RAMP_SEC : gameDuration + bonusTimeRef.current));
        const speed = (SPEED_START + (SPEED_MAX - SPEED_START) * p)
          * (isSuperBeginner ? SUPER_SPEED_MUL : isPractice ? PRACTICE_SPEED_MUL : 1);
        const fresh: ActiveWord[] = [];
        const spawnY = spawnTopPct();
        const fxRand = dailyRngRef.current?.fx ?? Math.random;
        // 이 단어들의 자리는 recentXRef 에 적지 않는다 — 적으면 아이템을 언제 썼느냐에 따라 오늘의 도전의 단어 자리가 달라진다
        let nearXs: readonly number[] = recentXRef.current;
        for (let i = 0; i < WORD_BURST_COUNT; i++) {
          const w = pickWord(tNow, fxRand);
          const x = placeX(fxRand(), nearXs);
          nearXs = [x, ...nearXs];
          fresh.push({
            id: newId(),
            word: w,
            x,
            y: spawnY,
            speed,
          });
        }
        setActive((prev) => [...prev, ...fresh]);
        sound.play('wrong');
        break;
      }
      case 'combo_break':
        setCombo(0);
        lastHitAtRef.current = 0;
        sound.play('wrong');
        break;
    }
  };

  if (err) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 gap-4">
        <p className="text-red-400">{t('game.errorPrefix', { msg: err })}</p>
        <button className="btn-ghost" onClick={() => nav(exitPath)}>{exitLabel}</button>
      </div>
    );
  }

  if (phase === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center text-white/60">
        {t('game.loadingWordPool')}
      </div>
    );
  }

  if (phase === 'ready') {
    return (
      <div className={`min-h-screen flex flex-col items-center px-6 gap-4 ${isHeist ? 'justify-start pt-[clamp(28px,10dvh,120px)]' : 'justify-center'}`}>
        {/* 도둑 런: 출발 전에도 달리는 장면을 깐다(게임이 시작되면 게임 화면의 씬으로 바뀐다). 교실 모드는 칠판 화면 그대로.
            안내는 박스 없이 글자만 위쪽 하늘에 둔다(2026-11-17 사장: 박스는 필요 없다, 심플하게) — 가운데의 달리는 도둑을 가리지 않는다 */}
        {isHeist && (
          <div className="fixed inset-0 -z-[5]" aria-hidden>
            <HeistDemoScene mood="ready" cast={cast} groundLine={groundSlot.ground} />
          </div>
        )}
        {dailyCtx && (
          <p className="px-3 py-1 rounded-full bg-[rgba(11,16,38,0.78)] border border-amber-300/50 text-amber-200 text-sm font-extrabold [word-break:keep-all]">
            {t('daily.readyKicker', { sec: dailyCtx.durationSec })}
          </p>
        )}
        {catInfo && (
          <h2 className={isHeist ? 'text-3xl md:text-4xl font-black text-center [word-break:keep-all] drop-shadow-[0_3px_0_rgba(5,7,11,0.7)]' : 'text-3xl font-bold'}>
            {catInfo.name}
          </h2>
        )}
        {(catInfo?.event_title || catInfo?.event_body) && (
          <div className="w-full max-w-md rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-center">
            {catInfo.event_title && (
              <div className="font-bold text-amber-200 mb-0.5">🎁 {catInfo.event_title}</div>
            )}
            {catInfo.event_body && (
              <div className="text-sm text-amber-100/80 whitespace-pre-wrap">{catInfo.event_body}</div>
            )}
            {catInfo.open_at && catInfo.close_at && (
              <div className="text-xs text-amber-100/60 mt-1">🗓 {catInfo.open_at} ~ {catInfo.close_at}</div>
            )}
          </div>
        )}
        {isSuperBeginner ? (
          <div className="px-4 py-2 rounded-xl bg-sky-500/15 border border-sky-400/40 text-sky-200 text-sm text-center">
            {t('game.superBeginnerBanner')}
          </div>
        ) : isPractice && (
          <div className="px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-sm text-center">
            {t('game.practiceBanner')}
          </div>
        )}
        <div className="flex flex-col items-center gap-1" role="status" aria-live="polite">
          <span className={`font-impact tabular-nums leading-none ${isHeist ? 'text-8xl md:text-9xl text-amber-300 drop-shadow-[0_5px_0_rgba(5,7,11,0.7)]' : 'text-7xl text-violet-200'}`} aria-hidden>
            {readyCountdown ?? 5}
          </span>
          <span className={isHeist ? 'text-sm font-semibold text-white/85 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]' : 'text-sm text-white/60'}>{t('game.autoStartCountdown')}</span>
        </div>
        {/* 이 판의 목표 — 출발을 기다리는 동안 읽는다 */}
        {isHeist && (
          <p className="text-base font-extrabold text-amber-200 text-center [word-break:keep-all] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
            {t(classCtx ? 'game.classGoal' : 'game.escapeGoal', { sec: goalSec })}
          </p>
        )}
        <button className={`btn-ghost text-sm${isHeist ? ' bg-[rgba(11,16,38,0.6)]' : ''}`} onClick={() => nav(exitPath)}>
          {exitLabel}
        </button>
      </div>
    );
  }

  // playing
  const timeLeft = Math.max(0, Math.ceil(gameDuration + bonusTime - elapsed));
  // 단계 안내 — 단계가 열린 뒤 몇 초만 보여 준다(경과 시간에서 바로 계산, 따로 상태를 두지 않는다)
  const currentStage = stages && stageIndex >= 0 ? stages[stageIndex] : null;
  const announcedStage =
    phase === 'playing' && currentStage && elapsed - currentStage.startSec < STAGE_ANNOUNCE_SEC ? currentStage : null;
  const comboMul = combo > 0 ? combo * tierFactor(combo) : 0;
  // 목표 시간을 막 넘긴 순간 — 이제부터는 하트가 다 떨어져도 성공이다
  const isGoalChipOn = isHeist && elapsed >= goalSec && elapsed < goalSec + GOAL_CHIP_SEC;

  // 입력칸 — 두 레이아웃(기존·도둑 런)이 같은 요소를 쓴다. 보안 핸들러(음성·붙여넣기·매크로 차단)는 한 곳에만 둔다
  const inputEl = (
    <input
      ref={inputRef}
      aria-label={t('game.inputLabel')}
      autoFocus
      // 음성받아쓰기/자동완성/자동수정 비활성화
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="off"
      spellCheck={false}
      value={input}
      // 한글 IME 조합 상태 추적 (조합 중 입력은 정상 입력으로 허용)
      onCompositionStart={() => { isComposingRef.current = true; }}
      onCompositionEnd={() => { isComposingRef.current = false; }}
      // 붙여넣기 / 드래그앤드롭 차단 (매크로·음성→붙여넣기 경로 차단)
      onPaste={(e) => { e.preventDefault(); flashInputWarn(); }}
      onDrop={(e) => { e.preventDefault(); flashInputWarn(); }}
      onChange={(e) => {
        const v = e.target.value;
        const native = e.nativeEvent as InputEvent;
        const inputType = (native?.inputType || '').toLowerCase();
        const grew = v.length - input.length;

        // 삭제/이동(길이 감소·동일)은 항상 허용
        if (grew <= 0) { setInput(v); return; }

        // IME 조합 중이거나 조합 입력 이벤트면 정상 입력으로 허용
        const composing = isComposingRef.current || inputType.includes('composition');

        // 비키보드 삽입 차단: 붙여넣기·드롭·음성받아쓰기/자동완성 대체 텍스트
        const blocked = ['insertfrompaste', 'insertfromdrop', 'insertreplacementtext'];
        if (!composing && blocked.includes(inputType)) {
          flashInputWarn();
          return;
        }

        // 한 번에 2글자 이상 삽입 = 비정상(음성/매크로). IME 조합은 예외.
        if (grew > 1 && !composing) {
          flashInputWarn();
          return;
        }

        // 키 입력 흔적이 없는 삽입(프로그램 주입·일부 음성입력) 차단. IME 조합은 예외.
        if (!sawTrustedKeyRef.current && !composing) {
          flashInputWarn();
          return;
        }

        sawTrustedKeyRef.current = false;
        // 스페이스를 엔터처럼 제출로 취급. 단 공백 포함 단어(영화 제목·명언 등) 보호:
        // - 생초보(공백 없는 단어 전제): 스페이스 무조건 제출(넘김)
        // - 그 외: trim 값이 활성 단어와 정확히 매칭될 때만 제출, 아니면 공백 유지(공백 단어 입력 중)
        if (/\s/.test(v)) {
          if (isSuperBeginner) {
            onSubmitInput(v);
            return;
          }
          const t = v.trim().toLowerCase();
          // 같은 접두로 시작하는 공백 단어(예: "영화 제목")가 활성 중이면 제출 보류 → 그 단어 완성 가능
          const exact = !!t && activeRef.current.some((a) => a.word.word.toLowerCase() === t);
          const prefixOfSpaceWord = !!t && activeRef.current.some((a) => a.word.word.toLowerCase().startsWith(`${t} `));
          if (exact && !prefixOfSpaceWord) {
            onSubmitInput(v);
            return;
          }
          // 매칭 실패(또는 공백 단어 접두) → 공백 유지하고 계속 입력
        }
        setInput(v);
      }}
      onKeyDown={(e) => {
        // 신뢰된(사람) 키 입력만 기록 — JS로 주입된 합성 이벤트(isTrusted=false)는 무시 → 매크로 차단
        if (e.isTrusted) sawTrustedKeyRef.current = true;
        if (e.key === 'Enter') {
          e.preventDefault();
          onSubmitInput();
          return;
        }
        // 1~5 키 → 인벤토리 슬롯 사용 (해당 슬롯에 아이템 있을 때만)
        if (/^[1-5]$/.test(e.key)) {
          const idx = parseInt(e.key, 10) - 1;
          if (inventoryRef.current[idx]) {
            e.preventDefault();
            useItemAt(idx);
          }
        }
      }}
      placeholder={inputHint}
      className={
        isHeist
          ? `heist-input${inputWarn ? ' is-warn' : ''}`
          : `w-1/2 px-4 py-3 rounded-xl bg-white/10 border text-center outline-none transition-colors ${
              inputWarn ? 'border-red-500/80 focus:border-red-500/80' : 'border-white/20 focus:border-white/50'
            }`
      }
      style={isHeist ? undefined : { fontSize: '1.35rem' }}
    />
  );

  return (
    // 보이는 시각 뷰포트에 딱 맞게 고정 — 키보드가 올라오면 그만큼 줄어들어 낙하 시작점(상단)·입력칸이 모두 화면 안.
    // visualViewport 미지원/데스크톱은 100dvh 풀스크린(동일 동작).
    <div
      ref={punchRef}
      className={`fixed inset-x-0 overflow-hidden${isHeist ? ' heist-stage' : ''}`}
      style={{ top: vvBox?.top ?? 0, height: vvBox ? vvBox.height : '100dvh' }}
      // 모바일 포커스 캐처: 화면 아무 데나 탭하면 입력칸 재포커스 → 키보드 닫혀도 제스처 내 focus 로 다시 올림(데스크톱은 무해).
      onPointerDown={() => inputRef.current?.focus()}
    >
      {/* HUD — 상단 오버레이. 도둑 런은 올리브영 구도(2줄), 그 외는 기존 한 줄 바 */}
      {isHeist ? (
        <HeistHud
          rootRef={hudRef}
          speedFillRef={speedFillRef}
          title={dailyCtx && catInfo ? `${t('daily.title')} · ${catInfo.name}` : catInfo?.name ?? ''}
          timeLeft={timeLeft}
          bonusTime={bonusTime}
          score={score}
          combo={combo}
          comboMul={comboMul}
          hp={hp}
          maxHp={MAX_HP}
          shields={shields}
          muted={muted}
          onHome={() => goWithConfirm(exitPath)}
          onToggleMute={() => {
            const next = !muted;
            sound.setMuted(next);
            setMuted(next);
          }}
          onSoundMenuDone={() => inputRef.current?.focus()}
          // 수업 게임에서는 학생에게 로그인·이벤트를 권하지 않는다(칩을 넘기지 않으면 표시줄이 그리지 않는다)
          userLabel={classCtx ? undefined : user ? user.nickname : t('game.login')}
          onUser={classCtx ? undefined : () => goWithConfirm(user ? '/profile' : '/login')}
          eventLabel={classCtx ? null : eventTitle}
          onEvent={classCtx ? undefined : () => goWithConfirm('/insider')}
        />
      ) : (
      <div ref={hudRef} className="absolute top-0 inset-x-0 z-20 flex items-center justify-between px-6 py-3 border-b border-white/10 bg-black/40 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <span className="text-xl tracking-wider">
            {'❤'.repeat(hp)}
            <span className="opacity-25">{'❤'.repeat(Math.max(0, MAX_HP - hp))}</span>
          </span>
          {shields > 0 && (
            <span className="text-sm font-bold text-cyan-300 flex items-center gap-1">
              🛡 <span className="tabular-nums">{shields}</span>
            </span>
          )}
          <span className="text-sm text-white/50">
            ⏱ {timeLeft}s
            {bonusTime > 0 && <span className="text-green-400 ml-1">(+{bonusTime})</span>}
          </span>
        </div>
        <div className="font-impact text-4xl text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.5)]">{score.toLocaleString()}</div>
        <div className="flex items-center gap-3">
          <span className={`flex items-center gap-1 font-bold ${combo >= 5 ? 'text-yellow-300' : 'text-white/70'}`}>
            🔥 <span className="font-impact text-2xl leading-none">{combo}</span>
            {comboMul > 0 && <span className="ml-0.5 text-xs">x{comboMul.toFixed(1)}</span>}
          </span>
          <button
            type="button"
            // 클릭해도 입력칸 포커스를 뺏지 않음 (게임 중 포커스 유지)
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const next = !muted;
              sound.setMuted(next);
              setMuted(next);
            }}
            className="text-white/60 hover:text-white text-lg"
            title={muted ? t('game.unmute') : t('game.mute')}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (window.confirm(t('game.quitConfirm'))) {
                nav(exitPath);
              }
            }}
            className="text-white/60 hover:text-red-400 text-lg leading-none"
            title={t('game.quit')}
          >
            ✕
          </button>
        </div>
      </div>
      )}


      {/* PlayField — 화면 전체, 단어가 끝까지 떨어져 화면 밖에서 죽음 */}
      <div className="absolute inset-0">
        {/* 러너 씬 — 판정 무관 그림 레이어(캔버스). 정답/미스/HP 를 읽기만 함. 스킨은 회원 보상 */}
        {isHeist ? (
          <HeistScene
            hp={hp}
            maxHp={MAX_HP}
            correct={correct}
            miss={miss}
            combo={combo}
            bursts={bursts}
            landings={landings}
            ending={ending}
            groundLine={groundSlot.ground}
            speedFillRef={speedFillRef}
            hasSound
            cast={cast}
          />
        ) : (
          <RunnerScene
            hp={hp}
            maxHp={MAX_HP}
            correct={correct}
            miss={miss}
            skin={user ? getStoredSkin() : 'classic'}
            theme={classCtx ? 'classroom' : 'default'}
          />
        )}
        {/* 활성 효과 배너 (상단 중앙) + 목표 시간을 넘긴 순간의 알림 */}
        {!isRoundOver && (effects.length > 0 || isGoalChipOn) && (
          <div
            className={`absolute top-16 left-1/2 -translate-x-1/2 flex gap-2 pointer-events-none ${isHeist ? 'z-20' : 'z-40'}`}
            // 도둑 런 표시줄은 2줄이라 그 아래로 내린다. 배너 뒤의 단어를 못 읽지 않게 단어(z-30)보다 뒤에 둔다
            style={isHeist ? { top: 'calc(var(--u) * 196)' } : undefined}
          >
            {isGoalChipOn && <p className="hp-goal" role="status">{t(classCtx ? 'game.classGoalReached' : 'game.goalReached', { sec: goalSec })}</p>}
            {effects.map((e) => {
              const remain = Math.max(0, (e.endsAt - performance.now()) / 1000);
              const def = ITEM_POOL.find((i) => i.effect === e.effect)!;
              const style =
                e.effect === 'booster'  ? 'bg-yellow-400/20 border-yellow-400/60 text-yellow-200' :
                e.effect === 'freeze'   ? 'bg-cyan-400/20  border-cyan-400/60  text-cyan-200'   :
                e.effect === 'slow_motion' ? 'bg-purple-400/20 border-purple-400/60 text-purple-200' :
                e.effect === 'blur'     ? 'bg-zinc-400/20  border-zinc-400/60  text-zinc-200'   :
                e.effect === 'speedup'  ? 'bg-red-400/20   border-red-400/60   text-red-200'    :
                                          'bg-purple-400/20 border-purple-400/60 text-purple-200';
              return (
                <div
                  key={e.id}
                  className={`px-3 py-1.5 rounded-full border backdrop-blur text-sm font-bold flex items-center gap-1.5 ${style}`}
                >
                  {isHeist ? <HeistItemIcon effect={def.effect} className="w-6 h-6 object-contain" /> : <span className="text-base">{def.icon}</span>}
                  <span>{itemName(t, def.effect)}</span>
                  <span className="text-xs opacity-80 tabular-nums">{remain.toFixed(1)}s</span>
                </div>
              );
            })}
          </div>
        )}

        {/* effectsTick 사용해서 남은시간 표시 갱신 (참조만) */}
        <span className="hidden">{effectsTick}</span>

        {/* 단계 안내 — 단어 목록보다 먼저 그려 단어가 배너 위로 지나간다 */}
        <StageAnnounce stage={announcedStage} stageIndex={stageIndex} stageCount={stages?.length ?? 0} isHeist={isHeist} />

        {isHeist ? (
          <>
            <HeistCombo pop={comboFx} slot={groundSlot} />
            <HeistWords
              words={active}
              gone={gone}
              path={fallPathRef.current}
              isBlurred={effects.some((e) => e.effect === 'blur')}
              isOver={isRoundOver}
            />
          </>
        ) : (
        <AnimatePresence>
          {olderOnTop(active).map((a) => (
            <motion.div
              key={a.id}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5, y: -20 }}
              transition={{ duration: 0.15 }}
              className={`absolute ${WORD_BOX_FIT} select-none pointer-events-none transition-[filter] duration-200`}
              style={{
                ...fieldAnchor(a.x),
                top: `${a.y}%`,
                filter: effects.some((e) => e.effect === 'blur') ? 'blur(6px)' : 'none',
              }}
            >
              {a.item && (
                <motion.div
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: [1, 1.15, 1], opacity: 1 }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                  style={{ x: '-50%' }}
                  className="absolute -top-3 left-1/2 w-7 h-7 rounded-full bg-yellow-400/80 text-black flex items-center justify-center text-sm font-black shadow-[0_0_12px_rgba(250,200,0,0.8)]"
                >
                  ?
                </motion.div>
              )}
              <div
                className={`px-4 py-2 rounded-lg backdrop-blur border ${
                  a.item
                    ? 'bg-yellow-400/10 border-yellow-400/60 shadow-[0_0_20px_rgba(250,200,0,0.3)]'
                    : 'bg-white/10 border-white/20'
                }`}
              >
                <div className={`text-3xl font-bold ${WORD_TEXT_FIT}`}>{a.word.word}</div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        )}

        {/* 점수 popup (글자 터진 자리에서 솟구침 · 뜻 있으면 아래에 잠시 머무름) */}
        {popups.map((p) => {
          const hasMeaning = !!p.meaning;
          return (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 0, scale: 0.6 }}
              animate={{
                opacity: [0, 1, 1, 0],
                y: hasMeaning ? [0, -14, -22, -40] : [0, -16, -36, -56],
                scale: [0.6, 1.2, 1, 1],
              }}
              transition={{
                duration: hasMeaning ? 1.8 : 1.0,
                times: hasMeaning ? [0, 0.1, 0.78, 1] : [0, 0.15, 0.7, 1],
                ease: 'easeOut',
              }}
              className={`absolute ${POPUP_BOX_FIT} pointer-events-none ${hitLayer} flex flex-col items-center`}
              style={{ ...fieldAnchor(p.x), top: `${p.y}%` }}
            >
              <span className="font-impact text-3xl text-yellow-300 drop-shadow-[0_0_8px_rgba(255,200,0,0.7)]">
                +{p.value.toLocaleString()}
              </span>
              {hasMeaning && (
                <span className={`mt-1 px-2 py-0.5 rounded-md bg-black/60 border border-white/15 text-white text-sm font-bold ${WORD_TEXT_FIT}`}>
                  {p.meaning}
                </span>
              )}
            </motion.div>
          );
        })}

        {/* 타격감 — 깬 자리 파편 가루(흩어져 아래로 흘러내림). memo+CSS 라 매 프레임 비용 없음. */}
        <BurstLayer bursts={bursts} layer={hitLayer} />

        {/* 콤보 빠방 이펙트 — 도둑 런은 위의 HeistCombo(발밑 숫자)가 대신한다 */}
        <AnimatePresence>
          {!isHeist && comboFx && (
            <motion.div
              key={comboFx.id}
              initial={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              className="absolute inset-0 flex justify-center items-center pointer-events-none z-30"
            >
              {/* 빛 폭발 (radial flash) */}
              <motion.div
                initial={{ scale: 0, opacity: 0.5 }}
                animate={{ scale: 5, opacity: 0 }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                className="absolute w-40 h-40 rounded-full"
                style={{
                  background:
                    'radial-gradient(closest-side, rgba(255,255,255,0.6), rgba(255,255,255,0) 70%)',
                }}
              />
              {/* 콤보 텍스트 */}
              <motion.div
                initial={{ scale: 0.2, rotate: -10 }}
                animate={{ scale: [0.2, 1.3, 1], rotate: [-10, 5, 0] }}
                transition={{ duration: 0.45, times: [0, 0.5, 1], ease: 'easeOut' }}
                className="flex flex-col items-center"
              >
                <div
                  className={`font-impact text-8xl md:text-9xl drop-shadow-[0_0_24px_rgba(255,255,255,0.6)] ${tierColor(comboFx.combo)}`}
                >
                  x{comboFx.combo}
                </div>
                {tierLabel(comboFx.combo) && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    className={`text-xl md:text-2xl font-bold tracking-wider mt-1 ${tierColor(comboFx.combo)}`}
                  >
                    {tierLabel(comboFx.combo)}
                  </motion.div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 판이 끝난 순간의 제목 */}
      {ending && <HeistEnding ending={ending} survivedSec={survivedSec} goalSec={goalSec} isClass={!!classCtx} />}

      {/* 콤보 글로우 — 콤보 높을수록 화면 가장자리 발광(15+면 금빛). opacity 트랜지션이라 가벼움. */}
      <div
        className="absolute inset-0 pointer-events-none z-10"
        style={{
          background:
            combo >= 15
              ? 'radial-gradient(ellipse at center, transparent 52%, rgba(255,170,40,0.30) 100%)'
              : 'radial-gradient(ellipse at center, transparent 52%, rgba(140,110,255,0.26) 100%)',
          opacity: Math.min(Math.max(combo - 4, 0) / 14, 1),
          transition: 'opacity 220ms ease-out',
        }}
        aria-hidden
      />
      {/* 위기 비네트 — HP 낮으면 빨강 가장자리 심박(reduced-motion 시 정적) */}
      {hp <= 2 && hp > 0 && !isRoundOver && <div className="absolute inset-0 pointer-events-none z-10 crisis-vignette" aria-hidden />}

      {/* 하단 컨트롤 — 화면 하단 오버레이 (단어는 이 뒤로 떨어져 화면 밖에서 미스) */}
      {isHeist ? (
        <HeistControls
          inventory={inventory}
          onUseItem={useItemAt}
          hit={lastHit ? { id: lastHit.id, word: lastHit.word.word, meaning: lastHit.word.meaning?.trim() || undefined } : null}
          idleLabel={catInfo?.name ?? ''}
          pickedItem={lastItem}
          feetGapPx={groundSlot.gapPx}
          warnText={inputWarn ? t('game.inputWarn') : null}
          onEnter={() => onSubmitInput()}
        >
          {inputEl}
        </HeistControls>
      ) : (
      <div className="absolute bottom-0 inset-x-0 z-20">
      {/* Hit toast (키보드 위 뜻 표시) */}
      <div className="relative h-12 px-6">
        <AnimatePresence mode="popLayout">
          {lastHit && (
            <motion.div
              key={lastHit.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-x-6 top-0 flex items-center justify-center gap-3"
            >
              <span className="text-base font-bold text-yellow-300">{lastHit.word.word}</span>
              <span className="text-white/40">·</span>
              <span className="text-base text-white/80">{lastHit.word.meaning || '—'}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 아이템 픽업 배너 (가로로 길게, hit toast 아래) */}
      <div className="relative h-12 px-6 flex items-center justify-center">
        <AnimatePresence>
          {lastItem && (
            <motion.div
              key={lastItem.id}
              initial={{ opacity: 0, y: 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.97 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className={`w-full max-w-3xl px-4 py-2 rounded-xl border backdrop-blur flex items-center gap-3 ${
                !lastItem.item.positive
                  ? 'bg-red-500/25 border-red-400/60 text-red-100'
                  : lastItem.item.slot
                    ? 'bg-blue-500/25 border-blue-400/60 text-blue-100'
                    : 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100'
              }`}
            >
              <span className="text-2xl shrink-0">{lastItem.item.icon}</span>
              <span className="font-bold text-base shrink-0">{itemName(t, lastItem.item.effect)}</span>
              <span className="text-[10px] opacity-80 px-1.5 py-0.5 rounded bg-white/15 shrink-0">
                {lastItem.item.slot ? t('game.slot') : t('game.instant')}
              </span>
              <span className="opacity-40 shrink-0">·</span>
              <span className="text-sm opacity-90 truncate">{itemHint(t, lastItem.item.effect)}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Inventory */}
      <div className="px-6 py-2 flex items-center justify-center gap-2 border-t border-white/10 bg-black/20">
        {Array.from({ length: MAX_INVENTORY }).map((_, i) => {
          const item = inventory[i];
          return (
            <button
              key={i}
              type="button"
              // 클릭으로 아이템 써도 입력칸 포커스 유지 (게임 흐름 안 끊김)
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => useItemAt(i)}
              disabled={!item}
              title={item ? itemHint(t, item.effect) : t('game.emptySlot', { n: i + 1 })}
              className={`relative w-14 h-14 rounded-xl border flex items-center justify-center transition ${
                item
                  ? 'bg-white/10 border-white/30 hover:bg-white/20 hover:scale-105 active:scale-95 cursor-pointer'
                  : 'bg-white/5 border-white/10 opacity-40 cursor-not-allowed'
              }`}
            >
              <span className="text-2xl">{item?.icon ?? ''}</span>
              <span className="absolute bottom-0.5 right-1 text-[10px] text-white/50 font-bold">
                {i + 1}
              </span>
            </button>
          );
        })}
      </div>

      {/* 아이템 힌트 — 입력창 위 가로 한 줄 */}
      <div className="px-4 pt-1.5 pb-1 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] leading-none opacity-75 select-none pointer-events-none">
        <span className="font-bold text-white/45">{t('game.slotLegend')}</span>
        {ITEM_POOL.filter((i) => i.slot).map((i) => (
          <span key={i.effect} className="inline-flex items-center gap-0.5 text-white/80">
            <span>{i.icon}</span>{itemName(t, i.effect)}
          </span>
        ))}
        <span className="text-white/25">|</span>
        <span className="font-bold text-white/45">{t('game.instantLegend')}</span>
        {ITEM_POOL.filter((i) => !i.slot).map((i) => (
          <span
            key={i.effect}
            className={`inline-flex items-center gap-0.5 ${i.positive ? 'text-emerald-300/80' : 'text-red-300/80'}`}
          >
            <span>{i.icon}</span>{itemName(t, i.effect)}
          </span>
        ))}
      </div>

      {/* Input + 좌우 네비 버튼 (로그인 · 홈) */}
      <div className="relative px-6 py-4 mb-[10px] border-t border-white/10 bg-black/30 flex items-center justify-center gap-3">
        {/* 교실 모드 — 학생에게 로그인·이벤트를 권하지 않는다. 별명 칩만 보여 준다. */}
        {classCtx && (
          <span className="topbtn shrink-0 max-w-[22vw] truncate cursor-default !hidden sm:!inline-flex" title={classCtx.title}>
            ✏️ {classCtx.nickname}
          </span>
        )}
        {!classCtx && eventTitle && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => goWithConfirm('/insider')}
            className="topbtn topbtn-event shrink-0 max-w-[20vw] truncate"
            title={t('game.referralEventRanking')}
          >
            🤝 {eventTitle}
          </button>
        )}
        {!classCtx && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => goWithConfirm(user ? '/profile' : '/login')}
            className="topbtn shrink-0 max-w-[22vw] truncate"
            title={user ? t('game.myInfo') : t('game.login')}
          >
            {user ? `👤 ${user.nickname}` : t('game.login')}
          </button>
        )}
        {inputEl}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => goWithConfirm(classCtx ? exitPath : '/')}
          className="topbtn shrink-0"
          title={classCtx ? t('classroom.backToClass') : t('game.toHome')}
        >
          {classCtx ? (
            <>
              <span aria-hidden>🏫</span>
              <span className="hidden sm:inline">{t('classroom.backToClass')}</span>
            </>
          ) : (
            `🏠 ${t('game.home')}`
          )}
        </button>
        {inputWarn && (
          <span className="absolute left-1/2 -translate-x-1/2 top-0 text-xs text-red-400 font-bold pointer-events-none">
            {t('game.inputWarn')}
          </span>
        )}
      </div>
      </div>
      )}
    </div>
  );
}

