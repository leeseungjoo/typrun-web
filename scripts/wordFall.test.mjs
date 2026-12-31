// 단어를 그리는 자리 — 놓치는 순간 입력 판 윗변에 닿는지, 이어 나오는 단어가 겹치지 않는지
import test from 'node:test';
import assert from 'node:assert/strict';
import { MISS_Y, X_RANGE, X_RANGE_PHONE, fallLeft, fallPathOf, fallPlace, fallTransform, groundSlotOf, spreadX } from '../src/lib/wordFall.ts';

const PC = { top: 7.5, floor: 78.6 };
const PHONE = { top: 20.2, floor: 77.5 };
/** 높이 h(%)인 칸의 윗변과 아랫변 */
const edges = (y, path, h) => {
  const { top, lift } = fallPlace(y, path);
  return { upper: top - (h * lift) / 100, lower: top - (h * lift) / 100 + h };
};
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test('태어날 때는 규칙과 같은 자리, 놓치는 순간 아랫변이 입력 판 윗변에 닿는다 — 한 줄이든 세 줄이든', () => {
  for (const path of [PC, PHONE]) {
    for (const h of [5, 11, 27]) {
      near(edges(path.top, path, h).upper, path.top);
      near(edges(MISS_Y, path, h).lower, path.floor);
    }
  }
});

test('처음부터 끝까지 같은 비율로 내려온다(끝에서만 느려지지 않는다)', () => {
  const step = (from) => edges(from + 10, PC, 5).upper - edges(from, PC, 5).upper;
  near(step(10), step(80));
  assert.ok(step(10) > 0);
});

test('입력 판보다 아래로 내려가거나 위로 되돌아가지 않는다', () => {
  near(edges(140, PC, 5).lower, PC.floor);
  near(edges(0, PC, 5).upper, PC.top);
  const squashed = { top: 40, floor: 30 }; // 아주 낮은 창 — 입력 판이 시작 자리보다 위
  assert.ok(fallPlace(MISS_Y, squashed).top >= squashed.top);
});

/** transform 문자열을 브라우저처럼 셈한다 — 칸 폭 w · 높이 h(px)인 칸의 왼쪽과 윗변(px) */
const boxOf = (x, y, path, stage, w, h) => {
  const [, xPct, topPx, lift] = fallTransform(x, y, path, stage.h).match(/^translate3d\(([-\d.]+)%, calc\(([-\d.]+)px - ([-\d.]+)%\), 0\)$/).map(Number);
  return { left: (parseFloat(fallLeft(x)) / 100) * stage.w + (xPct / 100) * w, top: topPx - (lift / 100) * h };
};

test('transform 으로 옮겨도 자리는 같다 — 시작은 윗변, 놓치는 순간은 아랫변', () => {
  const stage = { w: 1920, h: 1080 };
  const start = boxOf(30, PC.top, PC, stage, 200, 52);
  assert.ok(Math.abs(start.top - 81) < 0.02, String(start.top));
  assert.ok(Math.abs(boxOf(30, MISS_Y, PC, stage, 200, 52).top + 52 - 848.88) < 0.02);
});

test('떨어지는 단어 칸은 어느 가로 자리에서도 화면 밖으로 나가지 않는다', () => {
  for (const w of [320, 390, 1920]) {
    for (let x = X_RANGE_PHONE.min; x <= X_RANGE_PHONE.min + X_RANGE_PHONE.span; x += 1) {
      for (const box of [60, w * 0.5, w * 0.94]) {
        const { left } = boxOf(x, 50, PHONE, { w, h: 844 }, box, 46);
        assert.ok(left >= -0.01 && left + box <= w + 0.01, `화면 ${w} · 자리 ${x} · 칸 ${box}`);
      }
    }
  }
});

test('보통 화면에서는 입력 판 윗변이 곧 놓침 선이고, 단어는 판보다 앞에 그린다', () => {
  assert.deepEqual(fallPathOf(7.5, 78.6, 1080), { top: 7.5, floor: 78.6, isBehindPanel: false });
  assert.deepEqual(fallPathOf(20.2, 77.5, 480), { top: 20.2, floor: 77.5, isBehindPanel: false }); // 자판이 올라온 폰
});

test('판이 시작 자리까지 올라온 아주 낮은 창에서도 단어는 아래로 내려간다', () => {
  for (const [top, panelTop, stagePx] of [[56, 45, 200], [32, 40, 250], [60, 60, 180]]) {
    const path = fallPathOf(top, panelTop, stagePx);
    assert.ok(path.isBehindPanel, '판을 지나 내려가는 단어가 치고 있는 글자를 가리면 안 된다');
    const boxPct = (52 / stagePx) * 100;
    let last = -Infinity;
    for (let y = top; y <= MISS_Y; y += 5) {
      const { upper } = edges(y, path, boxPct);
      assert.ok(upper > last, `${stagePx}px 창에서 멈추거나 올라간다`);
      last = upper;
    }
  }
});

test('발은 입력 판 윗변에서 콤보 숫자 자리만큼 위에 있다', () => {
  assert.deepEqual(groundSlotOf(78.6, 1080, 0.775), { ground: 0.74, gapPx: 50, panelTop: 78.6 });
  assert.equal(groundSlotOf(78.59, 640, 0.775).ground, 0.74); // 노트북도 같은 구도
  assert.equal(groundSlotOf(86.6, 844, 0.775).ground, 0.775); // 세로로 선 폰은 이미 넉넉하다
  for (const [panelTop, stagePx] of [[76.5, 480], [70, 380], [70.5, 390]]) { // 자판이 올라온 폰 · 눕힌 폰
    const { ground, gapPx } = groundSlotOf(panelTop, stagePx, 0.775);
    assert.ok(gapPx >= 27, `${stagePx}px 화면의 콤보 자리 ${gapPx}px`);
    assert.ok(ground < panelTop / 100 && ground >= 0.5);
  }
});

test('판이 위까지 올라온 아주 낮은 창에서도 땅은 화면 절반 아래에 있다', () => {
  assert.deepEqual(groundSlotOf(45, 200, 0.775), { ground: 0.5, gapPx: 0, panelTop: 45 });
});

test('첫 단어는 뽑은 자리 그대로', () => {
  assert.equal(spreadX(0.25, []), 30);
  assert.equal(spreadX(0, [], X_RANGE_PHONE), 3);
});

test('같은 줄기로 이어 떨어지지 않는다', () => {
  for (const range of [X_RANGE, X_RANGE_PHONE]) {
    const last = range.min + range.span / 2;
    for (let roll = 0; roll < 1; roll += 0.01) {
      const x = spreadX(roll, [last], range);
      assert.ok(Math.abs(x - last) >= range.span * 0.4, `roll ${roll} → ${x}`);
    }
  }
});

test('폰에서 이어 나오는 셋은 서로 떨어진다', () => {
  let recent = [];
  for (let i = 0; i < 300; i += 1) {
    const x = spreadX((i * 0.377) % 1, recent, X_RANGE_PHONE);
    for (const near of recent.slice(0, 2)) assert.ok(Math.abs(x - near) >= 20, `${x} 와 ${near}`);
    recent = [x, ...recent].slice(0, 6);
  }
});

test('범위 안에 머물고, 같은 입력이면 늘 같은 자리', () => {
  let recent = [];
  for (let i = 0; i < 300; i += 1) {
    const roll = (i * 0.471) % 1;
    const x = spreadX(roll, recent);
    assert.ok(x >= 10 && x <= 90, String(x));
    assert.equal(x, spreadX(roll, recent));
    recent = [x, ...recent].slice(0, 6);
  }
});
