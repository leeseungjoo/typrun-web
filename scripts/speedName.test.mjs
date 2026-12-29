// 게임이 재는 속도의 이름 — `node --test scripts/speedName.test.mjs`
// 게임 결과의 속도는 '1분에 맞힌 단어 수'이고, 표준 WPM(글자 ÷ 5 ÷ 분)은 타자 테스트만 쓴다.
// 둘 다 "WPM" 이라고 적혀 있어 같은 사람이 서로 다른 WPM 을 보던 일(2026-12-29)이 다시 생기지 않게 한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ko } from '../src/i18n/locales/ko.ts';
import { en } from '../src/i18n/locales/en.ts';

const GAME_SECTIONS = ['game', 'gameover', 'record', 'challenge', 'profile', 'daily', 'classroom', 'battle'];
const GAME_SCREENS = [
  'pages/GameOverPage.tsx',
  'pages/DailyResultPage.tsx',
  'pages/ProfilePage.tsx',
  'pages/ClassResultPage.tsx',
  'pages/ChallengePage.tsx',
  'components/RecordDelta.tsx',
];
const read = (file) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
const withoutComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const texts = (value) => (typeof value === 'string' ? [value] : Object.values(value).flatMap(texts));

test('게임 속도의 이름은 "분당 단어"이고 수업 결과와 같다', () => {
  assert.equal(ko.gameover.speed, '분당 단어');
  assert.equal(en.gameover.speed, 'Words/min');
  for (const dict of [ko, en]) assert.equal(dict.gameover.speed, dict.classroom.statSpeed);
});

test('게임 쪽 문구에는 WPM 이 없다', () => {
  for (const [lang, dict] of Object.entries({ ko, en })) {
    for (const section of GAME_SECTIONS) {
      assert.ok(dict[section], `${lang} ${section} 묶음이 없다`);
      for (const text of texts(dict[section])) assert.doesNotMatch(text.replaceAll('{{wpm}}', ''), /wpm/i, `${lang} ${section}: ${text}`);
    }
  }
});

test('결과 화면은 속도 이름을 직접 적지 않고 사전에서 읽는다', () => {
  for (const file of GAME_SCREENS) assert.ok(!/\bWPM\b/.test(withoutComments(read(file))), file);
  for (const file of ['pages/GameOverPage.tsx', 'pages/DailyResultPage.tsx']) {
    assert.ok(read(file).includes("<Stat label={t('gameover.speed')} value={result.wpm} />"), file);
  }
  assert.ok(read('pages/ProfilePage.tsx').includes("t('profile.speed', { n: h.wpm })"), '내 기록');
  // 사전 문구의 빈칸 이름이 화면이 넘기는 이름과 같아야 숫자가 나온다
  for (const dict of [ko, en]) {
    assert.match(dict.profile.speed, /\{\{n\}\}/);
    assert.match(dict.record.wpmUp, /\{\{delta\}\}/);
    assert.match(dict.challenge.record, /\{\{wpm\}\}/);
  }
});

test('타자 테스트는 표준 WPM 그대로 쓴다', () => {
  for (const dict of [ko, en]) assert.equal(dict.test.unitEn, 'WPM');
  assert.match(read('lib/typingTest/score.ts'), /divisor: 5, label: 'WPM'/);
});
