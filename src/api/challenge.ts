// 도전장 링크 API — 한 판의 점수로 링크를 만들고(/challenge POST), 받은 쪽이 코드로 연다(GET). 비회원도 쓴다.
import { localizeLeagueName } from '../lib/leagueName';
import { request } from './client';
import { foreignLeagueNames } from './leagueNames';

/** 도전장을 만들 때 보내는 한 판 결과(점수 저장과 같은 값 — 서버가 같은 규칙으로 검사한다). */
export interface ChallengeSource {
  category_seq: number;
  score: number;
  max_combo: number;
  correct_count: number;
  miss_count: number;
  /** 0~1 */
  accuracy: number;
  wpm: number;
  play_time_sec: number;
  items_used: number;
  client_hash?: string;
}

export interface ChallengeInfo {
  code: string;
  category_seq: number;
  category_name: string;
  /** 2026-12-29 전의 서버는 보내지 않는다 */
  category_code?: string;
  score: number;
  wpm: number;
  /** 0~100 */
  accuracy: number;
  /** 보낸 회원의 닉네임. 비회원이 보냈으면 null */
  sender: string | null;
  created_at: string;
}

export const challengeApi = {
  /** 같은 판으로 다시 만들면 같은 코드가 온다. */
  create(source: ChallengeSource): Promise<{ code: string }> {
    const body = new FormData();
    const fields: Record<string, string | number | undefined> = {
      category_seq: source.category_seq,
      score: source.score,
      max_combo: source.max_combo,
      correct_count: source.correct_count,
      miss_count: source.miss_count,
      accuracy: source.accuracy,
      wpm: source.wpm,
      play_time_sec: source.play_time_sec,
      items_used: source.items_used,
      client_hash: source.client_hash,
    };
    Object.entries(fields).forEach(([k, v]) => {
      if (v !== undefined) body.append(k, String(v));
    });
    return request<{ code: string }>('/challenge', { method: 'POST', body });
  },

  async get(code: string): Promise<ChallengeInfo> {
    const info = await request<ChallengeInfo>(`/challenge?code=${encodeURIComponent(code)}`);
    return { ...info, category_name: localizeLeagueName(info.category_code, info.category_name, foreignLeagueNames()) };
  },
};
