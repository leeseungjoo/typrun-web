// 다른 언어 리그의 이름 — `node --test scripts/leagueName.test.mjs`
// 서버의 리그 이름은 한 가지 말뿐이다(영어 리그 = 영어). 한국어 화면에서 영어 리그를 고를 때는 한국어 이름과 설명을 보여 준다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ko } from '../src/i18n/locales/ko.ts';
import { en } from '../src/i18n/locales/en.ts';
import { readFileSync } from 'node:fs';
import { localizeLeague, localizeLeagueName } from '../src/lib/leagueName.ts';

const BASIC = Object.freeze({ seq: 13, code: 'en_basic', lang: 'en', name: 'Basic Words', description: 'Everyday English words' });
const WORDS = Object.freeze({ seq: 19, code: 'ko_words', lang: 'ko', name: '한글 타자연습', description: '일상 한글 단어' });

test('한국어 화면에서는 영어 리그를 한국어 이름으로 보여 준다', () => {
  const shown = localizeLeague(BASIC, 'ko', ko.foreignLeagues);
  assert.equal(shown.name, ko.foreignLeagues.en_basic.name);
  assert.equal(shown.description, ko.foreignLeagues.en_basic.description);
  assert.match(shown.name, /[가-힣]/);
  assert.equal(shown.seq, 13);
});

test('화면과 같은 언어의 리그는 서버가 준 이름 그대로 — 관리자가 고친 이름이 보여야 한다', () => {
  assert.equal(localizeLeague(BASIC, 'en', { en_basic: { name: 'x', description: 'x' } }), BASIC);
  assert.equal(localizeLeague(WORDS, 'ko', { ko_words: { name: 'x', description: 'x' } }), WORDS);
});

test('옮긴 이름이 없는 리그는 서버 이름 그대로', () => {
  const fresh = { ...BASIC, code: 'en_new_league' };
  assert.equal(localizeLeague(fresh, 'ko', ko.foreignLeagues), fresh);
});

test('이름만 따로 오는 자리(내 기록·도전장)도 같은 이름을 쓴다 — code 가 없으면 서버 이름 그대로', () => {
  assert.equal(localizeLeagueName('en_first_keys', 'First Keys', ko.foreignLeagues), ko.foreignLeagues.en_first_keys.name);
  assert.equal(localizeLeagueName('en_first_keys', 'First Keys', en.foreignLeagues), 'First Keys');
  assert.equal(localizeLeagueName('ko_words', '한글 타자연습', ko.foreignLeagues), '한글 타자연습');
  assert.equal(localizeLeagueName(undefined, 'First Keys', ko.foreignLeagues), 'First Keys'); // code 를 안 주는 옛 서버
  assert.equal(localizeLeagueName('toString', '이름', ko.foreignLeagues), '이름'); // 사전에 적은 것만 본다
  for (const file of ['api/client.ts', 'api/auth.ts', 'api/challenge.ts']) {
    assert.match(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'), /localizeLeague(Name)?\(/, file);
  }
});

test('사전에는 화면 언어와 다른 리그만 적는다', () => {
  for (const [code, text] of Object.entries(ko.foreignLeagues)) {
    assert.match(code, /^en_/);
    assert.match(text.name, /[가-힣]/, code);
    assert.ok(text.name.length <= 14 && text.description.length <= 60, `${code}: 카드에 들어가는 길이`);
  }
  assert.ok(Object.keys(ko.foreignLeagues).length >= 5);
  for (const text of Object.values(en.foreignLeagues)) assert.doesNotMatch(text.name + text.description, /[ㄱ-힣]/);
});
