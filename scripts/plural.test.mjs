// 영어 문장의 단수·복수 — `node --test scripts/plural.test.mjs`
// 영어 리그는 이달 기록한 사람이 한둘이라 "1 players ranked so far" 가 실제로 보였다(2026-12-29).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import i18next from 'i18next';
import { ko } from '../src/i18n/locales/ko.ts';
import { en } from '../src/i18n/locales/en.ts';

const SRC = new URL('../src/', import.meta.url);

function translator(lng) {
  const instance = i18next.createInstance();
  instance.init({ lng, fallbackLng: 'en', resources: { ko: { translation: ko }, en: { translation: en } }, interpolation: { escapeValue: false }, returnNull: false });
  return instance.t.bind(instance);
}
const inEnglish = translator('en');
const inKorean = translator('ko');

// 열쇠, 하나일 때, 여럿일 때, 한국어(둘일 때)
const COUNTED = [
  ['gameover.rankedCount', '1 player ranked so far', '2 players ranked so far', '현재 랭킹 참가자 2명'],
  ['rankings.plays', '1 play', '2 plays', '2판'],
  ['rankings.peopleUnit', 'person', 'people', '명'],
  ['tap.wordsLearned', '1 word learned', '2 words learned', '외운 단어 2개'],
  ['profile.playCount', '1 play', '2 plays', '2판'],
  ['profile.recentCount', 'Last play', 'Last 2 plays', '최근 2판'],
  ['draw.drawCount', '1 winner drawn', '2 winners drawn', '2명 추첨'],
  ['draw.copiedWinners', 'Copied 1 winner', 'Copied 2 winners', '당첨자 2명 복사 완료'],
  ['draw.copiedWinnersDemo', '[Demo] Copied 1 winner', '[Demo] Copied 2 winners', '[데모] 당첨자 2명 복사 완료'],
  ['classroom.players', '1 player', '2 players', '참여 2명'],
  ['classroom.plays', '1 game', '2 games', '2판'],
  ['stats.plays', '1 play', '2 plays', '2판'],
];

// 수가 1일 수 없거나, 낱말이 아니라 단위인 문장 — 새 문장을 여기 넣을 때는 까닭을 같이 적는다
const ALWAYS_PLURAL = {
  'race.words': '경주 거리는 정해진 목록(15단어부터)',
  'trend.countBrowser': '기록이 둘 이상일 때만 나온다',
  'trend.countAccount': '기록이 둘 이상일 때만 나온다',
  'gameover.keepTitle': '세 판째부터 나온다',
  'rankings.points': '점수 단위 pts',
  'classroom.points': '점수 단위 pts',
  'classroom.bestSoFar': '점수 단위 pts',
  'draw.minScoreEligible': '점수 단위 pts',
  'battle.thresholdRule': '정해진 점수(200)',
  'battle.voidedNotice': '정해진 점수(200)',
  'battle.guestNudge': '배틀 점수 — 단어 하나가 1점보다 크다',
  'profile.speed': '속도 단위 words/min',
  'challenge.record': '속도 단위 words/min',
  'record.wpmUp': '속도 단위 words/min',
  'profile.errBioLength': '정해진 글자 수(200)',
  'classroom.nicknameShape': '정해진 글자 수(12)',
  'daily.shareText': '점수 단위 pts',
  'game.escapeGoal': '목표 시간은 정해진 값(40·60·100초)',
  'game.classGoal': '목표 시간은 정해진 값(40·60·100초)',
  'game.goalReached': '목표 시간은 정해진 값(40·60·100초)',
  'game.classGoalReached': '목표 시간은 정해진 값(40·60·100초)',
  'game.endLasted': '하트가 다 떨어지려면 단어 다섯이 끝까지 내려와야 한다(수십 초)',
};

// 수 바로 뒤, 또는 꾸밈말 하나를 사이에 두고 -s 로 끝나는 낱말(2 plays, 2 recent tests). #3 은 개수가 아니라 순위다
const COUNTED_NOUN = /(?<!#)\{\{\w+\}\}\+? (?:[a-z]+ )??(?!(?:this|vs|is|was|has)\b)[a-z][a-z/]*s\b/i;
const entries = (value, path = '') =>
  typeof value === 'string' ? [[path, value]] : Object.entries(value).flatMap(([key, child]) => entries(child, path ? `${path}.${key}` : key));
const at = (dict, key) => key.split('.').reduce((node, part) => node?.[part], dict);

test('영어는 하나일 때와 여럿일 때의 문장이 다르다', () => {
  for (const [key, one, many] of COUNTED) {
    assert.equal(inEnglish(key, { count: 1 }), one, key);
    assert.equal(inEnglish(key, { count: 2 }), many, key);
    assert.equal(inEnglish(key, { count: 0 }), many.replace('2', '0'), key);
  }
});

test('한국어는 수만 바뀐다', () => {
  for (const [key, , , two] of COUNTED) {
    assert.equal(inKorean(key, { count: 2 }), two, key);
    assert.equal(inKorean(key, { count: 1 }), two.replace('2', '1'), key);
  }
});

test('수를 세는 영어 문장은 단수 문장이 있거나, 없어도 되는 까닭이 적혀 있다', () => {
  const counted = entries(en).filter(([key, text]) => !key.endsWith('_one') && COUNTED_NOUN.test(text));
  assert.ok(counted.length >= 15, `찾은 문장 ${counted.length}개`);
  const missing = counted.filter(([key]) => !at(en, `${key}_one`) && !ALWAYS_PLURAL[key]);
  assert.deepEqual(missing, []);
});

test('단수 문장이 있는 열쇠는 화면이 count 로 수를 넘긴다', () => {
  const files = readdirSync(SRC, { recursive: true }).map(String).filter((file) => /\.tsx?$/.test(file) && !file.includes('locales'));
  const sources = files.map((file) => [file, readFileSync(new URL(file.replaceAll('\\', '/'), SRC), 'utf8')]);
  const singular = entries(en).filter(([key]) => key.endsWith('_one')).map(([key]) => key.slice(0, -'_one'.length));
  assert.deepEqual([...singular].sort(), COUNTED.map(([key]) => key).sort());
  for (const key of singular) {
    const calls = sources.flatMap(([file, source]) => [...source.matchAll(new RegExp(`t\\('${key.replace('.', '\\.')}'([^)]*)`, 'g'))].map((m) => [file, m[1]]));
    assert.ok(calls.length > 0, `${key} 를 부르는 곳이 없다`);
    for (const [file, options] of calls) assert.match(options, /\bcount\b/, `${file}: ${key}`);
  }
});
