// 개인정보처리방침 영어 요약 테스트 — `node --test scripts/privacy.test.mjs`
// 정본은 한국어(PrivacyPage.tsx · prerender.mjs 의 kr/privacy)이고, 영어 요약은 src/lib/privacySummaryEn.json 한 곳에만 둔다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEGAL } from '../src/lib/legal.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const summary = JSON.parse(readFileSync(join(ROOT, 'src/lib/privacySummaryEn.json'), 'utf8'));
const allText = JSON.stringify(summary);

test('한국어 방침을 고치면(시행일이 바뀌면) 영어 요약도 다시 맞춰야 한다', () => {
  assert.equal(summary.basedOn, LEGAL.privacyEffectiveDate);
});

test('영어 요약에는 한글이 없고, 정본이 한국어라는 안내가 있다', () => {
  assert.doesNotMatch(allText, /[\u3130-\u318F\uAC00-\uD7A3]/);
  assert.match(summary.notice, /Korean/);
  assert.match(summary.notice, /official/);
});

test('한국어 방침이 밝힌 항목이 영어 요약에도 모두 나온다', () => {
  for (const word of [
    'email address', 'password', 'nickname', 'Kakao', 'Google', 'Naver', 'profile image', 'score', 'accuracy', 'class name', 'device token',
    'IP address', 'time zone', 'browser language', 'touch screen', 'random number', '30 days', 'SSL/TLS', 'delete',
  ]) assert.ok(allText.toLowerCase().includes(word.toLowerCase()), word);
  assert.ok(summary.sections.length >= 8);
  assert.ok(allText.includes('{{email}}'));
});

test('사전 렌더와 화면이 같은 파일·같은 연락처를 쓴다', () => {
  const prerender = readFileSync(join(ROOT, 'scripts/prerender.mjs'), 'utf8');
  assert.match(prerender, /privacySummaryEn\.json/);
  assert.ok(prerender.includes(`'${LEGAL.contactEmail}'`));
  assert.match(readFileSync(join(ROOT, 'src/pages/PrivacyPage.tsx'), 'utf8'), /privacySummaryEn\.json/);
});
