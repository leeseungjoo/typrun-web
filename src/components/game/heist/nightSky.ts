// 밤 도시의 먼 배경 — 하늘(별·초승달·보랏빛 지평선), 흘러가는 구름, 성 언덕과 시계탑, 옛 마을 지붕.
// 별과 달은 예전 하늘 그림에서 그대로 떼어 온 것이라 같은 자리에 뜬다. 구름·성·마을은 밤 사진을 이 사이트의 색으로 물들인 것이다.
// 하늘은 창 크기가 정해질 때 한 장으로 구워 두고 매 프레임에는 찍기만 한다(느린 학교 PC 대비). 먼 배경의 안개는 그림 파일에 입혀 뒀다.
import { grain } from './grain';
import { mulberry32 } from '../../../lib/rng';
import { drawTile } from './heistFx';
import type { NightImages, Picture } from './heistAssets';
import type { Star } from './heistPainters';

type Ctx = CanvasRenderingContext2D;

/** 씬이 놓인 자리(CSS px). U = 크기·거리 단위, gy = 발이 닿는 선 */
export interface SceneFrame { W: number; H: number; U: number; gy: number; dpr: number }

// 예전 하늘 그림의 세로 색표. 아래쪽 보랏빛은 바닥 뒤에 가려 보이지 않던 것을 지평선까지 끌어올렸다
const SKY_STOPS: readonly (readonly [number, string])[] = [
  [0, '#01030a'], [0.083, '#00040c'], [0.167, '#010410'], [0.25, '#030615'], [0.333, '#05081b'], [0.417, '#070a22'],
  [0.5, '#0a0c2b'], [0.583, '#0d0e34'], [0.667, '#10113d'], [0.75, '#151346'], [0.833, '#1b1850'], [0.917, '#2f1e54'], [1, '#572f52'],
];
const SKY_END = 0.12; // 색표가 끝나는 자리 — 발 선 위(U)

// 예전 하늘 그림(1672×941)에서 별·달이 있던 자리. 그림을 화면 세로 14% 만큼 내려 그리던 것도 같다
const ART = { w: 1672, h: 941, starsH: 600, top: 0.14 } as const;
const MOON = { x: 1360, w: 304, h: 264, cx: 1512, cy: 112 } as const;
const MOON_MAX_X = 0.83; // 좁은 화면(폰)에서는 달이 화면 밖으로 나가지 않게 이 자리까지만

// 지평선의 옅은 보랏빛 안개(U, 발 선 기준). 먼 배경 그림에 입힌 안개와 같은 값이다
const HAZE = { rgb: '58,42,112', from: 0.377, to: 0.108, max: 0.6, power: 1.3, steps: 6 } as const;

/** 먼 배경 띠 — h = 키, sink = 발 선 아래로 묻는 깊이, speed = 바닥 대비 빠르기, start = 처음 보이는 자리(모두 U) */
const CASTLE = { h: 0.7496, sink: 0.0857, speed: 0.045, start: 0.42 } as const;
const TOWN = { h: 0.5296, sink: 0.0398, speed: 0.12, start: 0.9 } as const;
// 구름 — over = 하늘 높이 대비 키. 세로로 긴 화면(폰)에서는 maxH 까지만 커진다(위쪽은 별이 뜬 까만 하늘로 남는다). drift = 바람(U/초)
const CLOUD = { bottom: 0.139, over: 1.076, maxH: 1.15, speed: 0.012, drift: 0.004, start: 0.2 } as const;

const FAINT_STARS_PER_PX = 1 / 5200;
const NOISE_SIZE = 128;
const NOISE_SEED = 20261231;
const NOISE_ALPHA = 5; // 255 가운데 — 눈에 띄지 않고 계단만 없앤다

/** 하늘에서 반짝이는 별 — 작은 별은 둥글게, 큰 별은 하늘 그림의 별처럼 네 갈래로 */
export function drawTwinkles(ctx: Ctx, { W, H, U }: SceneFrame, stars: readonly Star[], now: number, isStill: boolean): void {
  ctx.fillStyle = '#F4F1FF';
  for (const s of stars) {
    ctx.globalAlpha = isStill ? 0.7 : 0.25 + 0.75 * (0.5 + 0.5 * Math.sin((now / 1000) * s.rate + s.phase));
    const x = s.x * W;
    const y = s.y * H;
    ctx.beginPath();
    if (s.r > 2) {
      const r = Math.max(U * 0.008, 5);
      ctx.moveTo(x - r, y);
      ctx.quadraticCurveTo(x, y, x, y - r * 1.25);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.quadraticCurveTo(x, y, x, y + r * 1.25);
      ctx.quadraticCurveTo(x, y, x - r, y);
    } else {
      ctx.arc(x, y, s.r * 0.75, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export interface NightSky {
  /** 하늘 한 장을 굽는다 — 창 크기나 그림이 바뀔 때만 부른다 */
  bake(frame: SceneFrame, images: NightImages): void;
  drawSky(ctx: Ctx, frame: SceneFrame): void;
  /** 구름 → 성 언덕 → 옛 마을. dist = 달려온 거리(U) */
  drawFar(ctx: Ctx, frame: SceneFrame, images: NightImages, now: number, dist: number): void;
}

/** 어두운 그라데이션에 생기는 계단 무늬를 없애는 아주 옅은 알갱이 */
function noiseTile(): HTMLCanvasElement | null {
  const c = document.createElement('canvas');
  c.width = NOISE_SIZE;
  c.height = NOISE_SIZE;
  const g = c.getContext('2d');
  if (!g) return null;
  const px = g.createImageData(NOISE_SIZE, NOISE_SIZE);
  const random = mulberry32(NOISE_SEED);
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i += 1) {
    const tone = random() > 0.5 ? 220 : 0;
    px.data.set([tone, tone, tone, Math.round(NOISE_ALPHA * random())], i * 4);
  }
  g.putImageData(px, 0, 0);
  return c;
}

function paintFaintStars(g: Ctx, W: number, bottom: number): void {
  const count = Math.round(W * bottom * FAINT_STARS_PER_PX);
  g.fillStyle = '#DDE3FF';
  for (let i = 0; i < count; i += 1) {
    const y = grain(i, 12) ** 1.2 * bottom;
    g.globalAlpha = (0.1 + 0.42 * grain(i, 13) ** 3) * (1 - (y / bottom) ** 2);
    const r = 0.8 + 0.9 * grain(i, 14) ** 4;
    g.fillRect(grain(i, 11) * W, y, r, r);
  }
  g.globalAlpha = 1;
}

function paintMoon(g: Ctx, { W, U, gy }: SceneFrame, img: Picture, left: number, top: number, s: number): void {
  const cx = Math.min(left + MOON.cx * s, W * MOON_MAX_X);
  const cy = top + MOON.cy * s;
  const glow = g.createRadialGradient(cx, cy, 0, cx, cy, U * 0.42);
  glow.addColorStop(0, 'rgba(159,166,232,0.22)');
  glow.addColorStop(0.3, 'rgba(150,156,226,0.10)');
  glow.addColorStop(1, 'rgba(140,146,220,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, gy);
  g.drawImage(img, cx - (MOON.cx - MOON.x) * s, top, MOON.w * s, MOON.h * s);
}

function paintHaze(g: Ctx, { W, U, gy }: SceneFrame): void {
  const from = gy - U * HAZE.from;
  const to = gy - U * HAZE.to;
  const haze = g.createLinearGradient(0, from, 0, to);
  for (let i = 0; i <= HAZE.steps; i += 1) {
    const t = i / HAZE.steps;
    haze.addColorStop(t, `rgba(${HAZE.rgb},${(HAZE.max * t ** HAZE.power).toFixed(3)})`);
  }
  g.fillStyle = haze;
  g.fillRect(0, from, W, gy - from + 1);
}

function paintSky(f: SceneFrame, images: NightImages): HTMLCanvasElement | null {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(f.W * f.dpr));
  c.height = Math.max(1, Math.ceil((f.gy + 1) * f.dpr));
  const g = c.getContext('2d');
  if (!g) return null;
  g.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, f.gy - f.U * SKY_END);
  for (const [at, color] of SKY_STOPS) sky.addColorStop(at, color);
  g.fillStyle = sky;
  g.fillRect(0, 0, f.W, f.gy + 1);
  paintFaintStars(g, f.W, f.gy * 0.62);
  const top = f.H * ART.top;
  const s = Math.max(f.W / ART.w, (f.gy - top) / ART.h);
  const left = (f.W - ART.w * s) / 2;
  g.drawImage(images.stars, left, top, ART.w * s, ART.starsH * s);
  paintMoon(g, f, images.moon, left, top, s);
  paintHaze(g, f);
  const noise = noiseTile();
  const grainFill = noise ? g.createPattern(noise, 'repeat') : null;
  if (grainFill) {
    g.fillStyle = grainFill;
    g.fillRect(0, 0, f.W, f.gy + 1);
  }
  return c;
}

// 최근에 구운 하늘 — 출발 전 화면에서 게임 화면으로 넘어갈 때처럼 같은 크기의 씬이 새로 뜨면 다시 굽지 않는다
const KEEP_SKIES = 2;
let recentSkies: readonly { size: string; stars: Picture; canvas: HTMLCanvasElement }[] = [];

function bakeSky(f: SceneFrame, images: NightImages): HTMLCanvasElement | null {
  const size = [f.W, f.H, f.gy, f.dpr].join('|');
  const hit = recentSkies.find((s) => s.size === size && s.stars === images.stars);
  if (hit) return hit.canvas;
  const canvas = paintSky(f, images);
  if (canvas) recentSkies = [{ size, stars: images.stars, canvas }, ...recentSkies].slice(0, KEEP_SKIES);
  return canvas;
}

/** 반투명 구름을 이어 붙인다 — 장마다 픽셀 열을 정수로 갈라, 겹친 줄이 두 번 진해지거나 틈이 비지 않게 한다 */
function drawClouds(ctx: Ctx, f: SceneFrame, img: Picture, offset: number): void {
  const bottom = f.gy - f.U * CLOUD.bottom;
  const h = Math.min(bottom * CLOUD.over, f.U * CLOUD.maxH);
  const w = img.width * (h / img.height);
  const edge = (i: number): number => Math.round((i * w - offset) * f.dpr) / f.dpr;
  for (let i = Math.floor(offset / w); edge(i) < f.W; i += 1) {
    ctx.drawImage(img, edge(i), bottom - h, edge(i + 1) - edge(i), h);
  }
}

export function createNightSky(): NightSky {
  let baked: HTMLCanvasElement | null = null;
  return {
    bake(frame, images) {
      baked = frame.W > 0 && frame.H > 0 ? bakeSky(frame, images) : null;
    },
    drawSky(ctx, { W, gy, dpr }) {
      if (baked) {
        const w = baked.width / dpr;
        const h = baked.height / dpr;
        // 창 크기가 막 바뀌었으면 다시 구울 때까지 늘여서 메운다. 크기가 맞으면 제 크기 그대로 — 조금이라도 늘이면 별이 흐려진다
        const isFit = Math.abs(w - W) < 1 && Math.abs(h - gy - 1) < 1;
        ctx.drawImage(baked, 0, 0, isFit ? w : W, isFit ? h : gy + 1);
        return;
      }
      ctx.fillStyle = SKY_STOPS[SKY_STOPS.length - 4][1];
      ctx.fillRect(0, 0, W, gy);
    },
    drawFar(ctx, frame, images, now, dist) {
      const { W, U, gy } = frame;
      drawClouds(ctx, frame, images.clouds, (CLOUD.start + dist * CLOUD.speed + (now / 1000) * CLOUD.drift) * U);
      drawTile(ctx, images.castle, (CASTLE.start + dist * CASTLE.speed) * U, gy + CASTLE.sink * U, CASTLE.h * U, W, false);
      drawTile(ctx, images.town, (TOWN.start + dist * TOWN.speed) * U, gy + TOWN.sink * U, TOWN.h * U, W, false);
    },
  };
}
