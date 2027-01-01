import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hangulStrokeCount, isOnTheWay } from '../src/lib/typingTest/hangul.ts';

test('치는 중인 한글은 오타가 아니다 — 글쇠를 하나씩 눌러 가는 모든 모습', () => {
  for (const [target, steps] of [
    ['표정', ['ㅍ', '표', '푲']],
    ['사람', ['ㅅ', '사', '살']],     // 다음 글자의 ㄹ 이 잠깐 받침으로 붙는다
    ['과일', ['ㄱ', '고', '과', '광']],
    ['값', ['ㄱ', '가', '갑', '값']],
    ['의자', ['ㅇ', '으', '의', '읮']],
    ['까치', ['ㄲ', '까', '깣']],
  ]) {
    for (const typed of steps) assert.ok(isOnTheWay(typed, target), `${typed} → ${target}`);
  }
});

test('정말 틀린 글자는 오타다', () => {
  for (const [typed, target] of [['ㅌ', '표정'], ['포', '표정'], ['산', '사람'], ['갓', '값'], ['B', 'apple'], ['', '표정']]) {
    assert.equal(isOnTheWay(typed, target), false, `${typed} → ${target}`);
  }
});

test('영어는 한 글자씩 그대로 견준다', () => {
  assert.ok(isOnTheWay('a', 'apple'));
  assert.equal(isOnTheWay('A', 'apple'), false);
});

test('글쇠 수(타수)는 그대로다', () => {
  assert.equal(hangulStrokeCount('표정'), 5);
  assert.equal(hangulStrokeCount('값'), 4);
  assert.equal(hangulStrokeCount('a b'), 3);
});
