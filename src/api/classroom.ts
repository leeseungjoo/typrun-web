// 교실 모드 API — 서버 /api/class/* (같은 봉투 규약, request 헬퍼 재사용). 입력 규칙은 lib/classRules.
import { BASE, currentLang, fetchEnvelope, request, type Envelope } from './envelope';

/** 새 학생 입장이 잠긴 까닭 — 선생님이 직접 잠금 | 일주일 넘게 안 씀 | 열려 있음(null). 예전 서버는 이 값을 주지 않는다. */
export type EntryLock = 'teacher' | 'idle' | null;

export interface ClassInfo {
  code: string;
  title: string;
  status: 'open' | 'closed';
  category_seq: number;
  category_name: string;
  category_lang: string;
  expires_at: string;
  is_owner: boolean;
  entry_lock?: EntryLock;
}

export interface ClassBoardRow {
  rank: number;
  row_id: string; // 학생 행 식별(토큰 해시) — 같은 별명 구분·내 행 강조
  nickname: string;
  best_score: number;
  plays: number;
  best_wpm: number;
  best_accuracy: number; // 0~100
  last_at: string;
}

export interface ClassBoard {
  code: string;
  title: string;
  status: 'open' | 'closed';
  category_seq: number;
  category_name: string;
  players: number;
  plays: number;
  entry_lock?: EntryLock;
  rows: ClassBoardRow[];
}

export interface MyClass {
  code: string;
  title: string;
  status: 'open' | 'closed';
  category_seq: number;
  category_name: string;
  reg_date: string;
  expires_at: string;
  players: number;
  plays: number;
  entry_lock?: EntryLock;
}

export interface ClassScoreForm {
  code: string;
  nickname: string;
  token: string;
  ticket?: string; // 시작 전 확인에서 받은 입장표 — 게임 중에 입장이 잠겨도 첫 기록이 올라가게
  score: number;
  max_combo: number;
  correct_count: number;
  miss_count: number;
  accuracy: number; // 0~1
  wpm: number;
  play_time_sec: number;
}

export interface ClassScoreResult {
  rank: number;
  players: number;
  best: number;
  is_new_best: boolean;
  is_first: boolean;
  row_id: string;
}

function jsonPost(body: object): RequestInit {
  return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

function postJson<T>(path: string, body: object): Promise<T> {
  return request<T>(path, jsonPost(body));
}

export const classroomApi = {
  create(categorySeq: number, title: string): Promise<{ code: string; title: string; category_seq: number; expires_at: string }> {
    return postJson('/class/create', { category_seq: categorySeq, title });
  },
  mine(): Promise<{ rows: MyClass[] }> {
    return request('/class/mine');
  },
  info(code: string): Promise<ClassInfo> {
    return request(`/class/info?code=${encodeURIComponent(code)}`);
  },
  board(code: string, limit = 30): Promise<ClassBoard> {
    return request(`/class/board?code=${encodeURIComponent(code)}&limit=${limit}`);
  },
  /** 게임 전 확인 — 별명 형식·금칙어·중복, 수업·입장 열림. 통과하면 서버가 정리한 별명과 입장표. */
  check(code: string, nickname: string, token: string): Promise<{ nickname: string; ticket?: string }> {
    return postJson('/class/check', { code, nickname, token });
  },
  /** 실패를 '다시 하면 될 일'과 '다시 해도 안 될 일'로 나눠야 해서 결과 코드째 돌려준다. */
  submit(form: ClassScoreForm): Promise<Envelope<ClassScoreResult>> {
    return fetchEnvelope('/class/score', jsonPost(form));
  },
  setStatus(code: string, status: 'open' | 'closed'): Promise<{ code: string; status: string }> {
    return postJson('/class/status', { code, status });
  },
  /** 새 학생 입장 잠그기·열기(선생님만). 이미 기록이 있는 학생은 잠겨 있어도 계속할 수 있다. */
  setEntryLock(code: string, locked: boolean): Promise<{ code: string; entry_lock: EntryLock }> {
    return postJson('/class/entry', { code, locked });
  },
  /** CSV 는 파일 다운로드라 fetch 대신 링크로 연다(같은 사이트라 세션 쿠키가 실린다). */
  csvUrl(code: string): string {
    return `${BASE}/class/csv?code=${encodeURIComponent(code)}&lang=${currentLang()}`;
  },
};
