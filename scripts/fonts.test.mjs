// 글꼴 규칙 테스트 — `node --test scripts/fonts.test.mjs`
//  · 미리 받는 주소(index.html)와 쓰는 주소(src/index.css)가 글자 하나까지 같아야 한다 — 다르면 두 번 받는다
//  · 영어 화면은 라틴 글자만 든 작은 글꼴을 쓴다 — 영어 문구에 그 글꼴에 없는 글자가 생기면 그 글자만 기본 글꼴로 튄다
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { en } from '../src/i18n/locales/en.ts';

const PRIVACY_EN = JSON.parse(readFileSync(new URL('../src/lib/privacySummaryEn.json', import.meta.url), 'utf8'));

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
const css = readFileSync(join(ROOT, 'src/index.css'), 'utf8');
const LATIN_MAX_BYTES = 120 * 1024;

/** @font-face 블록에서 주소와 unicode-range 를 꺼낸다 */
function fontFace(family) {
  const block = [...css.matchAll(/@font-face\s*\{([\s\S]*?)\}/g)].map((m) => m[1]).find((b) => b.includes(`font-family: '${family}'`));
  assert.ok(block, `@font-face '${family}' 없음`);
  return { url: /url\('([^']+)'\)/.exec(block)[1], range: /unicode-range:\s*([^;]+);/.exec(block)?.[1] ?? null };
}
const preloads = [...html.matchAll(/<link\b[^>]*rel="preload"[^>]*>/g)].map((m) => /href="([^"]+)"/.exec(m[0])[1]);

test('한국어 본문 글꼴: 미리 받는 주소 = 쓰는 주소', () => {
  assert.ok(preloads.includes(fontFace('Pretendard').url));
});

test('라틴 글꼴: 미리 받는 파일 = 쓰는 파일, 크기는 120KB 안쪽', () => {
  const file = resolve(ROOT, 'src', fontFace('TypRun Latin').url);
  assert.ok(existsSync(file), file);
  const preload = preloads.find((p) => p.includes('TypRunLatin'));
  assert.equal(resolve(ROOT, `.${preload}`), file);
  assert.ok(statSync(file).size < LATIN_MAX_BYTES, `${statSync(file).size}바이트`);
});

test('한국어가 아닌 화면의 글꼴 묶음은 라틴 글꼴로 시작하고 Pretendard 를 부르지 않는다', () => {
  // Pretendard 를 뒤에라도 적으면 없는 글자 하나에 2MB 를 받는다
  const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]*:not\(:lang\(ko\)\)[^{}]*)\{([^}]*)\}/g)];
  const stackOf = (selector) => {
    const rule = rules.find(([, sel]) => sel.split(',').some((s) => s.trim() === selector));
    assert.ok(rule, `${selector} 규칙 없음`);
    return /font-family:\s*([^;]+);/.exec(rule[2])[1];
  };
  for (const selector of ['html:not(:lang(ko))', 'html:not(:lang(ko)) body', 'html:not(:lang(ko)) .tt-text']) {
    const stack = stackOf(selector);
    assert.match(stack, /'TypRun Latin'/, selector);
    assert.doesNotMatch(stack, /Pretendard/, selector);
  }
  assert.match(stackOf('html:not(:lang(ko)) body'), /^'TypRun Latin'/);
});

test('영어 문구의 글자는 모두 라틴 글꼴에 들어 있다(그림 글자·한글 고유명사 제외)', () => {
  const ranges = fontFace('TypRun Latin').range.split(',').map((s) => {
    const [a, b] = s.trim().replace(/^U\+/i, '').split('-');
    return [parseInt(a, 16), parseInt(b ?? a, 16)];
  });
  const isCovered = (cp) => ranges.some(([a, b]) => cp >= a && cp <= b);
  const isPictograph = (ch) => /\p{Extended_Pictographic}|\p{Script=Hangul}|[\uFE0F\u200D]/u.test(ch);
  const missing = new Set();
  const walk = (v) => {
    if (typeof v === 'string') for (const ch of v) if (!isPictograph(ch) && ch !== '\n' && !isCovered(ch.codePointAt(0))) missing.add(ch);
    if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(en);
  walk(PRIVACY_EN); // 처리방침 영어 요약은 사전 밖의 파일이다
  assert.deepEqual([...missing].map((c) => `${c} U+${c.codePointAt(0).toString(16)}`), []);
});
