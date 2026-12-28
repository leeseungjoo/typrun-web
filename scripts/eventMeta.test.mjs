// 이벤트 meta 한 줄 규칙 테스트 — `node --test scripts/eventMeta.test.mjs` (Node 24: .ts 직접 import)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildVisitMeta, metaLine } from '../src/lib/eventMeta.ts';

const SERVER_META_MAX = 300; // 서버 api/event 가 자르는 길이

test('방문 기록에 화면 언어·브라우저 언어·시간대·입력 방식이 남는다', () => {
  const meta = buildVisitMeta({ ui: 'en', browserLang: 'ko-KR', timeZone: 'Asia/Seoul', isTouch: false });
  assert.equal(meta, 'ui=en|bl=ko-KR|tz=Asia/Seoul|in=mouse');
});

test('브라우저가 알려 주지 않은 값은 na 로 남긴다', () => {
  const meta = buildVisitMeta({ ui: 'ko', browserLang: '', timeZone: '', isTouch: true });
  assert.equal(meta, 'ui=ko|bl=na|tz=na|in=touch');
});

test('값이 없는 칸은 빼고, 숫자는 그대로 쓴다', () => {
  assert.equal(metaLine({ k: 'ranking', ui: 'en', lg: 13, lang: undefined, r: 'time', t: 90 }), 'k=ranking|ui=en|lg=13|r=time|t=90');
});

test('구분자가 섞인 값이 칸을 깨지 못한다', () => {
  assert.equal(metaLine({ bl: 'en|ui=ko', tz: 'a b' }), 'bl=en_ui_ko|tz=a_b');
});

test('긴 값이 와도 서버가 자르는 길이를 넘지 않는다', () => {
  const long = 'x'.repeat(500);
  const meta = buildVisitMeta({ ui: long, browserLang: long, timeZone: long, isTouch: false });
  assert.ok(meta.length <= SERVER_META_MAX, `${meta.length}자`);
  assert.ok(meta.endsWith('in=mouse'));
});
