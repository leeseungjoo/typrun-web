// 수업 게임의 캐릭터와 리그 카드 그림(어느 리그를 목록에 올리는지는 leagueList.test.mjs) — 실행: node --test scripts/classLook.test.mjs (Node 24, .ts 직접 import)
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { castForClass, castForLeague } from '../src/components/game/heist/heistCast.ts';
import { leagueArtSrc } from '../src/components/league/leagueArt.ts';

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

test('영어 새 리그 — 자판 첫걸음은 병아리, 학교 낱말은 학생이 달린다', () => {
  assert.equal(castForLeague('en_first_keys'), 'chick');
  assert.equal(castForLeague('en_school'), 'student');
  for (const code of ['en_first_keys', 'en_school', 'en_basic', 'en_animals', 'en_movies']) assert.notEqual(castForClass(code), 'thief', code);
});

test('리그 카드 그림은 실제로 있는 파일을 가리킨다', () => {
  for (const code of ['en_first_keys', 'en_school', 'ko_words', '아직 없는 리그']) {
    assert.ok(existsSync(new URL(`../public${leagueArtSrc({ code })}`, import.meta.url)), code);
  }
  assert.notEqual(leagueArtSrc({ code: 'en_first_keys' }), leagueArtSrc({ code: '아직 없는 리그' }));
  assert.notEqual(leagueArtSrc({ code: 'en_school' }), leagueArtSrc({ code: '아직 없는 리그' }));
});
