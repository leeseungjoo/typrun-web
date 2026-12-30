// 빈 시즌 — `node --test scripts/season.test.mjs`
// 순위표는 매달 1일 09:00(한국 시간 — 운영 DB 의 날짜가 UTC)에 넘어가는데, 새 달의 시즌은 그달 첫 점수가 저장될 때 생긴다.
// 그 사이 서버가 빈 시즌({})을 줘서 메인에 "년 월 시즌 진행중 · ~" 이 나왔다(2026년 9~12월에 매달 3~27시간).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seasonOrNull } from '../src/lib/season.ts';

const december = { seq: 8, year: 2026, month: 12, start_date: '2026-12-01', end_date: '2026-12-31', status: 'open' };

test('시즌이 있으면 그대로 쓴다', () => {
  assert.deepEqual(seasonOrNull(december), december);
});

test('새 달의 첫 점수가 들어오기 전(빈 시즌)에는 시즌이 없는 것으로 본다', () => {
  for (const empty of [{}, null, undefined]) assert.equal(seasonOrNull(empty), null);
});

test('서버에 시즌을 묻는 자리가 빈 시즌을 거른다', () => {
  const client = readFileSync(new URL('../src/api/client.ts', import.meta.url), 'utf8');
  assert.match(client, /\('\/current_season'\)\.then\(seasonOrNull\)/);
});
