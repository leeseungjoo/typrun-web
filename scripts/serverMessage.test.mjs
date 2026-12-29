// 서버 오류 문구 테스트 — `node --test scripts/serverMessage.test.mjs`
// 서버는 오류를 '코드 + 한국어 문장'으로 준다. 영어 화면에 그 한국어가 그대로 나오던 일(2026-12-28)이 다시 생기지 않게 한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVER_ERROR_KEYS, serverErrorKey, serverErrorText } from '../src/lib/serverMessage.ts';
import { ko } from '../src/i18n/locales/ko.ts';
import { en } from '../src/i18n/locales/en.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const HANGUL = /[\u3130-\u318F\uAC00-\uD7A3]/;
const show = (lang, path, code, message) =>
  serverErrorText({ lang, path, code, message }, (key) => (lang === 'ko' ? ko : en).serverErrors[key]);

test('표에 나오는 문구는 두 언어 사전에 모두 있고, 영어 문구에는 한글이 없다', () => {
  assert.ok(SERVER_ERROR_KEYS.length > 20);
  for (const key of SERVER_ERROR_KEYS) {
    assert.ok(ko.serverErrors[key], `ko ${key}`);
    assert.ok(en.serverErrors[key], `en ${key}`);
    assert.ok(!HANGUL.test(en.serverErrors[key]), key);
  }
});

test('같은 코드도 주소마다 뜻이 다르다', () => {
  assert.equal(serverErrorKey('/auth/signup_email', '12'), 'badNickname');
  assert.equal(serverErrorKey('/class/check', '12'), 'nickTaken');
  assert.equal(serverErrorKey('/class/score', '12'), 'nickTaken');
  assert.equal(serverErrorKey('/auth/login_email', '33'), 'needVerify');
  assert.equal(serverErrorKey('/auth/change_password', '33'), 'wrongPassword');
  assert.equal(serverErrorKey('/auth/login_email', '32'), 'socialAccount');
  assert.equal(serverErrorKey('/auth/reset_password', '32'), 'linkExpired');
  assert.equal(serverErrorKey('/auth/request_email_change', '21'), 'sameEmail');
  assert.equal(serverErrorKey('/auth/request_email_change', '33'), 'wrongPassword');
  assert.equal(serverErrorKey('/auth/request_email_change', '42'), 'tooManyMails');
  assert.equal(serverErrorKey('/auth/request_email_change', '50'), 'mailFailed');
  assert.equal(serverErrorKey('/auth/confirm_email_change', '31'), 'linkUsed');
  assert.equal(serverErrorKey('/class/check', '22'), 'classLocked');
  assert.equal(serverErrorKey('/class/score', '22'), 'classLocked');
  assert.equal(serverErrorKey('/draw_winners?token=x', '21'), 'drawExpired');
  assert.equal(serverErrorKey('/daily/score', '21'), 'dailyChanged');
});

test('주소 뒤의 질의는 보지 않고, 모르는 코드·주소는 일반 문구로 끝난다', () => {
  assert.equal(serverErrorKey('/class/info?code=/auth/login_email', '20'), 'classNotFound');
  assert.equal(serverErrorKey('/rankings?category_seq=1', '10'), 'generic');
  assert.equal(serverErrorKey('/nowhere', '77'), 'generic');
  assert.equal(serverErrorKey('/rankings', '42'), 'tooMany');
  assert.equal(serverErrorKey('/typing/my_stats', '01'), 'loginRequired');
  // 객체에 원래 있는 이름이 코드로 와도 문구로 새지 않는다
  assert.equal(serverErrorKey('/class/check', 'constructor'), 'generic');
});

test('한국어 화면은 서버가 준 한국어 문장을 그대로 쓴다(가장 자세하다)', () => {
  const said = '이 반에서 이미 쓰고 있는 번호·별명이에요. 뒤에 글자를 붙여 주세요(예: 7민).';
  assert.equal(show('ko', '/class/check', '12', said), said);
});

test('한국어 화면이라도 서버 문장이 영어이거나 내부 오류면 사전 문구를 쓴다', () => {
  assert.equal(show('ko', '/score_save', '11', 'suspicious play'), ko.serverErrors.suspicious);
  assert.equal(show('ko', '/words', '99', 'Invalid `prisma.word.findMany()` invocation'), ko.serverErrors.generic);
  assert.equal(show('ko', '/words', '99', '내부 오류: 표를 찾지 못함'), ko.serverErrors.generic);
  assert.equal(show('ko', '/words', '10', ''), ko.serverErrors.generic);
});

test('영어 화면에는 서버가 무엇을 보내든 한국어가 나오지 않는다', () => {
  for (const path of ['/auth/login_email', '/class/check', '/class/create', '/contact', '/challenge', '/draw', '/daily', '/words', '/x']) {
    for (const code of ['01', '10', '11', '12', '13', '20', '21', '22', '29', '30', '31', '32', '33', '40', '41', '42', '43', '44', '99', '??']) {
      const text = show('en', path, code, '한국어 문장');
      assert.ok(text && !HANGUL.test(text), `${path} ${code}: ${text}`);
    }
  }
});

test('API 코드에 한국어 오류 문장을 다시 박아 넣지 않는다', () => {
  const dir = join(ROOT, 'src/api');
  for (const file of readdirSync(dir)) {
    const hits = readFileSync(join(dir, file), 'utf8').split('\n').filter((l) => /new (Api)?Error\(/.test(l) && HANGUL.test(l));
    assert.deepEqual(hits, [], file);
  }
});
