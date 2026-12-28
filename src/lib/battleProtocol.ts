// typrun-ws 메시지 프로토콜 (클라 측 미러). 원본: dev/server/typrun-ws/src/protocol.ts
// 두 패키지가 분리돼 import 불가 → 계약을 동일하게 유지(변경 시 양쪽 같이 수정).

export type Mode = '2p' | '3p';

export interface PlayerInfo {
  userSeq: number;
  nickname: string;
  profileImage?: string | null;
  joinOrder: number; // 0,1,2
}

// 단어폭주(word_burst) 추가 단어 — 공유필드 양쪽 동일 적용용(id/word seq/위치/속도)
export interface BurstAdd {
  id: number;
  wordSeq: number;
  x: number;
  speed: number;
}

export interface MatchResult {
  userSeq: number;
  rankInMatch: number;
  finalScore: number;
  result: 'win' | 'loss' | 'draw';
}

// ── Client → Server ──────────────────────────────────────────────
export type ClientMsg =
  | { t: 'ping'; c: number }
  | { t: 'queue:join'; categorySeq: number; mode: Mode; nickname?: string }
  | { t: 'queue:leave' }
  // 친구 초대 대결(사설 방) — 호스트가 방 생성 → 코드 공유 → 친구가 코드로 입장.
  | { t: 'room:create'; categorySeq: number; mode: Mode; nickname?: string }
  | { t: 'room:join'; code: string; nickname?: string }
  | { t: 'room:leave' }
  | { t: 'match:ready'; matchId: string; cid?: number }
  | { t: 'word:clear'; matchId: string; spawnIndex: number; typed: string; comboAfter: number; elapsedMs: number; cid?: number }
  | { t: 'word:typing'; matchId: string; spawnIndex: number; len: number }
  | { t: 'word:miss'; matchId: string; spawnIndex: number; hp: number }
  | { t: 'state:update'; matchId: string; score: number; combo: number; hp: number } // 상대 미러뷰 동기화(스로틀)
  | { t: 'item:used'; matchId: string; effect: string } // 공격형 아이템 1개를 상대에게(2인 자동조준)
  | { t: 'effect:sync'; matchId: string; effect: string } // 공유필드: 낙하속도/정지 효과 양쪽 동기화
  | { t: 'field:mutate'; matchId: string; op: 'bomb' | 'snipe' | 'burst'; ids?: number[]; adds?: BurstAdd[] } // 공유필드: 단어 추가/제거 양쪽 미러
  | { t: 'match:finish'; matchId: string; clientScore: number; maxCombo: number; correct: number; miss: number }
  | { t: 'match:resync'; matchId: string };

// ── Server → Client ──────────────────────────────────────────────
export type ServerMsg =
  | { t: 'pong'; c: number; srvT: number }
  | { t: 'queue:status'; have: number; need: number }
  | { t: 'queue:slow' }
  | { t: 'queue:lonely'; suggest: 'retry' | '2p' }
  | { t: 'match:found'; matchId: string; mode: Mode; categorySeq: number; matchSeed: number; matchStartTs: number; players: PlayerInfo[]; you: number }
  | { t: 'match:start'; matchId: string; serverTs: number }
  | { t: 'opponent:clear'; userSeq: number; spawnIndex: number; scoreDelta: number; totalScore: number; combo: number; isFirst: boolean; serverTs: number }
  | { t: 'clear:reject'; spawnIndex: number } // 선착 패배 — 낙관적 클리어 롤백(경쟁형)
  | { t: 'opponent:typing'; userSeq: number; spawnIndex: number; len: number }
  | { t: 'opponent:state'; userSeq: number; score: number; combo: number; hp: number }
  | { t: 'opponent:finished'; userSeq: number } // 상대가 먼저 끝남 → 내 게임도 즉시 종료
  | { t: 'item:used'; userSeq: number; effect: string; targetSeq: number }
  | { t: 'opponent:effect'; effect: string } // 상대가 발동한 동기화 효과 → 내 필드에도 적용
  | { t: 'opponent:mutate'; op: 'bomb' | 'snipe' | 'burst'; ids?: number[]; adds?: BurstAdd[] } // 상대 단어 추가/제거 → 내 필드도 동일
  | { t: 'match:over'; matchId: string; results: MatchResult[]; isRanked: boolean }
  | { t: 'match:cancelled'; matchId: string; reason: 'opponent_left' } // 카운트다운 중 상대 이탈 → 취소
  // 친구 초대 대결 — 방 생성 응답(코드) / 입장 대기 / 입장 실패.
  | { t: 'room:created'; code: string; categorySeq: number; mode: Mode; have: number; need: number }
  | { t: 'room:waiting'; code: string; have: number; need: number }
  | { t: 'room:error'; reason: 'not_found' | 'full' | 'login_required' | 'bad_request'; message: string }
  | { t: 'error'; code: string; message: string }; // message 는 한국어뿐 — 화면에는 code 로 고른 사전 문구를 쓴다

/** 로그인도 초대 토큰도 없이 접속했을 때의 오류 코드 */
export const WS_LOGIN_REQUIRED = '401';

export function needForMode(mode: Mode): number {
  return mode === '3p' ? 3 : 2;
}
