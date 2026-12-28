// 수업 입장 잠금(웹 쪽) 테스트 — `node --test scripts/classEntry.test.mjs`. 잠금 규칙 자체는 서버(lib/classLock)가 정한다.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENTRY_LOCKED_CODE, FINAL_SUBMIT_CODES, cleanNickname, isNicknameShapeOk, normalizeClassCode } from '../src/lib/classRules.ts';
import { loadClassCtx, saveClassCtx } from '../src/lib/classroomCtx.ts';
import { ko } from '../src/i18n/locales/ko.ts';
import { en } from '../src/i18n/locales/en.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const HANGUL = /[\u3130-\u318F\uAC00-\uD7A3]/;

beforeEach(() => {
  const box = new Map();
  globalThis.sessionStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: (k) => box.delete(k) };
});

test('잠긴 수업(22)은 다시 올리기 버튼이 남는다 — 선생님이 열어 주면 올릴 수 있다', () => {
  assert.equal(ENTRY_LOCKED_CODE, '22');
  assert.equal(FINAL_SUBMIT_CODES.has(ENTRY_LOCKED_CODE), false);
  for (const code of ['10', '11', '12', '20', '21', '43']) assert.ok(FINAL_SUBMIT_CODES.has(code), code);
});

test('입장표는 수업 맥락에 함께 저장되고, 다른 수업에서는 나오지 않는다', () => {
  saveClassCtx({ code: 'K7M3QP', nickname: '7', categorySeq: 8, title: '타자', ticket: 'abc.def' });
  assert.equal(loadClassCtx('K7M3QP')?.ticket, 'abc.def');
  assert.equal(loadClassCtx('K7M3QR'), null);
});

test('입장표가 없던 때의 저장값도 그대로 읽힌다', () => {
  sessionStorage.setItem('typrun_class_ctx', JSON.stringify({ code: 'K7M3QP', nickname: '7', categorySeq: 8, title: '타자' }));
  assert.deepEqual(loadClassCtx('K7M3QP'), { code: 'K7M3QP', nickname: '7', categorySeq: 8, title: '타자', ticket: undefined });
  sessionStorage.setItem('typrun_class_ctx', JSON.stringify({ code: 'K7M3QP', nickname: '7', categorySeq: 8, title: '타자', ticket: 5 }));
  assert.equal(loadClassCtx('K7M3QP')?.ticket, undefined);
});

test('별명: 자모가 풀려 붙여 넣어도 모으고, 보이지 않는 글자는 막는다', () => {
  assert.equal(cleanNickname('  민지'.normalize('NFD') + '  7 '), '민지 7');
  assert.equal(isNicknameShapeOk(cleanNickname('민지'.normalize('NFD'))), true);
  for (const good of ['7', '12번', 'Blue_Fox', '파란 고래', 'ㅋㅋ']) assert.equal(isNicknameShapeOk(good), true, good);
  for (const bad of ['a\u3164b', '<b>', 'emoji😀', '12345678901', '']) assert.equal(isNicknameShapeOk(bad), false, JSON.stringify(bad));
});

test('수업 코드 정리는 예전과 같다', () => {
  assert.equal(normalizeClassCode(' k7m 3qp '), 'K7M3QP');
  for (const bad of ['K7M3Q', 'K7M3QO', 'K7M3Q1', '']) assert.equal(normalizeClassCode(bad), null, bad);
});

test('잠금 안내 문구가 두 언어에 있고, 별명 예시에 사람 이름을 쓰지 않는다', () => {
  for (const key of ['lockedBadge', 'lockEntry', 'unlockEntry', 'lockHint', 'lockedOwner', 'lockedIdleOwner', 'lockedHeading', 'lockedStudent', 'lockedIdleStudent', 'faq5Q', 'faq5A']) {
    assert.ok(ko.classroom[key], `ko ${key}`);
    assert.ok(en.classroom[key] && !HANGUL.test(en.classroom[key]), `en ${key}`);
  }
  assert.doesNotMatch(ko.classroom.nicknamePlaceholder, /민지/);
  assert.doesNotMatch(en.classroom.nicknamePlaceholder, /Mia/);
});

test('/kr/school 사전 렌더 본문은 화면(사전)과 같은 질문·답을 담는다', () => {
  const flat = (s) => s.replace(/\s+/g, ' ');
  const source = flat(readFileSync(join(ROOT, 'scripts/prerender.mjs'), 'utf8'));
  for (let n = 1; ko.classroom[`faq${n}Q`]; n++) {
    assert.ok(source.includes(`<dt>${flat(ko.classroom[`faq${n}Q`])}</dt>`), `faq${n}Q`);
    assert.ok(source.includes(`<dd>${flat(ko.classroom[`faq${n}A`])}</dd>`), `faq${n}A`);
  }
});
