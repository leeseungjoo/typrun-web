// 수업 게임의 캐릭터 · 일반 목록에 올리는 리그 규칙 — 실행: node --test scripts/classLook.test.mjs (Node 24, .ts 직접 import)
import test from 'node:test';
import assert from 'node:assert/strict';
import { castForClass, castForLeague } from '../src/components/game/heist/heistCast.ts';
import { CLASS_ONLY_LEAGUE_CODES, listedLeagues } from '../src/lib/leagueList.ts';

test('수업 게임에서는 도둑이 주인공으로 나오지 않는다', () => {
  assert.equal(castForLeague('ko_words'), 'thief');
  assert.equal(castForClass('ko_words'), 'explorer');
  assert.equal(castForClass('eng_elem_high'), 'explorer');
  assert.equal(castForClass(undefined), 'explorer');
});

test('세계의 유물 리그는 탐험가가 달린다', () => {
  assert.equal(castForLeague('world_relics'), 'explorer');
  assert.equal(castForClass('world_relics'), 'explorer');
});

test('제 캐릭터가 있는 리그는 수업에서도 그 캐릭터다', () => {
  assert.equal(castForClass('eagle_escape'), 'chick');
  assert.equal(castForClass('prev_school_violence'), 'student');
});

const leagues = [
  { seq: 19, code: 'ko_words' },
  { seq: 21, code: 'prev_school_violence' },
  { seq: 22, code: 'prev_cyber_violence' },
  { seq: 12, code: 'anti_gambling' },
];

test('수업에서만 쓰는 리그는 일반 목록에서 빠진다', () => {
  assert.deepEqual(listedLeagues(leagues).map((c) => c.code), ['ko_words', 'anti_gambling']);
  assert.equal(CLASS_ONLY_LEAGUE_CODES.has('anti_gambling'), false);
});

test('주소로 지목해 들어온 수업용 리그는 남긴다', () => {
  assert.deepEqual(listedLeagues(leagues, 22).map((c) => c.code), ['ko_words', 'prev_cyber_violence', 'anti_gambling']);
});

test('원본 목록은 바꾸지 않는다', () => {
  const before = leagues.length;
  listedLeagues(leagues);
  assert.equal(leagues.length, before);
});
