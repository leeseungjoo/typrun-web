// 리그 목록 — `node --test scripts/leagueList.test.mjs`
// 고르는 목록에는 화면 언어의 리그만 보이고, 번호로 찾을 때는(도전장·게임 주소) 언어가 달라도 찾는다.
// 한국어 화면에서는 '연습할 언어'로 영어를 고르면 영어를 치는 리그가 모인다(2026-12-29).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CLASS_ONLY_LEAGUE_CODES, leagueLocale, leaguesAround, leaguesFor, listedLeagues, practiceLangs, practiceLeagues, schoolLeagues, typingLang } from '../src/lib/leagueList.ts';
import { readPracticeLang, rememberPracticeLang } from '../src/lib/practiceLang.ts';

const SRC = new URL('../src/', import.meta.url);
const read = (file) => readFileSync(new URL(file, SRC), 'utf8');

const LEAGUES = Object.freeze([
  { seq: 1, code: 'eng_elem_low', lang: 'ko' },
  { seq: 19, code: 'ko_words', lang: 'ko' },
  { seq: 25, code: 'eagle_escape', lang: 'ko' },
  { seq: 2, code: 'eng_elem_high', lang: 'ko' },
  { seq: 22, code: 'prev_cyber_violence', lang: 'ko' },
  { seq: 6, code: 'world_city', lang: 'mix' },
  { seq: 13, code: 'en_basic', lang: 'en' },
  { seq: 27, code: 'en_first_keys', lang: 'en' },
]);
const KO_LIST = ['eng_elem_low', 'ko_words', 'eagle_escape', 'eng_elem_high', 'world_city'];
const EN_ON_KO = ['eng_elem_low', 'eng_elem_high', 'en_basic', 'en_first_keys'];
const codes = (list) => list.map((league) => league.code);

test('고르는 목록에는 화면 언어의 리그만 — 두 언어가 섞인 리그는 한국어 화면에', () => {
  assert.deepEqual(codes(leaguesFor(LEAGUES, 'ko')), ['eng_elem_low', 'ko_words', 'eagle_escape', 'eng_elem_high', 'prev_cyber_violence', 'world_city']);
  assert.deepEqual(codes(leaguesFor(LEAGUES, 'en')), ['en_basic', 'en_first_keys']);
  assert.deepEqual(['ko', 'mix', 'en', 'es', undefined].map(leagueLocale), ['ko', 'ko', 'en', null, null]);
});

test('수업에서만 쓰는 리그는 일반 목록에서 빠진다', () => {
  assert.deepEqual(codes(listedLeagues(LEAGUES, 'ko')), KO_LIST);
  assert.equal(CLASS_ONLY_LEAGUE_CODES.has('anti_gambling'), false);
});

test('주소로 지목해 들어온 리그는 수업용이어도, 화면과 언어가 달라도 남긴다', () => {
  assert.ok(codes(listedLeagues(LEAGUES, 'ko', 22)).includes('prev_cyber_violence'));
  assert.deepEqual(codes(listedLeagues(LEAGUES, 'en', 25)), ['eagle_escape', 'en_basic', 'en_first_keys']); // 영어 화면에서 연 /rankings/25
  assert.deepEqual(codes(listedLeagues(LEAGUES, 'en', NaN)), ['en_basic', 'en_first_keys']); // 주소에 번호가 없다
});

test('손으로 치는 언어 — 초등 영단어는 한국어 화면의 리그지만 영어를 친다', () => {
  assert.deepEqual(LEAGUES.map(typingLang), ['en', 'ko', 'ko', 'en', 'ko', 'mix', 'en', 'en']);
});

test('한국어 화면의 기본 목록은 지금까지와 같고, 영어를 고르면 영어를 치는 리그만 모인다', () => {
  assert.deepEqual(practiceLangs('ko'), ['ko', 'en']);
  assert.deepEqual(codes(practiceLeagues(LEAGUES, 'ko', 'ko')), KO_LIST);
  assert.deepEqual(codes(practiceLeagues(LEAGUES, 'ko', 'en')), EN_ON_KO);
});

test('영어 화면에는 아직 고르는 칸이 없다 — 한글 타자를 외국인에게 여는 것은 대표 승인 뒤', () => {
  assert.deepEqual(practiceLangs('en'), ['en']);
  assert.deepEqual(codes(practiceLeagues(LEAGUES, 'en', 'en')), ['en_basic', 'en_first_keys']);
});

test('랭킹은 지목한 리그가 든 묶음을 넘겨 본다', () => {
  assert.deepEqual(codes(leaguesAround(LEAGUES, 'ko', 19)), KO_LIST);
  assert.deepEqual(codes(leaguesAround(LEAGUES, 'ko', 2)), KO_LIST); // 두 묶음에 다 있으면 기본 묶음
  assert.deepEqual(codes(leaguesAround(LEAGUES, 'ko', 13)), EN_ON_KO);
  assert.deepEqual(codes(leaguesAround(LEAGUES, 'ko', NaN)), KO_LIST);
  assert.ok(codes(leaguesAround(LEAGUES, 'ko', 22)).includes('prev_cyber_violence')); // 수업용 리그 랭킹을 직접 연 경우
  assert.deepEqual(codes(leaguesAround(LEAGUES, 'en', 25)), ['eagle_escape', 'en_basic', 'en_first_keys']);
});

test('선생님에게 권하는 리그는 화면 언어를 따르고, 정한 차례대로 나온다(맨 앞이 수업 만들기의 기본값)', () => {
  assert.deepEqual(codes(schoolLeagues(LEAGUES, 'ko')), ['ko_words', 'eng_elem_high', 'eng_elem_low', 'prev_cyber_violence']);
  assert.deepEqual(codes(schoolLeagues(LEAGUES, 'en')), ['en_basic', 'en_first_keys']);
  assert.deepEqual(schoolLeagues([], 'en'), []);
});

test('고른 언어는 이 탭에서만 기억하고, 고를 수 없는 값은 기본값으로 읽는다', () => {
  const box = new Map();
  globalThis.sessionStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)) };
  assert.equal(readPracticeLang(['ko', 'en']), 'ko');
  rememberPracticeLang('en');
  assert.equal(readPracticeLang(['ko', 'en']), 'en');
  assert.equal(readPracticeLang(['ko']), 'ko');
  globalThis.sessionStorage = { getItem: () => { throw new Error('막힌 저장소'); }, setItem: () => { throw new Error('막힌 저장소'); } };
  assert.doesNotThrow(() => rememberPracticeLang('en'));
  assert.equal(readPracticeLang(['ko', 'en']), 'ko');
  delete globalThis.sessionStorage;
});

test('원본 목록은 바꾸지 않는다', () => {
  const before = JSON.stringify(LEAGUES);
  practiceLeagues(LEAGUES, 'ko', 'en');
  leaguesAround(LEAGUES, 'ko', 13);
  assert.equal(JSON.stringify(LEAGUES), before);
});

test('서버에는 리그 전부를 달라고 한다 — 언어로 거르면 다른 언어 리그의 규칙(속도·생명·시간)을 잃는다', () => {
  assert.match(read('api/client.ts'), /request<Category\[\]>\('\/categories'\)/);
});

/** 리그를 번호로만 찾는 화면 — 여기 없는 화면은 고르는 목록이므로 화면 언어로 걸러야 한다 */
const BY_NUMBER = ['pages/BattleLobbyPage.tsx', 'pages/GamePage.tsx', 'pages/InviteBattlePage.tsx', 'pages/LeagueDetailPage.tsx'];
const PICKERS = /\b(leaguesFor|listedLeagues|practiceLeagues|leaguesAround|schoolLeagues)\(/;

test('리그 목록을 받는 화면은 번호로 찾는 넷 말고는 화면 언어로 거른다', () => {
  const users = readdirSync(SRC, { recursive: true })
    .map((file) => String(file).replaceAll('\\', '/'))
    .filter((file) => /\.tsx?$/.test(file) && /\bapi\s*\.categories\(\)/.test(read(file)));
  assert.deepEqual(users.filter((file) => !PICKERS.test(read(file))).sort(), BY_NUMBER);
  assert.ok(users.length > BY_NUMBER.length, `${users.length}곳`);
});
