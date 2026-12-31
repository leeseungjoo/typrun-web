// 밤 도시 배경 — 그림 목록과 파일이 맞는지, 유적 배경은 그대로인지, 가로등 빛이 가까울 때만 닿는지
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';

// 씬 파일끼리는 확장자 없이 서로 부른다(번들러 방식) — 노드가 찾을 수 있게 .ts 를 붙여 준다
registerHooks({
  resolve(specifier, context, next) {
    const isBare = specifier.startsWith('.') && !/\.\w+$/.test(specifier);
    return next(isBare ? `${specifier}.ts` : specifier, context);
  },
});
const { HEIST_CASTS, HEIST_MANIFEST, RELICS_MANIFEST } = await import('../src/components/game/heist/heistAssets.ts');
const { LANTERN_AT, lampLightAt } = await import('../src/components/game/heist/lampLight.ts');

const PUBLIC = new URL('../public', import.meta.url);
const fileOf = (path) => new URL(`${PUBLIC}${path}`);
const pathsOf = (m) => [
  ...Object.values(m.night ?? {}), m.sky, m.skyline, m.buildingStrip, m.hedge, m.ground?.src,
  ...m.buildings.map((b) => b.src), ...m.near.map((n) => n.src), ...m.loot,
].filter(Boolean);
const nameOf = (path) => path.split('/').pop();

test('배경 목록에 적힌 그림이 전부 있다', () => {
  for (const manifest of [HEIST_MANIFEST, RELICS_MANIFEST]) {
    const missing = pathsOf(manifest).filter((p) => !existsSync(fileOf(p)));
    assert.deepEqual(missing, []);
  }
});

test('밤 도시 그림은 다 합쳐도 700KB 를 넘지 않는다 — 학교 회선에서도 금방 뜨게', () => {
  const bytes = pathsOf(HEIST_MANIFEST).reduce((sum, p) => sum + statSync(fileOf(p)).size, 0);
  assert.ok(bytes < 700 * 1024, `${Math.round(bytes / 1024)}KB`);
});

test('유적 배경은 예전 그림 그대로고 도시 소품이 서 있지 않다', () => {
  assert.equal(RELICS_MANIFEST.night, null);
  assert.equal(RELICS_MANIFEST.sky, '/heist/bg/sky.webp');
  assert.equal(RELICS_MANIFEST.ground.src, '/heist/bg/ground.webp');
  assert.ok(pathsOf(RELICS_MANIFEST).every((p) => !p.startsWith('/heist/night/')));
  const props = RELICS_MANIFEST.near.map((n) => nameOf(n.src));
  assert.deepEqual(props, ['tree_round.webp', 'tree_lean.webp', 'tree_slim.webp', 'bush_wide.webp', 'bush_round.webp']);
});

test('수업 게임이 쓰는 탐험가만 유적을 달리고 나머지는 밤 도시를 달린다', () => {
  const relics = Object.entries(HEIST_CASTS).filter(([, c]) => c.scenery === 'relics').map(([name]) => name);
  assert.deepEqual(relics, ['explorer']);
});

test('가로등 빛은 바로 밑에서 가장 세고 멀어지면 닿지 않는다', () => {
  const U = 1000;
  const lamps = [{ x: 500, y: 300 }];
  assert.equal(lampLightAt(500, lamps, U), 1);
  assert.equal(lampLightAt(900, lamps, U), 0);
  assert.equal(lampLightAt(500, [], U), 0);
  const falling = [500, 560, 620, 680, 740].map((x) => lampLightAt(x, lamps, U));
  assert.deepEqual(falling, [...falling].sort((a, b) => b - a));
  assert.equal(lampLightAt(440, lamps, U), lampLightAt(560, lamps, U)); // 양쪽이 같다
  assert.equal(lampLightAt(500, [{ x: 100, y: 300 }, ...lamps], U), 1); // 여럿이면 가까운 쪽
});

test('등불 자리는 가로등 그림 안에 있다', () => {
  for (const v of Object.values(LANTERN_AT)) assert.ok(v > 0 && v < 1);
});
