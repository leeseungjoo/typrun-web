// 행사·렌탈 입구 값(src/lib/rental.ts) — 실행: node --test scripts/rental.test.mjs (Node 24, .ts 직접 import)
import test from 'node:test';
import assert from 'node:assert/strict';
import { rentalEntrySource, rentalLinkState } from '../src/lib/rental.ts';

test('링크에 붙인 자리가 소개 페이지에서 그대로 읽힌다', () => {
  for (const from of ['main', 'school', 'footer']) {
    assert.equal(rentalEntrySource(rentalLinkState(from)), from);
  }
});

test('state 가 없으면(주소로 바로 옴) direct 로 본다', () => {
  assert.equal(rentalEntrySource(null), 'direct');
  assert.equal(rentalEntrySource(undefined), 'direct');
});

test('모르는 값·엉뚱한 타입은 direct 로 본다', () => {
  assert.equal(rentalEntrySource({ from: 'evil<script>' }), 'direct');
  assert.equal(rentalEntrySource({ from: 42 }), 'direct');
  assert.equal(rentalEntrySource('main'), 'direct');
  assert.equal(rentalEntrySource({}), 'direct');
});
