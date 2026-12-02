// 도전장 링크 · 오늘의 도전 "내 이름으로 올리기" 규칙 테스트 — `node --test scripts/challenge.test.mjs` (Node 24: .ts 직접 import)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGE_ACTIVE_MS, challengeOutcome, challengePath, normalizeChallengeCode, parseChallengeCtx } from '../src/lib/challengeCtx.ts';
import { CLAIM_INTENT_TTL_MS, isClaimIntentFor } from '../src/lib/dailyClaim.ts';

const ACCEPTED = 1_000_000;
const SOON = ACCEPTED + 5 * 60_000;
const ctx = (over = {}) => ({ code: 'AB3CD9XY', categorySeq: 8, score: 1500, sender: '번개손', acceptedAt: ACCEPTED, ...over });

test('도전 점수를 넘으면 성공, 못 넘으면 차이를 알려 준다', () => {
  assert.deepEqual(challengeOutcome(ctx(), { category_seq: 8, score: 1800 }, SOON), { kind: 'win', diff: 300, target: 1500, sender: '번개손' });
  assert.deepEqual(challengeOutcome(ctx(), { category_seq: 8, score: 1100 }, SOON), { kind: 'lose', diff: 400, target: 1500, sender: '번개손' });
});

test('같은 점수는 동점이다(넘은 것이 아니다)', () => {
  assert.deepEqual(challengeOutcome(ctx(), { category_seq: 8, score: 1500 }, SOON), { kind: 'tie', diff: 0, target: 1500, sender: '번개손' });
});

test('다른 리그의 결과나 도전장이 없을 때는 견주지 않는다', () => {
  assert.equal(challengeOutcome(ctx(), { category_seq: 9, score: 9999 }, SOON), null);
  assert.equal(challengeOutcome(null, { category_seq: 8, score: 9999 }, SOON), null);
});

test('도전을 받은 지 한 시간이 지나면 더 견주지 않는다', () => {
  assert.notEqual(challengeOutcome(ctx(), { category_seq: 8, score: 1800 }, ACCEPTED + CHALLENGE_ACTIVE_MS), null);
  assert.equal(challengeOutcome(ctx(), { category_seq: 8, score: 1800 }, ACCEPTED + CHALLENGE_ACTIVE_MS + 1), null);
  assert.equal(challengeOutcome(ctx(), { category_seq: 8, score: 1800 }, ACCEPTED - 1), null); // 시계가 뒤로 간 경우
});

test('붙들어 둔 도전장은 모양이 맞을 때만 쓴다', () => {
  assert.deepEqual(parseChallengeCtx(JSON.stringify(ctx())), ctx());
  assert.deepEqual(parseChallengeCtx(JSON.stringify(ctx({ sender: null }))), ctx({ sender: null }));
  assert.equal(parseChallengeCtx(null), null);
  assert.equal(parseChallengeCtx('{oops'), null);
  assert.equal(parseChallengeCtx(JSON.stringify(ctx({ code: 'short' }))), null);
  assert.equal(parseChallengeCtx(JSON.stringify(ctx({ score: '1500' }))), null);
  assert.equal(parseChallengeCtx(JSON.stringify(ctx({ categorySeq: 0 }))), null);
  assert.equal(parseChallengeCtx(JSON.stringify(ctx({ sender: 123 }))), null);
  assert.equal(parseChallengeCtx(JSON.stringify(ctx({ acceptedAt: undefined }))), null);
});

test('주소의 코드는 소문자를 받아 주고 형식이 다르면 버린다', () => {
  assert.equal(normalizeChallengeCode('ab3cd9xy'), 'AB3CD9XY');
  assert.equal(normalizeChallengeCode('AB3CD9X0'), null); // 0 은 쓰지 않는 글자
  assert.equal(normalizeChallengeCode('AB3CD9X'), null);
  assert.equal(normalizeChallengeCode(undefined), null);
});

test('도전장 주소는 지금 언어 경로를 따른다', () => {
  assert.equal(challengePath('/kr/game-over', 'AB3CD9XY'), '/kr/c/AB3CD9XY');
  assert.equal(challengePath('/game-over', 'AB3CD9XY'), '/c/AB3CD9XY');
  assert.equal(challengePath('/kraken', 'AB3CD9XY'), '/c/AB3CD9XY'); // '/kr' 로 시작해도 언어 경로가 아니다
});

test('내 이름으로 올리기는 로그인 버튼을 누른 그 도전에만 한다', () => {
  const at = 5_000_000;
  const raw = JSON.stringify({ date: '2026-12-02', categorySeq: 9, at });
  assert.equal(isClaimIntentFor(raw, '2026-12-02', 9, at + 60_000), true);
  assert.equal(isClaimIntentFor(raw, '2026-12-03', 9, at + 60_000), false); // 자정이 지나 도전이 바뀌었다
  assert.equal(isClaimIntentFor(raw, '2026-12-02', 8, at + 60_000), false);
  assert.equal(isClaimIntentFor(null, '2026-12-02', 9, at), false);
  assert.equal(isClaimIntentFor('{oops', '2026-12-02', 9, at), false);
});

test('로그인 버튼을 누른 지 10분이 지난 표시는 쓰지 않는다(공용 PC 에서 다음 사람에게 넘어가지 않게)', () => {
  const at = 5_000_000;
  const raw = JSON.stringify({ date: '2026-12-02', categorySeq: 9, at });
  assert.equal(isClaimIntentFor(raw, '2026-12-02', 9, at + CLAIM_INTENT_TTL_MS), true);
  assert.equal(isClaimIntentFor(raw, '2026-12-02', 9, at + CLAIM_INTENT_TTL_MS + 1), false);
  assert.equal(isClaimIntentFor(raw, '2026-12-02', 9, at - 1), false);
  assert.equal(isClaimIntentFor(JSON.stringify({ date: '2026-12-02', categorySeq: 9 }), '2026-12-02', 9, at), false); // 시각 없는 옛 표시
});
