// 판이 끝난 모양 — 일정 시간 이상 버텼으면 하트가 다 떨어져도 도망 성공
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENDING_SCENE_MS, endingFromState, endingOf, escapeSecOf } from '../src/lib/roundEnding.ts';

test('성공 기준은 판 길이의 3분의 2', () => {
  assert.equal(escapeSecOf(90), 60); // 일반 리그
  assert.equal(escapeSecOf(60), 40); // 오늘의 도전
  assert.equal(escapeSecOf(150), 100); // 초보 리그
});

test('기준을 넘긴 뒤 하트가 다 떨어지면 도망 성공, 그 전이면 잡힘', () => {
  assert.equal(endingOf(59, 90), 'caught');
  assert.equal(endingOf(60, 90), 'escaped');
  assert.equal(endingOf(0, 90), 'caught');
});

test('시간이 다 될 때까지 버틴 판은 언제나 성공 — 시간연장을 먹어 더 길어진 판도', () => {
  for (const round of [60, 90, 150]) {
    assert.equal(endingOf(round, round), 'escaped');
    assert.equal(endingOf(round + 20, round), 'escaped');
  }
});

test('결과 화면은 넘겨받은 값만으로 같은 답을 낸다', () => {
  assert.equal(endingFromState({ play_time_sec: 72, round_sec: 90 }), 'escaped');
  assert.equal(endingFromState({ play_time_sec: 31, round_sec: 90 }), 'caught');
});

test('판 길이를 모르는 옛 결과나 빈 값은 모른다고 한다', () => {
  for (const state of [null, undefined, {}, { play_time_sec: 80 }, { play_time_sec: 80, round_sec: 0 }, { play_time_sec: '80', round_sec: 90 }]) {
    assert.equal(endingFromState(state), null);
  }
});

test('마지막 장면은 3초를 넘기지 않는다 — 다시 하려는 손을 붙잡지 않게', () => {
  for (const ms of Object.values(ENDING_SCENE_MS)) assert.ok(ms >= 800 && ms <= 3000, String(ms));
});
