// 배틀 화면의 짜임 — `node --test scripts/battleLayout.test.mjs`
// 단어 자리를 위 60px · 아래 150px 로 못 박아 두어, 폰에서 하트가 여러 줄로 꺾이면 표시줄이 단어를 덮었다(2026-12-29, 많게는 170px).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (file) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
const battle = read('components/battle/BattleGame.tsx');

test('단어 자리는 위아래 표시줄 사이의 남는 자리다(높이를 못 박지 않는다)', () => {
  // justify-end: 자리가 모자라면(가로로 눕힌 폰 + 자판) 위쪽이 잘리고 입력칸은 남는다
  assert.match(battle, /className="fixed inset-x-0 [^"]*\bflex flex-col justify-end"/, '세로로 쌓는 껍데기');
  assert.match(battle, /className="relative flex-1 min-h-0 overflow-hidden"/, '남는 자리를 쓰는 단어 칸');
  assert.doesNotMatch(battle, /top-\[60px\]|bottom: 150/);
});

test('자판이 올라오면 일반 게임처럼 보이는 영역에 맞춘다', () => {
  for (const source of [battle, read('pages/GamePage.tsx')]) {
    assert.match(source, /style=\{\{ top: vvBox\?\.top \?\? 0, height: vvBox \? vvBox\.height : '100dvh' \}\}/);
  }
});

test('판 도중에 생기는 줄은 단어 자리를 밀지 않는다', () => {
  const effects = battle.slice(battle.indexOf('활성 효과 + 방어막'), battle.indexOf('아이템 가이드'));
  assert.match(effects, /className="absolute bottom-full /);
  // 상대가 치는 단어는 길이가 계속 바뀐다 — 두 줄이 되면 표시줄이 커져 단어 자리가 출렁인다
  assert.match(battle, /className=\{`min-w-0 truncate [^`]*opp\.typingWord/);
});
