// 가로등 불빛 — 등불 둘레의 번짐, 바닥으로 떨어지는 빛, 바닥에 고인 빛, 그리고 지나가는 캐릭터가 받는 빛의 세기.
// 벌어지는 빛은 한 번 구워 두고 크기만 바꿔 찍는다(둥근 번짐은 softSpot).
import { stampSpot } from './softSpot';

type Ctx = CanvasRenderingContext2D;

/** 화면에 보이는 등불 하나(CSS px) */
export interface Lantern { x: number; y: number }

/** 가로등 그림에서 등불이 있는 자리(그림 크기 대비) */
export const LANTERN_AT = { x: 0.766, y: 0.186 } as const;

const TONE = '255,190,104';
const BEAM_PX = { w: 160, h: 200 } as const;
const HALO = 0.15;        // 등불 번짐 반지름(U)
const CORE = 0.045;
const BEAM_W = 0.36;      // 바닥에 닿을 때의 폭(U)
const POOL = { rx: 0.21, ry: 0.03 } as const;
const REACH = 0.27;       // 캐릭터가 빛을 받는 거리(U)

let beam: HTMLCanvasElement | null = null;

/** 등불에서 바닥으로 벌어지는 빛 — 가장자리가 부드럽고 아래로 갈수록 옅다 */
function bakeBeam(): HTMLCanvasElement | null {
  const c = document.createElement('canvas');
  c.width = BEAM_PX.w;
  c.height = BEAM_PX.h;
  const g = c.getContext('2d');
  if (!g) return null;
  const [r, gg, b] = TONE.split(',').map(Number);
  const px = g.createImageData(BEAM_PX.w, BEAM_PX.h);
  for (let y = 0; y < BEAM_PX.h; y += 1) {
    const v = y / (BEAM_PX.h - 1);
    const halfW = 0.1 + 0.9 * v;
    const fall = (1 - v) ** 1.1 * 0.8 + 0.2 * (1 - v * 0.7);
    for (let x = 0; x < BEAM_PX.w; x += 1) {
      const u = Math.abs((x + 0.5) / BEAM_PX.w - 0.5) * 2;
      const side = Math.max(0, 1 - (u / halfW) ** 2) ** 1.5;
      px.data.set([r, gg, b, Math.round(255 * side * fall * Math.min(1, v / 0.04))], (y * BEAM_PX.w + x) * 4);
    }
  }
  g.putImageData(px, 0, 0);
  return c;
}

/** 등불과 떨어지는 빛 — 나무·소품 앞, 바닥과 캐릭터 뒤에 그린다 */
export function drawLampBeams(ctx: Ctx, lanterns: readonly Lantern[], U: number, gy: number): void {
  if (lanterns.length === 0) return;
  beam ??= bakeBeam();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const { x, y } of lanterns) {
    if (beam) {
      ctx.globalAlpha = 0.17;
      ctx.drawImage(beam, x - (BEAM_W * U) / 2, y, BEAM_W * U, gy - y + U * 0.01);
    }
    stampSpot(ctx, TONE, 'glow', x, y, HALO * U, HALO * U, 0.62);
    stampSpot(ctx, TONE, 'glow', x, y, CORE * U, CORE * U, 0.7);
  }
  ctx.restore();
}

/** 바닥에 고인 빛 — 바닥을 그린 다음, 캐릭터를 그리기 전에 */
export function drawLampPools(ctx: Ctx, lanterns: readonly Lantern[], U: number, gy: number): void {
  if (lanterns.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const { x } of lanterns) stampSpot(ctx, TONE, 'glow', x, gy + U * 0.012, POOL.rx * U, POOL.ry * U, 0.5);
  ctx.restore();
}

/** 캐릭터가 받는 빛(0~1) — 가까운 등불일수록 세다 */
export function lampLightAt(x: number, lanterns: readonly Lantern[], U: number): number {
  let light = 0;
  for (const lamp of lanterns) {
    const t = Math.max(0, 1 - Math.abs(x - lamp.x) / (REACH * U));
    light = Math.max(light, t * t * (3 - 2 * t));
  }
  return light;
}
