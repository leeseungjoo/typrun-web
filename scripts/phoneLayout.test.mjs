// 좁은 폰에서 화면이 옆으로 넘치지 않게 하는 약속 — `node --test scripts/phoneLayout.test.mjs`
// 영어 '내 정보'와 선생님용 반 랭킹이 320~360px 폰에서 오른쪽이 잘렸고, 긴 별명이 언어 단추를 덮었다(2026-12-29).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const SRC = new URL('../src/', import.meta.url);
const sources = readdirSync(SRC, { recursive: true })
  .map((file) => String(file).replaceAll('\\', '/'))
  .filter((file) => file.endsWith('.tsx'))
  .map((file) => [file, readFileSync(new URL(file, SRC), 'utf8')]);

/** className 에 적힌 것 전부 — "…" 와 {`… ${조건 ? 'a' : 'b'}`} 둘 다. 중괄호는 짝을 맞춰 읽는다 */
function classNames(text) {
  return [...text.matchAll(/className=(?="|\{)/g)].map(({ index, 0: name }) => {
    const start = index + name.length;
    if (text[start] === '"') return text.slice(start + 1, text.indexOf('"', start + 1));
    let depth = 0;
    let end = start;
    do {
      if (text[end] === '{') depth += 1;
      if (text[end] === '}') depth -= 1;
      end += 1;
    } while (depth > 0 && end < text.length);
    return text.slice(start + 1, end - 1);
  });
}

const RESPONSIVE_COLUMNS = /\b(?:sm|md|lg|xl|2xl):grid-cols-/;
const PHONE_COLUMNS = /(?:^|[\s'"`])grid-cols-/;

test('className 을 두 가지 꼴 다 읽는다', () => {
  const sample = '<a className="grid sm:grid-cols-2" /><b className={`grid ${wide ? \'md:grid-cols-2\' : \'\'} gap-2`} />';
  assert.deepEqual(classNames(sample), ['grid sm:grid-cols-2', "`grid ${wide ? 'md:grid-cols-2' : ''} gap-2`"]);
  assert.ok(classNames(sample).every((names) => RESPONSIVE_COLUMNS.test(names) && !PHONE_COLUMNS.test(names)));
});

test('넓은 화면에서 칸을 나누는 배치는 폰의 칸 수도 적는다', () => {
  // 폰의 칸을 안 적으면(grid md:grid-cols-2) 안쪽의 가장 넓은 줄이 칸을 화면보다 넓힌다. grid-cols-1 은 화면 폭을 넘지 않는다
  const wide = sources
    .flatMap(([file, text]) => classNames(text).map((names) => [file, names]))
    .filter(([, names]) => RESPONSIVE_COLUMNS.test(names));
  assert.ok(wide.length >= 5, `찾은 배치 ${wide.length}개`);
  assert.deepEqual(wide.filter(([, names]) => !PHONE_COLUMNS.test(names)), []);
});

test('위쪽 줄이 좁아지면 별명과 이벤트 이름만 줄고 나머지 단추는 그대로다', () => {
  const topBar = sources.find(([file]) => file === 'components/TopBar.tsx')[1];
  const has = (pattern, what) => assert.match(topBar, pattern, what);
  // 별명: 단추가 줄어들 수 있고(min-w-0), 두 줄 다 넘치는 글자를 자른다
  has(/className="topbtn min-w-0 [^"]*"/, '별명 단추');
  has(/<span className="[^"]*\btruncate\b[^"]*">\{user\.nickname\}<\/span>/, '별명 글자');
  has(/<span className="[^"]*\btruncate\b[^"]*">\s*\{t\('topbar\.best'/, '최고 점수 글자');
  // 이벤트: 별명보다 먼저 줄어들고, 폰의 안쪽 화면에서는 빠진다
  has(/className=\{`topbtn topbtn-event [^`]*\bshrink-\[4\][^`]*\bmax-sm:hidden\b[^`]*`\}/, '이벤트 단추');
  has(/<span className="[^"]*\btruncate\b[^"]*">\{eventTitle\}<\/span>/, '이벤트 이름');
  // 로그아웃과 오른쪽 묶음은 안 줄고, 왼쪽 묶음 두 겹은 줄어든다
  has(/className="topbtn shrink-0" onClick=\{\(\) => logout\(\)\}/, '로그아웃 단추');
  has(/<div className="flex flex-col items-start gap-2 min-w-0">/, '왼쪽 묶음 바깥');
  has(/<div className="flex items-center gap-2 pointer-events-auto min-w-0 max-w-full">/, '왼쪽 묶음 안');
  has(/<div className="flex items-center gap-2 pointer-events-auto shrink-0">/, '오른쪽 묶음');
});
