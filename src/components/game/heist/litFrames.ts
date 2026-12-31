// 캐릭터 그림에 밤거리의 빛을 입힌다 — 그림(모양·색)은 그대로 두고, 달빛 받은 오른쪽 윗변과 왼쪽 아래의 그늘,
// 그리고 가로등 밑을 지날 때 덧그릴 따뜻한 빛을 따로 구워 둔다. 그림을 받을 때 한 쌍에 한 번만 굽는다(heistAssets.ts).
import type { LoadedFrames, Picture } from './heistAssets';

/** night = 평소에 그리는 그림, warm = 가로등 밑에서 그 위에 덧그리는 빛(투명 바탕) */
export interface LitFrame { night: HTMLCanvasElement; warm: HTMLCanvasElement }
export interface LitFrames { run: LitFrame[]; jump: LitFrame[]; trip: LitFrame[] }

const SHADE = 'rgba(8,10,44,0.36)';
const MOON_RIM = '#B7C3FF';
const LAMP = { edge: 'rgba(255,196,112,0.62)', body: 'rgba(255,176,88,0.20)' } as const;
const RIM_AT = 0.016; // 테두리 빛의 두께(그림 키 대비)

function blank(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  return g ? [c, g] : null;
}

/** 빛이 오는 쪽(dx, dy)의 가장자리만 남긴 테두리 */
function rimOf(img: Picture, color: string, dx: number, dy: number): HTMLCanvasElement | null {
  const made = blank(img.width, img.height);
  if (!made) return null;
  const [c, g] = made;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-out';
  // 조금씩 다른 거리로 여러 번 깎아 안쪽이 부드럽게 사라지게 한다
  for (const [k, a] of [[0.35, 0.3], [0.7, 0.45], [1, 0.6], [1.5, 0.8], [2.2, 1]] as const) {
    g.globalAlpha = a;
    g.drawImage(img, -dx * k, -dy * k);
  }
  return c;
}

function lightOne(img: Picture): LitFrame | null {
  const night = blank(img.width, img.height);
  const warm = blank(img.width, img.height);
  if (!night || !warm) return null;
  const { width: w, height: h } = img;
  const d = Math.max(1.5, h * RIM_AT);

  const [nc, ng] = night;
  ng.drawImage(img, 0, 0);
  ng.globalCompositeOperation = 'source-atop';
  const shade = ng.createLinearGradient(w * 0.72, h * 0.12, w * 0.3, h);
  shade.addColorStop(0, 'rgba(8,10,44,0)');
  shade.addColorStop(0.45, 'rgba(8,10,44,0.06)');
  shade.addColorStop(1, SHADE);
  ng.fillStyle = shade;
  ng.fillRect(0, 0, w, h);
  const moon = rimOf(img, MOON_RIM, d, -d * 0.8);
  if (moon) {
    ng.globalAlpha = 0.55;
    ng.drawImage(moon, 0, 0);
  }

  const [wc, wg] = warm;
  wg.drawImage(img, 0, 0);
  wg.globalCompositeOperation = 'source-in';
  const glow = wg.createLinearGradient(0, 0, 0, h);
  glow.addColorStop(0, LAMP.body);
  glow.addColorStop(0.75, 'rgba(255,176,88,0.03)');
  glow.addColorStop(1, 'rgba(255,176,88,0)');
  wg.fillStyle = glow;
  wg.fillRect(0, 0, w, h);
  const top = rimOf(img, LAMP.edge, 0, -d * 1.3);
  if (top) {
    wg.globalCompositeOperation = 'source-over';
    wg.drawImage(top, 0, 0);
  }
  return { night: nc, warm: wc };
}

const nextTask = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * 한 캐릭터의 모든 자세를 미리 굽는다. 한 장마다 쉬어 가며 굽는다 — 한꺼번에 하면 화면이 뜰 때 0.1~0.7초 멈춘다(2026-12-31 실측).
 * 캔버스를 못 만드는 브라우저면 null — 그리는 쪽이 원래 그림을 그린다.
 */
export async function bakeLitFrames(frames: LoadedFrames): Promise<LitFrames | null> {
  const lit: LitFrames = { run: [], jump: [], trip: [] };
  for (const pose of ['run', 'jump', 'trip'] as const) {
    for (const img of frames[pose]) {
      const one = lightOne(img);
      if (!one) return null;
      lit[pose].push(one);
      await nextTask();
    }
  }
  return lit;
}
