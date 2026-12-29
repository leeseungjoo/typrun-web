// 선생님 안내의 사전 렌더 문서(/school · /kr/school)가 화면과 같은 말을 하는지 — `node --test scripts/schoolPage.test.mjs`
// 검색 로봇이 읽는 문서와 사람이 보는 화면이 다르면 눈속임으로 보인다. 질문·답의 한국어 쪽은 classEntry.test.mjs 에도 있다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ko } from '../src/i18n/locales/ko.ts';
import { en } from '../src/i18n/locales/en.ts';

const flat = (text) => text.replace(/\s+/g, ' ');
const source = readFileSync(new URL('./prerender.mjs', import.meta.url), 'utf8');

/** PAGES 에서 그 문서의 정의 하나를 잘라 낸다 */
const pageAt = (out) => {
  const start = source.indexOf(`out: '${out}'`);
  assert.notEqual(start, -1, out);
  return flat(source.slice(start, source.indexOf('</footer>`', start)));
};

/** 선생님 안내 화면(SchoolPage)이 보여 주는 문구의 사전 열쇠 */
const SCREEN_KEYS = [
  'schoolKicker', 'schoolTitle', 'schoolSubtitle', 'usedBy', 'stepsTitle', 'whyTitle', 'leaguesTitle', 'leaguesLead', 'faqTitle',
  'asideTitle', 'asideBody', 'asideLink',
  ...[1, 2, 3].flatMap((n) => [`step${n}Title`, `step${n}Body`]),
  ...[1, 2, 3, 4].flatMap((n) => [`why${n}Title`, `why${n}Body`]),
  ...[1, 2, 3, 4, 5].flatMap((n) => [`faq${n}Q`, `faq${n}A`]),
];

test('영어 문서는 화면 문구를 글자까지 그대로 담는다', () => {
  const page = pageAt('school/index.html');
  for (const key of SCREEN_KEYS) assert.ok(page.includes(flat(en.classroom[key])), key);
});

test('한국어 문서에도 화면 문구가 빠지지 않는다', () => {
  const page = pageAt('kr/school/index.html');
  // 한국어 문서는 첫 문단과 이음말을 문서에 맞춰 풀어 썼다 — 제목·항목·질문은 그대로여야 한다
  for (const key of SCREEN_KEYS.filter((k) => k !== 'schoolSubtitle')) assert.ok(page.includes(flat(ko.classroom[key])), key);
});

test('두 문서는 서로를 가리키고 영어 문서의 언어는 영어다', () => {
  for (const out of ['school/index.html', 'kr/school/index.html']) assert.match(pageAt(out), /hreflang: SCHOOL_PAIR/, out);
  assert.match(source, /SCHOOL_PAIR = \{ en: `\$\{ORIGIN\}\/school`, ko: `\$\{ORIGIN\}\/kr\/school` \}/);
  const page = pageAt('school/index.html');
  assert.match(page, /lang: 'en'/);
  assert.match(page, /canonical: `\$\{ORIGIN\}\/school`/);
  assert.doesNotMatch(page.replace('>한국어</a>', ''), /[\u3130-\u318F\uAC00-\uD7A3]/); // 한글은 한국어 쪽으로 가는 링크 이름뿐
});

test('영어 문서는 확인하지 않은 법 준수나 과장된 약속을 적지 않는다', () => {
  const page = pageAt('school/index.html');
  assert.doesNotMatch(page, /COPPA|FERPA|GDPR|no personal data|anonymous|100%/i);
  assert.match(source, /<a href="\/school">For teachers<\/a>/); // 영어 문서 아래쪽에서 들어올 수 있다
});
