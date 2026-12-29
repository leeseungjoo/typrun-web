// 게임 입력칸 안내 문구 — `node --test scripts/inputHint.test.mjs`
// 휴대폰은 입력칸이 좁아 안내의 끝이 잘렸다(2026-12-29, 배틀은 절반만 보였다). 폰에서는 짧은 문구를 쓴다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PHONE_LAYOUT, inputHintKey } from '../src/lib/inputHint.ts';
import { ko } from '../src/i18n/locales/ko.ts';
import { en } from '../src/i18n/locales/en.ts';

const read = (file) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
const textOf = (dict, key) => key.split('.').reduce((node, part) => node?.[part], dict);
const DICTS = Object.entries({ ko, en });

// 폭 320px 휴대폰에서 크롬으로 잰 값 — 안내에 쓸 수 있는 폭과 글자 크기(px)
const ROOM_320 = { game: [173, 16.1], beginner: [173, 16.1], battle: [117, 19.2] };
const KINDS = Object.keys(ROOM_320);

/** 글자 폭 어림(em) — 실제보다 조금 넉넉하게 잡는다 */
const EM = [[/[가-힣]/, 0.87], [/ /, 0.23], [/[tfrlijI·.,]/, 0.38], [/[mwMW]/, 0.85], [/[A-Z+]/, 0.66], [/\d/, 0.6]];
const widthEm = (text) => [...text].reduce((sum, ch) => sum + (EM.find(([re]) => re.test(ch))?.[1] ?? 0.57), 0);

test('폭 어림이 크롬에서 잰 값과 맞는다', () => {
  const measured = [
    ['단어 입력 후 Enter · 1~5 키로 아이템 사용', 16.02, 268],
    ['Type the word + Enter · keys 1–5 to use items', 16.02, 332.9],
    ['단어 입력 후 Enter', 16.02, 120.1],
    ['Type the word + Enter', 16.02, 163.6],
    ['입력 후 Enter', 19.2, 104.8],
    ['Type + Enter', 19.2, 109.5],
  ];
  for (const [text, fontPx, px] of measured) {
    const guess = widthEm(text) * fontPx;
    assert.ok(guess >= px && guess < px * 1.08, `${text}: 어림 ${guess.toFixed(1)} · 실제 ${px}`);
  }
});

test('휴대폰이면 짧은 문구, 넓은 화면이면 원래 문구를 고른다', () => {
  for (const kind of KINDS) {
    for (const [lang, dict] of DICTS) {
      const full = textOf(dict, inputHintKey(kind, false));
      const phone = textOf(dict, inputHintKey(kind, true));
      assert.ok(full && phone, `${lang} ${kind}: 문구가 없다`);
      assert.ok(phone.length < full.length, `${lang} ${kind}: ${phone}`);
    }
  }
  assert.equal(ko.game.inputPlaceholder, '단어 입력 후 Enter · 1~5 키로 아이템 사용');
});

test('짧은 문구는 가장 좁은 휴대폰(320px)에도 다 들어간다', () => {
  for (const kind of KINDS) {
    const [room, fontPx] = ROOM_320[kind];
    for (const [lang, dict] of DICTS) {
      const text = textOf(dict, inputHintKey(kind, true));
      const need = widthEm(text) * fontPx;
      assert.ok(need <= room, `${lang} ${kind} "${text}": ${need.toFixed(0)}px > ${room}px`);
    }
  }
});

test('짧은 문구에는 번호 키 안내가 없다(휴대폰은 아이템 칸을 눌러 쓴다)', () => {
  for (const kind of KINDS) for (const [, dict] of DICTS) assert.doesNotMatch(textOf(dict, inputHintKey(kind, true)), /\d/);
});

test('휴대폰으로 보는 폭이 게임 화면의 좁은 배치와 같다', () => {
  const css = read('components/game/heist/heist.css');
  const narrow = css.slice(css.indexOf(`@media ${PHONE_LAYOUT} {`));
  assert.ok(css.includes(`@media ${PHONE_LAYOUT} {`), PHONE_LAYOUT);
  assert.match(narrow.slice(0, narrow.indexOf('\n}')), /\.heist-inputbar-label \{ display: none; \}/);
});

test('일반 게임과 배틀이 같은 규칙으로 안내를 고른다', () => {
  assert.match(read('pages/GamePage.tsx'), /useInputHint\(isSuperBeginner \? 'beginner' : 'game'\)/);
  assert.match(read('components/battle/BattleGame.tsx'), /useInputHint\('battle'\)/);
  for (const file of ['pages/GamePage.tsx', 'components/battle/BattleGame.tsx']) {
    assert.match(read(file), /placeholder=\{inputHint\}/, file);
    assert.doesNotMatch(read(file), /t\('(game|battle)\.inputPlaceholder/, file);
  }
});
