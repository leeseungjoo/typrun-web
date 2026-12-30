import type {
  Category,
  Season,
  WordsResponse,
  ScoreSaveResponse,
  RankingsResponse,
  RankPreview,
  ReferralRankingsResponse,
  DrawResponse,
  DrawWinnersResponse,
  ContactForm,
  BattleRecordStats,
  BattleRankingsResponse,
} from './types';

import { localizeLeague } from '../lib/leagueName';
import { seasonOrNull } from '../lib/season';
import { currentLang, request } from './envelope';
import { foreignLeagueNames } from './leagueNames';

// 다른 api 모듈(battle.ts 등)이 여기서 가져다 쓴다
export { currentLang, request };

export const api = {
  // 리그 전부. 고르는 목록을 그리는 화면은 lib/leagueList 로 거른다 — 여기서 언어로 거르면 다른 언어 리그의 규칙을 잃는다
  async categories(): Promise<Category[]> {
    const leagues = await request<Category[]>('/categories');
    const names = foreignLeagueNames();
    return leagues.map((league) => localizeLeague(league, currentLang(), names));
  },

  // 현재 시즌. 새 달의 첫 점수가 들어오기 전이면 null
  currentSeason(): Promise<Season | null> {
    return request<Partial<Season>>('/current_season').then(seasonOrNull);
  },

  // 단어 풀 + 아이템. seed 를 주면(오늘의 도전) 같은 시드를 가진 모두가 같은 단어를 같은 순서로 받는다
  words(categorySeq: number, limit = 200, seed?: number): Promise<WordsResponse> {
    const q = new URLSearchParams({ category_seq: String(categorySeq), limit: String(limit) });
    if (seed !== undefined) q.set('seed', String(seed));
    return request<WordsResponse>(`/words?${q.toString()}`);
  },

  // 점수 저장
  saveScore(form: {
    user_seq?: number;
    category_seq: number;
    score: number;
    max_combo: number;
    correct_count: number;
    miss_count: number;
    accuracy: number;
    wpm: number;
    play_time_sec: number;
    items_used: number;
    client_hash?: string;
  }): Promise<ScoreSaveResponse> {
    const body = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (v !== undefined && v !== null) body.append(k, String(v));
    });
    return request<ScoreSaveResponse>('/score_save', {
      method: 'POST',
      body,
    });
  },

  // 비회원 점수 → 로그인하면 몇 위인지 미리보기 (게임오버 CTA)
  rankPreview(categorySeq: number, score: number): Promise<RankPreview> {
    const q = new URLSearchParams({ category_seq: String(categorySeq), score: String(Math.max(0, Math.round(score))) });
    return request<RankPreview>(`/rank_preview?${q.toString()}`);
  },

  // 랭킹 상위 N
  rankings(categorySeq: number, limit = 50, seasonSeq?: number): Promise<RankingsResponse> {
    const q = new URLSearchParams({
      category_seq: String(categorySeq),
      limit: String(limit),
    });
    if (seasonSeq) q.set('season_seq', String(seasonSeq));
    return request<RankingsResponse>(`/rankings?${q.toString()}`);
  },

  // 친구추천 랭킹 (event_seq 비우면 현재 활성 이벤트 — 사이트 언어에 맞는 것만)
  referralRankings(eventSeq?: number, limit = 50): Promise<ReferralRankingsResponse> {
    const q = new URLSearchParams({ limit: String(limit), lang: currentLang() });
    if (eventSeq) q.set('event_seq', String(eventSeq));
    return request<ReferralRankingsResponse>(`/referral_rankings?${q.toString()}`);
  },

  // 핀볼 추첨 — 토큰으로 설정 + 후보(마스킹) 조회 (무로그인)
  draw(token: string): Promise<DrawResponse> {
    return request<DrawResponse>(`/draw?token=${encodeURIComponent(token)}`);
  },

  // 당첨자 실제 이메일 — 추첨 후 토큰 + 당첨 user_seq 목록으로만 조회 (전체 명단 미노출)
  drawWinners(token: string, seqs: number[]): Promise<DrawWinnersResponse> {
    const q = new URLSearchParams({ token, seqs: seqs.join(',') });
    return request<DrawWinnersResponse>(`/draw_winners?${q.toString()}`);
  },

  // 배틀 결과 자기보고(전적 영속) — 종료 공식결과 수신 시 1회. 멱등(서버에서 matchId+user 중복 무시).
  recordBattle(form: {
    matchId: string;
    matchSeed: number;
    categorySeq: number;
    result: 'win' | 'loss' | 'draw';
    finalScore: number;
    rankInMatch: number;
    maxCombo?: number;
  }): Promise<{ recorded: boolean }> {
    const body = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (v !== undefined && v !== null) body.append(k, String(v));
    });
    return request<{ recorded: boolean }>('/battle/record', { method: 'POST', body });
  },

  // 내 배틀 전적(이번 시즌 누적) — 프로필 노출용
  myBattleStats(): Promise<BattleRecordStats> {
    return request<BattleRecordStats>('/auth/my_battle_stats');
  },

  // 배틀 시즌 랭킹 (전 리그 통합)
  battleRankings(limit = 50): Promise<BattleRankingsResponse> {
    return request<BattleRankingsResponse>(`/battle/rankings?limit=${limit}`);
  },

  // 협업/콜라보 문의 접수 (백엔드가 메일 발송 + DB 적재)
  contact(form: ContactForm): Promise<{ mail_sent: boolean }> {
    const body = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (v !== undefined && v !== null) body.append(k, String(v));
    });
    return request<{ mail_sent: boolean }>('/contact', { method: 'POST', body });
  },
};
