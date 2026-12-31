// 콤보 — 숫자는 맞힐 때마다, 크게 뜨는 것은 5마다
import test from 'node:test';
import assert from 'node:assert/strict';
import { comboMark, tierColor, tierLabel } from '../src/lib/comboStage.ts';

test('5·10·15·20 … 마다 크게 뜬다', () => {
  const marks = [];
  for (let c = 1; c <= 40; c += 1) if (comboMark(c - 1, c) !== null) marks.push(c);
  assert.deepEqual(marks, [5, 10, 15, 20, 25, 30, 35, 40]);
});

test('콤보부스트로 이정표를 건너뛰어도 놓치지 않는다', () => {
  assert.equal(comboMark(3, 8), 5);
  assert.equal(comboMark(7, 12), 10);
  assert.equal(comboMark(18, 23), 20);
  assert.equal(comboMark(0, 4), null);
});

test('콤보가 끊기거나 그대로면 뜨지 않는다', () => {
  assert.equal(comboMark(20, 0), null);
  assert.equal(comboMark(10, 10), null);
  assert.equal(comboMark(12, 14), null);
});

test('말과 색은 지금 사이트와 같은 구간에서 바뀐다', () => {
  assert.deepEqual([1, 4, 5, 9, 10, 19, 20, 50].map(tierLabel), ['', '', 'COMBO!', 'COMBO!', 'ON FIRE!', 'ON FIRE!', 'INSANE!', 'INSANE!']);
  assert.equal(new Set([1, 5, 10, 20].map(tierColor)).size, 4);
});
