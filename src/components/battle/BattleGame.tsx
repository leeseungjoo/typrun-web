import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '../../api/client';
import { clearScore } from '../../lib/score';
import { canonicalPool, computeSpawn } from '../../lib/battleSpawn';
import { ITEM_POOL, type ItemEffect } from '../../lib/items';
import { itemHint, itemName } from '../../lib/itemText';
import { POPUP_BOX_FIT, WORD_BOX_FIT, WORD_TEXT_FIT, fieldAnchor, olderOnTop } from '../../lib/fieldAnchor';
import { useBattleEngine, INITIAL_HP } from '../../hooks/useBattleEngine';
import { useVisualViewportBox } from '../../hooks/useKeyboardInset';
import { useInputHint } from '../../hooks/useInputHint';
import type { BattleSocket } from '../../lib/battleSocket';
import type { PlayerInfo } from '../../lib/battleProtocol';
import type { Word } from '../../api/types';

const MATCH_DURATION_SEC = 120;
const MAX_HP = 10;
const WIN_THRESHOLD = 200; // 1등 점수가 이 미만이면 무효판(드로우) — ws managers.ts 와 동일(수정요청4: 200)
const OPP_TYPING_TTL_MS = 1500; // 상대 타이핑 표시 자동 만료
const STATE_SYNC_MS = 600; // 내 점수/콤보/생명 미러 동기화 주기
// 단어 위에 얹히는 칩이라 뒤가 비치지 않게 바탕을 진하게 둔다
const EFFECT_CHIP = 'text-xs px-2 py-0.5 rounded-full border border-white/20 bg-[#0F1226]/90';
// 일반 게임 표시줄(HeistHud)의 하트와 같은 모양
const HEART_PATH =
  'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

interface OppState {
  nickname: string;
  score: number;
  combo: number;
  hp: number;
  typingWord: string | null; // 상대가 지금 치는 중인 단어(부분)
}

interface BattleGameProps {
  socket: BattleSocket;
  matchId: string;
  matchSeed: number;
  categorySeq: number;
  players: PlayerInfo[];
  you: number;
  running: boolean;
  onExit: () => void;
  // 친구 초대 대결(게스트 전환): 비회원이면 결과화면을 가입 유도 CTA 로 전환.
  isGuest?: boolean;
  inviterRef?: number; // 초대한 호스트 seq — 가입 시 추천인으로 귀속(?ref)
  onRematch?: () => void; // 호스트 '한 번 더' — 제공되면 기본 랜덤큐 이동 대신 재초대 흐름
}

interface Result {
  mine: number;
  top: number;
  outcome: 'win' | 'loss' | 'draw';
  official: boolean;
  voided: boolean; // 500점 미만 무효판
}

// 배틀 대결 화면(v2, 양분 독립필드) — 좌:내 필드(상호작용) / 우:상대 패널(점수·생명·실시간 타이핑).
// 아이템: 내가 깬 단어의 negative 아이템은 상대에게, positive 는 나에게. 상대 공격은 내 필드에 적용.
export default function BattleGame({
  socket,
  matchId,
  matchSeed,
  categorySeq,
  players,
  you,
  running,
  onExit,
  isGuest = false,
  inviterRef,
  onRematch,
}: BattleGameProps) {
  const nav = useNavigate();
  const { t } = useTranslation();
  const vvBox = useVisualViewportBox(); // 폰 자판이 올라오면 배틀 화면 전체를 '보이는 영역'에 맞춘다(일반 게임과 같은 방식)
  const inputHint = useInputHint('battle');

  // 게스트 가입 전환 — 추천인(호스트 seq)을 localStorage 에 심고 로그인/가입으로(가입 시 ?ref 귀속).
  const goSignup = useCallback(() => {
    if (inviterRef && inviterRef > 0) {
      try { localStorage.setItem('typrun_invite_ref', String(inviterRef)); } catch { /* ignore */ }
    }
    nav('/login');
  }, [inviterRef, nav]);
  const [pool, setPool] = useState<Word[] | null>(null);
  const oppNickname = players.find((p) => p.userSeq !== you)?.nickname ?? t('battle.opponent');
  const myNickname = players.find((p) => p.userSeq === you)?.nickname ?? t('battle.you');
  const [opp, setOpp] = useState<OppState>({ nickname: oppNickname, score: 0, combo: 0, hp: INITIAL_HP, typingWord: null });
  const [result, setResult] = useState<Result | null>(null);
  const [awaiting, setAwaiting] = useState(false);
  const [canExit, setCanExit] = useState(false); // 결과화면 진입 직후 1.5s 는 무심결 Enter 로 못 나가게(수정요청4)
  // 단어 깬 자리 인플레이스 +점수 팝업(누가 깼는지 표시) + 입력칸 성공 이펙트(양쪽)
  const [popups, setPopups] = useState<
    { id: number; x: number; y: number; value: number; meaning?: string; by: string; mine: boolean }[]
  >([]);
  const [inputFxKey, setInputFxKey] = useState(0); // 내 입력칸 성공 펄스
  const [oppInputFxKey, setOppInputFxKey] = useState(0); // 상대 입력칸 성공 펄스
  const [myStats, setMyStats] = useState<{ maxCombo: number; correct: number; miss: number } | null>(null);
  const popupIdRef = useRef(0);
  const recordedRef = useRef(false); // 전적 영속 1회 보장

  const poolRef = useRef<Word[] | null>(pool);
  useEffect(() => {
    poolRef.current = pool;
  }, [pool]);
  const resultRef = useRef<Result | null>(result);
  useEffect(() => {
    resultRef.current = result;
  }, [result]);
  const oppRef = useRef(opp);
  useEffect(() => {
    oppRef.current = opp;
  }, [opp]);
  const oppTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
      if (oppTypingTimerRef.current) clearTimeout(oppTypingTimerRef.current);
    },
    [],
  );

  // 단어 풀 로드(카운트다운 동안 준비됨). canonicalPool 로 클라 간 인덱스 일치.
  useEffect(() => {
    let alive = true;
    api
      .words(categorySeq)
      .then((r) => {
        if (alive) setPool(canonicalPool(r.words));
      })
      .catch(() => {
        if (alive) setPool([]);
      });
    return () => {
      alive = false;
    };
  }, [categorySeq]);

  const eng = useBattleEngine({
    pool: pool ?? [],
    matchSeed,
    attackIdBase: -1 - you * 1_000_000, // 플레이어별 유니크 burst id 범위 → 양쪽 화면 id 충돌 방지
    durationSec: MATCH_DURATION_SEC,
    // 결과/집계 화면 진입 시 엔진 정지 — 단어 낙하·미스 사운드가 백그라운드에서 계속되지 않게.
    running: running && !!pool && pool.length > 0 && !awaiting && !result,
    onClear: (e) => {
      socket.send({ t: 'word:clear', matchId, spawnIndex: e.spawnIndex, typed: e.word, comboAfter: e.combo, elapsedMs: e.elapsedMs });
    },
    onClearedFx: (x, y, gain, meaning) => {
      // 내가 깬 자리 +점수 팝업(누가=나) + 내 입력칸 성공 펄스.
      const id = popupIdRef.current++;
      setPopups((p) => [...p, { id, x, y, value: gain, meaning, by: myNickname, mine: true }]);
      window.setTimeout(() => setPopups((p) => p.filter((q) => q.id !== id)), meaning ? 1500 : 1000);
      setInputFxKey((k) => k + 1);
    },
    onSyncEffect: (effect) => {
      // 공유필드: 거북이/멈춤/가속을 상대 필드에도 적용시키기 위해 중계.
      socket.send({ t: 'effect:sync', matchId, effect });
    },
    onMutate: (op, payload) => {
      // 공유필드: 폭탄/저격(단어 제거)·단어폭주(추가)를 상대 필드에도 동일 적용하도록 중계.
      socket.send({ t: 'field:mutate', matchId, op, ids: payload.ids, adds: payload.adds });
    },
    onAttack: (effect) => {
      socket.send({ t: 'item:used', matchId, effect });
    },
    onTyping: (spawnIndex, len) => {
      if (spawnIndex < 0) return; // 입력 비움은 상대측에서 자동 만료
      socket.send({ t: 'word:typing', matchId, spawnIndex, len });
    },
    onFinish: (stats) => {
      socket.send({ t: 'match:finish', matchId, clientScore: stats.score, maxCombo: stats.maxCombo, correct: stats.correct, miss: stats.miss });
      setMyStats({ maxCombo: stats.maxCombo, correct: stats.correct, miss: stats.miss }); // 결과화면 정확도/콤보용
      setAwaiting(true);
      fallbackTimerRef.current = setTimeout(() => {
        if (resultRef.current) return;
        const top = oppRef.current.score;
        const decisive = Math.max(stats.score, top) >= WIN_THRESHOLD;
        const outcome: Result['outcome'] = !decisive ? 'draw' : stats.score > top ? 'win' : stats.score < top ? 'loss' : 'draw';
        setResult({ mine: stats.score, top, outcome, official: false, voided: !decisive });
      }, 8000);
    },
  });

  const { applyIncomingEffect, finishNow, removeWord, applySyncEffect, removeByIds, addWordsRemote } = eng;

  // 내 점수/콤보/생명을 상대 미러로 주기 동기화.
  const engStateRef = useRef({ score: 0, combo: 0, hp: INITIAL_HP });
  engStateRef.current = { score: eng.score, combo: eng.combo, hp: eng.hp };
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const s = engStateRef.current;
      socket.send({ t: 'state:update', matchId, score: s.score, combo: s.combo, hp: s.hp });
    }, STATE_SYNC_MS);
    return () => clearInterval(id);
  }, [running, socket, matchId]);

  const bumpOppTyping = useCallback((word: string | null) => {
    setOpp((o) => ({ ...o, typingWord: word }));
    if (oppTypingTimerRef.current) clearTimeout(oppTypingTimerRef.current);
    if (word) oppTypingTimerRef.current = setTimeout(() => setOpp((o) => ({ ...o, typingWord: null })), OPP_TYPING_TTL_MS);
  }, []);

  // 상대 이벤트 + 서버 결과 수신.
  useEffect(() => {
    const off = socket.onMessage((msg) => {
      if (msg.t === 'opponent:state') {
        setOpp((o) => ({ ...o, score: msg.score, combo: msg.combo, hp: msg.hp }));
      } else if (msg.t === 'opponent:clear') {
        // 공유필드(수정요청5): 상대가 깬 단어를 내 필드에서도 제거(그 자리 터짐) + 누가 깼는지 팝업 + 상대 입력칸 펄스.
        bumpOppTyping(null);
        const pl = poolRef.current;
        if (pl && pl.length > 0) {
          const s = computeSpawn(pl, matchSeed, msg.spawnIndex);
          const gain = clearScore(s.word.word.length, Math.max(1, Math.min(500, msg.combo)));
          const pos = removeWord(msg.spawnIndex);
          const id = popupIdRef.current++;
          setPopups((p) => [
            ...p,
            { id, x: pos?.x ?? s.x, y: pos?.y ?? 12, value: gain, meaning: s.word.meaning?.trim() || undefined, by: oppRef.current.nickname, mine: false },
          ]);
          window.setTimeout(() => setPopups((p) => p.filter((q) => q.id !== id)), 1200);
          setOppInputFxKey((k) => k + 1);
        }
      } else if (msg.t === 'opponent:effect') {
        // 공유필드: 상대가 발동한 거북이/멈춤/가속을 내 필드에도 적용.
        applySyncEffect(msg.effect as ItemEffect);
      } else if (msg.t === 'opponent:mutate') {
        // 공유필드: 상대의 폭탄/저격(제거)·단어폭주(추가)를 내 필드에도 동일 적용.
        if (msg.op === 'burst') addWordsRemote(msg.adds ?? []);
        else removeByIds(msg.ids ?? []);
      } else if (msg.t === 'opponent:typing') {
        const pl = poolRef.current;
        if (pl && pl.length > 0 && msg.spawnIndex >= 0) {
          const w = computeSpawn(pl, matchSeed, msg.spawnIndex).word.word;
          bumpOppTyping(w.slice(0, Math.min(msg.len, w.length)));
        }
      } else if (msg.t === 'item:used') {
        // 상대가 나에게 발사한 공격형 아이템 → 내 필드에 적용.
        applyIncomingEffect(msg.effect as ItemEffect);
      } else if (msg.t === 'opponent:finished') {
        // 상대가 먼저 끝남 → 내 게임도 즉시 종료(바로 끝나게).
        finishNow();
      } else if (msg.t === 'match:over') {
        if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
        const mine = msg.results.find((r) => r.userSeq === you);
        const others = msg.results.filter((r) => r.userSeq !== you).map((r) => r.finalScore);
        const top = others.length ? Math.max(...others) : 0;
        if (mine) {
          const voided = Math.max(mine.finalScore, top) < WIN_THRESHOLD;
          setResult({ mine: mine.finalScore, top, outcome: mine.result, official: true, voided });
          // 전적 영속(자기 결과 자기보고, fire-and-forget). 게스트(비회원)는 세션이 없어 기록 생략.
          if (!recordedRef.current && !isGuest) {
            recordedRef.current = true;
            api
              .recordBattle({
                matchId,
                matchSeed,
                categorySeq,
                result: mine.result,
                finalScore: mine.finalScore,
                rankInMatch: mine.rankInMatch,
              })
              .catch(() => {});
          }
        }
      }
    });
    return off;
  }, [socket, you, matchSeed, matchId, categorySeq, isGuest, applyIncomingEffect, bumpOppTyping, finishNow, removeWord, applySyncEffect, removeByIds, addWordsRemote]);

  // 게임 중 아무 키나 누르면 입력칸 포커스 유지.
  useEffect(() => {
    if (!running) return;
    const refocus = (e: KeyboardEvent) => {
      const el = eng.inputRef.current;
      if (!el || document.activeElement === el) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      el.focus();
    };
    window.addEventListener('keydown', refocus);
    return () => window.removeEventListener('keydown', refocus);
  }, [running, eng.inputRef]);

  // 결과화면: 자동 포커스 제거 + 진입 직후 1.5s 는 나가기 버튼 비활성(무심결 Enter 로 결과 못 보고 넘어가는 것 방지).
  useEffect(() => {
    if (!result) return;
    setCanExit(false);
    const t = setTimeout(() => setCanExit(true), 1500);
    return () => clearTimeout(t);
  }, [result]);

  if (!pool) {
    return (
      <div className="card text-center py-10" role="status" aria-live="polite">
        <p className="font-bold mb-1">{t('battle.preparingWords')}</p>
        <p className="text-sm text-white/55">{t('battle.startingSoon')}</p>
      </div>
    );
  }

  if (result) {
    // 랭킹 게임종료화면과 동일 톤(수정요청5): 승리=>WINNER, 큰 점수, 정확도/콤보, 통일 하단 버튼.
    const title = result.outcome === 'win' ? 'WINNER' : result.outcome === 'loss' ? 'LOSE' : 'DRAW';
    const color =
      result.outcome === 'win' ? 'text-emerald-300' : result.outcome === 'loss' ? 'text-red-300' : 'text-white';
    const total = (myStats?.correct ?? 0) + (myStats?.miss ?? 0);
    const accuracyPct = total > 0 ? Math.round(((myStats?.correct ?? 0) / total) * 100) : 0;
    return (
      <div
        className="fixed inset-0 z-40 bg-[#0F1226] overflow-y-auto flex flex-col items-center justify-center px-6 py-12"
        role="status"
        aria-live="assertive"
        aria-atomic="true"
      >
        <p className="sr-only">
          {title}. {t('battle.srMyScore', { score: result.mine.toLocaleString() })} {t('battle.srOppScore', { score: result.top.toLocaleString() })}
        </p>
        <motion.p
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-sm tracking-[0.3em] text-white/40 mb-2"
          aria-hidden
        >
          ⚔️ BATTLE RESULT
        </motion.p>
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 16 }}
          className={`font-impact text-6xl md:text-8xl ${color} drop-shadow-[0_3px_0_rgba(0,0,0,0.45)]`}
          aria-hidden
        >
          {title}
        </motion.div>

        <div
          className="font-impact text-7xl md:text-8xl text-white drop-shadow-[0_3px_0_rgba(0,0,0,0.45)] mt-3"
          aria-hidden
        >
          {result.mine.toLocaleString()}
        </div>
        <div className="text-white/40 text-sm mt-1 mb-5" aria-hidden>
          MY SCORE
        </div>

        {result.voided && (
          <p aria-hidden className="text-[12px] text-amber-300/90 mb-3">
            ⚠ {t('battle.voidedNotice', { n: WIN_THRESHOLD })}
          </p>
        )}

        {/* 스탯 (랭킹 게임종료화면과 동일 구성) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 w-full max-w-2xl mb-3" aria-hidden>
          <BStat label={t('battle.playerScore', { name: opp.nickname })} value={result.top.toLocaleString()} />
          <BStat label={t('battle.accuracy')} value={`${accuracyPct}%`} />
          <BStat label={t('battle.maxCombo')} value={myStats?.maxCombo ?? 0} />
          <BStat label={t('battle.correctMiss')} value={`${myStats?.correct ?? 0} / ${myStats?.miss ?? 0}`} />
        </div>

        <p aria-hidden className="text-[11px] text-white/45 mb-7">
          {result.official ? t('battle.officialResult') : t('battle.tempResult')}
        </p>

        {isGuest ? (
          /* 게스트 전환 CTA — 배틀 끝 = 가입 전환의 순간. 점수를 미끼로 가입 유도. */
          <div className="flex flex-col items-center gap-3 w-full max-w-sm">
            <p className="text-[13px] text-amber-200/90 text-center" aria-hidden>
              ✨ {t('battle.guestNudge', { score: result.mine.toLocaleString() })}
            </p>
            <button
              className="btn-primary w-full text-base py-3 disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={!canExit}
              onClick={goSignup}
            >
              🎮 {t('battle.guestSignupCta')}
            </button>
            <button className="btn-ghost w-full disabled:opacity-50" disabled={!canExit} onClick={() => nav('/')}>
              🏠 {t('battle.guestExplore')}
            </button>
          </div>
        ) : (
          /* 통일 하단 버튼 — 다시도전 / 랭킹보기 / 리그선택 / 홈 */
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={!canExit}
              onClick={onRematch ?? (() => nav(`/battle/${categorySeq}/2p`, { replace: true }))}
            >
              🔁 {onRematch ? t('battle.inviteAgain') : t('battle.tryAgain')}
            </button>
            <button className="btn-ghost disabled:opacity-50" disabled={!canExit} onClick={() => nav(`/rankings/${categorySeq}`)}>
              🏆 {t('battle.viewRankings')}
            </button>
            <button className="btn-ghost disabled:opacity-50" disabled={!canExit} onClick={() => nav('/league')}>
              {t('battle.selectLeague')}
            </button>
            <button className="btn-ghost disabled:opacity-50" disabled={!canExit} onClick={() => nav('/')}>
              {t('battle.home')}
            </button>
          </div>
        )}
        {!canExit && <p className="text-[11px] text-white/35 mt-3">{t('battle.checkingResult')}</p>}
      </div>
    );
  }

  if (awaiting) {
    return (
      <div className="card text-center py-10" role="status" aria-live="polite">
        <div className="flex justify-center mb-4" aria-hidden>
          <span className="inline-block h-9 w-9 rounded-full border-4 border-white/15 border-t-violet-400 animate-spin" />
        </div>
        <p className="font-bold mb-1">{t('battle.tallyingResult')}</p>
        <p className="text-sm text-white/55">{t('battle.waitingOpponentFinish')}</p>
      </div>
    );
  }

  const blurOn = eng.effects.some((e) => e.effect === 'blur');

  return (
    // 위 표시줄 · 단어 자리 · 아래 표시줄을 세로로 쌓는다 — 표시줄이 몇 줄이 되든 단어를 덮지 않는다.
    // 단어 위치는 단어 자리의 %라 자리 높이가 기기마다 달라도 떨어지는 시간은 같다(대결 공평).
    // 표시줄의 글은 모두 한 줄로 묶어 둔다 — 판 도중에 줄이 늘면 단어 자리가 출렁인다.
    // justify-end: 휴대폰을 눕히고 자판까지 띄우면 두 표시줄이 다 못 들어간다 — 그때 위쪽이 잘리고 입력칸은 남는다.
    // 큰 그림자는 자판이 올라오고 내려갈 때 뒤의 메뉴 배경이 비치지 않게 바탕색을 화면 끝까지 잇는 것.
    <div
      className="fixed inset-x-0 z-40 bg-[#0F1226] shadow-[0_0_0_100vmax_#0F1226] overflow-hidden flex flex-col justify-end"
      style={{ top: vvBox?.top ?? 0, height: vvBox ? vvBox.height : '100dvh' }}
      role="group"
      aria-label={t('battle.gameInProgress')}
    >
      {/* 상단 HUD — 좌: 나 / 중앙: 시간 / 우: 상대(컴팩트) + 나가기. 폰에서는 하트 아래에 점수를 놓는다 */}
      <div className="relative z-30 shrink-0 flex items-center justify-between gap-2 px-3 py-2 max-md:py-1 border-b border-white/10 bg-black/45 backdrop-blur-sm">
        {/* 나 */}
        <div className="shrink-0 flex items-center gap-2 max-md:flex-col max-md:items-start max-md:gap-1">
          <Hearts hp={eng.hp} max={MAX_HP} label={t('battle.myLives', { hp: eng.hp, max: MAX_HP })} />
          <div className="flex items-center gap-2 max-md:gap-1 whitespace-nowrap">
            <span className="font-impact text-2xl leading-none max-md:text-xl/none" aria-label={t('battle.myScore', { score: eng.score })}>
              {eng.score.toLocaleString()}
            </span>
            <span className="text-xs text-orange-300/90">🔥{eng.combo}</span>
          </div>
        </div>

        {/* 중앙 시간 */}
        <div className="flex-1 min-w-0 text-center leading-tight">
          <span className="block text-sm text-white/80 whitespace-nowrap" aria-label={t('battle.timeLeft', { sec: eng.timeLeft })}>
            <span aria-hidden>⏱</span> {eng.timeLeft}s
          </span>
          <span className="block text-[10px] text-amber-300/90 whitespace-nowrap">
            {t('battle.thresholdRule', { n: WIN_THRESHOLD })}
            <span className="max-md:hidden"> · </span>
            <span className="max-md:block">{t('battle.thresholdVoid')}</span>
          </span>
        </div>

        {/* 상대(컴팩트) + 나가기 */}
        <div className="shrink-0 flex items-center gap-2 max-md:gap-1.5 justify-end">
          <div className="text-right leading-none">
            <span className="block text-[11px] text-white/55 truncate max-w-[26vw] max-md:max-w-[90px] ml-auto">{opp.nickname}</span>
            <div className="flex items-center justify-end gap-1.5 mt-0.5 max-md:flex-col max-md:items-end max-md:gap-1 max-md:mt-1">
              <Hearts hp={opp.hp} max={MAX_HP} label={t('battle.oppLives', { hp: opp.hp, max: MAX_HP })} />
              <div className="flex items-center gap-1.5 max-md:gap-1 whitespace-nowrap">
                <span className="font-impact text-xl leading-none max-md:text-lg/none tabular-nums">{opp.score.toLocaleString()}</span>
                <span className="text-[11px] text-orange-300/90">🔥{opp.combo}</span>
              </div>
            </div>
          </div>
          <button
            onClick={onExit}
            className="text-white/60 hover:text-red-400 text-lg leading-none rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 shrink-0"
            aria-label={t('battle.leaveBattle')}
          >
            <span aria-hidden>✕</span>
          </button>
        </div>
      </div>

      {/* 본문 — 전체 폭 내 필드: 단어가 화면 전체에서 내려온다(한쪽 몰림 해소). 두 표시줄 사이의 남는 자리를 모두 쓴다. */}
      <div className="relative flex-1 min-h-0 overflow-hidden">
        <AnimatePresence>
          {olderOnTop(eng.active).map((a) => (
            <motion.div
              key={a.id}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5, y: -20 }}
              transition={{ duration: 0.15 }}
              className={`absolute ${WORD_BOX_FIT} select-none pointer-events-none transition-[filter] duration-200`}
              style={{ ...fieldAnchor(a.x), top: `${a.y}%`, filter: blurOn ? 'blur(6px)' : 'none' }}
            >
              {a.item && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-yellow-400/80 text-black flex items-center justify-center text-xs font-black shadow-[0_0_10px_rgba(250,200,0,0.8)]">
                  ?
                </span>
              )}
              <div
                className={`px-3 py-1.5 rounded-lg backdrop-blur border ${
                  a.item ? 'bg-yellow-400/10 border-yellow-400/60' : a.id < 0 ? 'bg-red-500/15 border-red-400/50' : 'bg-white/10 border-white/20'
                }`}
              >
                <div className={`text-2xl md:text-3xl font-bold ${WORD_TEXT_FIT}`}>{a.word.word}</div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* 단어 터진 자리 +점수 팝업 — 누가 깼는지(나/상대) 표시(수정요청5). 내=노랑, 상대=하늘 */}
        {popups.map((p) => (
          <motion.div
            key={p.id}
            initial={{ opacity: 0, y: 0, scale: 0.6 }}
            animate={{
              opacity: [0, 1, 1, 0],
              y: p.meaning ? [0, -14, -22, -40] : [0, -16, -36, -56],
              scale: [0.6, 1.2, 1, 1],
            }}
            transition={{
              duration: p.meaning ? 1.5 : 1,
              times: p.meaning ? [0, 0.1, 0.78, 1] : [0, 0.15, 0.7, 1],
              ease: 'easeOut',
            }}
            className={`absolute ${POPUP_BOX_FIT} pointer-events-none z-20 flex flex-col items-center`}
            style={{ ...fieldAnchor(p.x), top: `${p.y}%` }}
          >
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full mb-0.5 ${
                p.mine ? 'bg-yellow-400/20 text-yellow-200' : 'bg-sky-400/20 text-sky-200'
              }`}
            >
              {p.mine ? t('battle.you') : p.by}
            </span>
            <span
              className={`font-impact text-3xl drop-shadow-[0_0_8px_rgba(255,200,0,0.7)] ${
                p.mine ? 'text-yellow-300' : 'text-sky-300'
              }`}
            >
              +{p.value.toLocaleString()}
            </span>
            {p.meaning && (
              <span className={`mt-1 px-2 py-0.5 rounded-md bg-black/60 border border-white/15 text-white text-sm font-bold ${WORD_TEXT_FIT}`}>
                {p.meaning}
              </span>
            )}
          </motion.div>
        ))}
      </div>

      {/* 하단 — 아이템덱 + 효과 + 양분 입력 */}
      <div className="relative z-30 shrink-0 border-t border-white/10 bg-black/40 backdrop-blur-sm">
        {/* 활성 효과 + 방어막 — 판 도중에 생겼다 사라지는 줄이라 단어 자리를 밀지 않게 표시줄 위에 얹는다 */}
        {(eng.effects.length > 0 || eng.shields > 0) && (
          <div className="absolute bottom-full inset-x-0 px-3 pb-1.5 flex items-center justify-center gap-2 flex-wrap pointer-events-none">
            {eng.shields > 0 && <span className={`${EFFECT_CHIP} font-bold text-cyan-300`}>🛡 {eng.shields}</span>}
            {eng.effects.map((e) => {
              const def = ITEM_POOL.find((i) => i.effect === e.effect);
              const remain = Math.max(0, (e.endsAt - performance.now()) / 1000);
              return (
                <span key={e.id} className={EFFECT_CHIP}>
                  {def?.icon} {itemName(t, e.effect)} <span className="opacity-70 tabular-nums">{remain.toFixed(1)}s</span>
                </span>
              );
            })}
            <span className="hidden">{eng.effectsTick}</span>
          </div>
        )}

        {/* 아이템 가이드 — 슬롯/즉시 아이템 한 줄 안내(수정요청4). 폰에서는 세 줄로 꺾여 단어 자리를 먹어 접는다(일반 게임과 같게) */}
        <div className="max-md:hidden px-3 pt-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[10px] leading-none opacity-80 select-none pointer-events-none">
          <span className="font-bold text-white/45">📦{t('battle.slotLabel')}</span>
          {ITEM_POOL.filter((i) => i.slot).map((i) => (
            <span key={i.effect} className="inline-flex items-center gap-0.5 text-white/80">
              <span>{i.icon}</span>{itemName(t, i.effect)}
            </span>
          ))}
          <span className="text-white/25">|</span>
          <span className="font-bold text-white/45">⚡{t('battle.instantLabel')}</span>
          {ITEM_POOL.filter((i) => !i.slot).map((i) => (
            <span key={i.effect} className={`inline-flex items-center gap-0.5 ${i.positive ? 'text-emerald-300/80' : 'text-red-300/80'}`}>
              <span>{i.icon}</span>{itemName(t, i.effect)}
            </span>
          ))}
        </div>

        {/* 아이템덱(인벤토리 슬롯, 1~5) */}
        <div className="px-3 py-1.5 flex items-center justify-center gap-1.5">
          {eng.inventory.map((item, i) => (
            <button
              key={i}
              type="button"
              onMouseDown={(ev) => ev.preventDefault()}
              onClick={() => eng.useItemAt(i)}
              disabled={!item}
              title={item ? itemHint(t, item.effect) : t('battle.emptySlot', { n: i + 1 })}
              className={`relative w-11 h-11 rounded-xl border flex items-center justify-center transition ${
                item ? 'bg-white/10 border-white/30 hover:bg-white/20 active:scale-95' : 'bg-white/5 border-white/10 opacity-40 cursor-not-allowed'
              }`}
            >
              <span className="text-xl">{item?.icon ?? ''}</span>
              <span className="absolute bottom-0 right-0.5 text-[9px] text-white/50 font-bold">{i + 1}</span>
            </button>
          ))}
        </div>

        {/* 하트 + 유저명 — 입력창 바로 위(좌 나 / 우 상대), 수정요청4 */}
        <div className="px-3 pt-1 flex items-stretch gap-2 text-xs">
          <div className="w-1/2 flex items-center justify-center gap-2 min-w-0">
            <Hearts hp={eng.hp} max={MAX_HP} />
            <span className="text-white/75 font-semibold truncate">{myNickname}</span>
          </div>
          <div className="w-1/2 flex items-center justify-center gap-2 min-w-0">
            <Hearts hp={opp.hp} max={MAX_HP} />
            <span className="text-white/55 truncate">{opp.nickname}</span>
          </div>
        </div>

        {/* 양분 입력: 좌 내 입력 / 우 상대 타이핑 */}
        <div className="relative px-3 pb-3 flex items-stretch gap-2">
          <div className="w-1/2 relative">
            {/* 입력 성공 시 입력칸 둘레 짧은 링 펄스(수정요청4) */}
            <AnimatePresence>
              {inputFxKey > 0 && (
                <motion.span
                  key={inputFxKey}
                  initial={{ opacity: 0.7, scale: 0.85 }}
                  animate={{ opacity: 0, scale: 1.25 }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  className="absolute inset-0 rounded-xl ring-2 ring-emerald-300/70 pointer-events-none"
                  aria-hidden
                />
              )}
            </AnimatePresence>
            <input
              ref={eng.inputRef}
              autoFocus
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              value={eng.bind.value}
              onChange={eng.bind.onChange}
              onKeyDown={eng.bind.onKeyDown}
              onCompositionStart={eng.bind.onCompositionStart}
              onCompositionEnd={eng.bind.onCompositionEnd}
              onPaste={eng.bind.onPaste}
              onDrop={eng.bind.onDrop}
              placeholder={inputHint}
              aria-label={t('battle.wordInput')}
              className={`w-full px-3 py-2.5 rounded-xl bg-white/10 border text-center outline-none transition-colors ${
                eng.inputWarn ? 'border-red-500/80' : 'border-white/20 focus:border-white/50'
              }`}
              style={{ fontSize: '1.2rem' }}
            />
            {eng.inputWarn && (
              <span className="absolute left-1/2 -translate-x-1/2 -top-5 text-[11px] text-red-400 font-bold pointer-events-none" role="status" aria-live="assertive">
                ⌨ {t('battle.keyboardOnly')}
              </span>
            )}
          </div>
          <div
            className="relative w-1/2 px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-center flex items-center justify-center min-h-[2.75rem]"
            aria-hidden
          >
            {/* 상대가 단어 성공 시 상대 입력칸 둘레 깜빡(수정요청5) */}
            <AnimatePresence>
              {oppInputFxKey > 0 && (
                <motion.span
                  key={oppInputFxKey}
                  initial={{ opacity: 0.7, scale: 0.85 }}
                  animate={{ opacity: 0, scale: 1.25 }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  className="absolute inset-0 rounded-xl ring-2 ring-sky-300/70 pointer-events-none"
                  aria-hidden
                />
              )}
            </AnimatePresence>
            <span className={`min-w-0 truncate text-lg ${opp.typingWord ? 'font-bold' : 'text-white/30 text-sm'}`}>
              {opp.typingWord ? `${opp.typingWord}…` : t('battle.opponentInput', { name: opp.nickname })}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function BStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card text-center py-4">
      <div className="text-2xl font-bold tabular-nums">{value}</div>
      <div className="text-xs text-white/50 mt-1">{label}</div>
    </div>
  );
}

// 생명 한 줄. 글자 하트(❤)는 기기마다 폭이 달라 폰에서 여러 줄로 꺾였다 → 한 장의 그림으로 그려 줄이 바뀔 수 없게 한다.
// 같은 생명이 위아래 두 번 나온다 — 화면 읽기 프로그램이 두 번 읽지 않게 이름(label)은 위쪽에만 준다.
const HEART_PITCH = 22; // 하트 하나가 차지하는 폭(그림은 2~22, 앞뒤로 1씩 띄운다)
const Hearts = memo(function Hearts({ hp, max, label }: { hp: number; max: number; label?: string }) {
  return (
    <svg
      viewBox={`1 0 ${max * HEART_PITCH} 24`}
      className="shrink-0 w-auto h-[15px] max-md:h-[10px]"
      fill="currentColor"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={!label}
    >
      {Array.from({ length: max }, (_, i) => (
        <path key={i} d={HEART_PATH} transform={`translate(${i * HEART_PITCH} 0)`} opacity={i < hp ? 1 : 0.25} />
      ))}
    </svg>
  );
});
