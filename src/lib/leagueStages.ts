// 리그 단계 — 한 판 안에서 시간에 따라 나오는 단어 묶음이 바뀌는 리그(한글 독수리 탈출, 영어 First Keys).
// 단계가 바뀔 때 화면에 안내를 띄운다(문구는 사전 leagueStages.*). 점수 공식·낙하 속도·리젠 간격은 건드리지 않는다 — 고르는 단어만 달라진다.
// 단어의 단계는 DB typrun_words.difficulty 값으로 정한다(관리자 단어 업로드 CSV 의 difficulty 열).
// 단계 구성을 바꾸면 단어 태그도 같이 바꿀 것: 루트 레포 `수정사항/20261125/build.mjs`(한글) · `수정사항/20261229/build.mjs`(영어).
import type { Word } from '../api/types';

export interface LeagueStage {
  /** 이 단계가 열리는 경과 시간(초) */
  startSec: number;
  /** 이 단계에 나오는 단어의 difficulty 값들 */
  levels: readonly number[];
  /** 단계가 열릴 때 보여 줄 안내 — 사전 leagueStages.<textKey>.title(크게) · .hint(그 아래 도움말) */
  textKey: string;
}

/** 안내 배너가 떠 있는 시간(초) */
export const STAGE_ANNOUNCE_SEC = 4;

// 초보 리그의 다섯 단계 — 판 길이 150초(GamePage 의 SUPER_GAME_DURATION)에 맞춘 시각이다. 판 길이를 바꾸면 여기도 같은 비율로.
// 2026-11-27 판을 5분 → 2분 30초로 줄이며 단계 시각도 절반으로 당겼다(0·35·70·105·190 → 0·18·35·53·95).
// 단어의 difficulty 가 곧 단계다. 마지막 단계에는 앞 단계의 짧은 낱말도 섞는다.
//   eagle_escape   1 가운뎃줄 자모 · 2 자음 · 3 모음 · 4 받침 없는 낱말 · 5 받침 있는 낱말
//   en_first_keys  1 가운뎃줄 · 2 윗줄 · 3 아랫줄(가운뎃줄과 섞어) · 4 짧은 낱말 · 5 조금 긴 낱말
const beginnerStages = (code: string): readonly LeagueStage[] => [
  { startSec: 0, levels: [1], textKey: `${code}.s1` },
  { startSec: 18, levels: [2], textKey: `${code}.s2` },
  { startSec: 35, levels: [3], textKey: `${code}.s3` },
  { startSec: 53, levels: [4], textKey: `${code}.s4` },
  { startSec: 95, levels: [5, 4], textKey: `${code}.s5` },
];

const STAGES_BY_LEAGUE_CODE: Readonly<Record<string, readonly LeagueStage[]>> = {
  eagle_escape: beginnerStages('eagle_escape'),
  en_first_keys: beginnerStages('en_first_keys'),
};

/** 리그 code 의 단계 목록. 단계가 없는 리그(대부분)는 null. */
export function stagesForLeague(code: string | null | undefined): readonly LeagueStage[] | null {
  if (!code) return null;
  return STAGES_BY_LEAGUE_CODE[code] ?? null;
}

/** 경과 시간에 해당하는 단계 번호(0부터). 마지막 단계 뒤로는 계속 마지막 단계. */
export function stageIndexAt(stages: readonly LeagueStage[], elapsedSec: number): number {
  let index = 0;
  for (let i = 1; i < stages.length; i++) {
    if (elapsedSec >= stages[i].startSec) index = i;
  }
  return index;
}

/** 단계별 단어 풀. 해당 단어가 없는 단계는 전체 단어로 대신한다(태그가 안 맞아도 게임이 멈추지 않게). */
export function buildStagePools(words: readonly Word[], stages: readonly LeagueStage[]): Word[][] {
  return stages.map((stage) => {
    const pool = words.filter((w) => stage.levels.includes(w.difficulty));
    return pool.length > 0 ? pool : [...words];
  });
}
