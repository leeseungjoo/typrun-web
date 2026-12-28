// 떨어지는 단어·점수 표시가 화면 안에 통째로 들어오는지 — `node --test scripts/fieldAnchor.test.mjs`
// 폰에서 영어 단어 넷 중 하나가 오른쪽에서 잘리고, 한글은 글자 중간에서 줄이 꺾이던 일(2026-12-28)이 다시 생기지 않게 한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { POPUP_BOX_FIT, WORD_BOX_FIT, WORD_TEXT_FIT, fieldAnchor, olderOnTop } from '../src/lib/fieldAnchor.ts';

const FIELD_WIDTHS = [320, 360, 390, 768, 1280, 1920];
const SPAWN_X = Array.from({ length: 17 }, (_, i) => 10 + i * 5); // 단어가 태어나는 자리 10~90%
const ROUNDING_PX = 0.001;
const maxWidthPct = (fit) => Number(fit.match(/max-w-\[(\d+)%\]/)?.[1]);
const read = (file) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');

/** 브라우저가 상자를 놓는 셈: left 자리에서 자기 폭의 x 만큼 옮긴 뒤, 확대 중심(originX)을 두고 scale 한다 */
function edges(fieldWidth, boxWidth, xPct, scale) {
  const { left, x, originX } = fieldAnchor(xPct);
  const start = (parseFloat(left) / 100) * fieldWidth + (parseFloat(x) / 100) * boxWidth;
  const pivot = start + originX * boxWidth;
  return { left: pivot - originX * boxWidth * scale, right: pivot + (1 - originX) * boxWidth * scale };
}

function assertInside(widthPct, scales) {
  for (const field of FIELD_WIDTHS) {
    for (const xPct of SPAWN_X) {
      for (const box of [40, (field * widthPct) / 200, (field * widthPct) / 100]) {
        for (const scale of scales) {
          const { left, right } = edges(field, Math.min(box, (field * widthPct) / 100), xPct, scale);
          const where = `화면 ${field}px · 자리 ${xPct}% · 상자 ${Math.round(box)}px · ${scale}배`;
          assert.ok(left >= -ROUNDING_PX, `왼쪽이 잘린다: ${where} (${left.toFixed(1)})`);
          assert.ok(right <= field + ROUNDING_PX, `오른쪽이 잘린다: ${where} (${right.toFixed(1)})`);
        }
      }
    }
  }
}

test('단어 상자는 어느 자리에 태어나도 화면 안에 다 들어온다', () => {
  assertInside(maxWidthPct(WORD_BOX_FIT), [0.5, 0.8, 1]);
});

test('점수 표시는 가장 크게 부푼 순간에도 화면 안에 있다', () => {
  for (const file of ['pages/GamePage.tsx', 'components/battle/BattleGame.tsx']) {
    const popup = read(file).split('popups.map(').at(-1);
    const peak = Math.max(...popup.match(/scale: \[([^\]]+)\]/)[1].split(',').map(Number));
    assert.ok(peak > 1, `${file}: 부푸는 배율을 못 읽었다`);
    assertInside(maxWidthPct(POPUP_BOX_FIT), [0.6, 1, peak]);
  }
});

test('한 줄로 펴고, 줄은 띄어쓰기에서만 바꾼다', () => {
  assert.match(WORD_BOX_FIT, /\bw-max\b/);
  assert.match(POPUP_BOX_FIT, /\bw-max\b/);
  assert.match(WORD_TEXT_FIT, /\bbreak-keep\b/);
});

// 폰에서 자판이 올라오면 단어 사이가 상자 높이보다 좁아져 위아래로 겹친다 — 지금 쳐야 할 맨 아래 단어가 가려지면 안 된다
test('겹치면 먼저 나온 단어가 위에 보인다(나중에 나온 것부터 그린다)', () => {
  const spawned = Object.freeze(['먼저', '다음', '나중']);
  assert.deepEqual(olderOnTop(spawned), ['나중', '다음', '먼저']);
  assert.match(read('pages/GamePage.tsx'), /olderOnTop\(active\)\.map\(\(a\) =>/);
  assert.match(read('components/battle/BattleGame.tsx'), /olderOnTop\(eng\.active\)\.map\(\(a\) =>/);
});

// framer-motion 은 transform 을 인라인으로 쓴다 → 같은 요소에 단 Tailwind 의 -translate-* 는 조용히 사라진다(이번 문제의 원인)
test('게임 화면의 움직이는 요소에 Tailwind translate 클래스를 쓰지 않는다', () => {
  for (const file of ['pages/GamePage.tsx', 'components/battle/BattleGame.tsx']) {
    const tags = read(file).match(/<motion\.\w+[\s\S]*?\n\s*\/?>/g) ?? [];
    assert.ok(tags.length >= 2, `${file}: 움직이는 요소를 못 찾았다`);
    for (const tag of tags) assert.doesNotMatch(tag, /className=[^\n]*-?translate-[xy]-/, `${file}\n${tag}`);
  }
});

test('일반 게임과 배틀이 같은 규칙으로 단어와 점수 표시를 놓는다', () => {
  for (const file of ['pages/GamePage.tsx', 'components/battle/BattleGame.tsx']) {
    const source = read(file);
    assert.match(source, /\.\.\.fieldAnchor\(a\.x\)/, `${file}: 단어`);
    assert.match(source, /\.\.\.fieldAnchor\(p\.x\)/, `${file}: 점수 표시`);
    for (const name of ['WORD_BOX_FIT', 'POPUP_BOX_FIT']) {
      assert.match(source, new RegExp(`\\$\\{${name}\\}`), `${file}: ${name}`);
    }
    // 글자 규칙은 단어와 뜻풀이 둘 다에 — 뜻풀이를 한 줄로 묶어 두면 긴 뜻이 폰에서 다시 잘린다
    assert.match(source, /\$\{WORD_TEXT_FIT\}`\}>\{a\.word\.word\}</, `${file}: 단어 글자`);
    assert.match(source, /\$\{WORD_TEXT_FIT\}`\}>\s*\{p\.meaning\}/, `${file}: 뜻풀이 글자`);
  }
});
