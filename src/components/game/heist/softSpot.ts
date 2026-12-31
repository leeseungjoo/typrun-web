// 가장자리가 부드러운 둥근 점 — 등불 번짐·빛가루·발밑 그림자·먼지가 같이 쓴다.
// 색마다 한 번만 구워 두고 크기를 바꿔 찍는다(매 프레임 그라데이션을 만들지 않게).
type Ctx = CanvasRenderingContext2D;

/** glow = 가운데만 밝고 넓게 번진다(빛) · blob = 가운데가 고르고 끝만 풀린다(그림자·먼지) */
export type SpotShape = 'glow' | 'blob';

const SPOT_PX = 128;
const FALLOFF: Record<SpotShape, readonly (readonly [number, number])[]> = {
  glow: [[0, 1], [0.25, 0.46], [0.55, 0.13], [1, 0]],
  blob: [[0, 1], [0.45, 0.8], [0.75, 0.3], [1, 0]],
};

const cache = new Map<string, HTMLCanvasElement | null>();

function bake(rgb: string, shape: SpotShape): HTMLCanvasElement | null {
  const c = document.createElement('canvas');
  c.width = SPOT_PX;
  c.height = SPOT_PX;
  const g = c.getContext('2d');
  if (!g) return null;
  const half = SPOT_PX / 2;
  const fill = g.createRadialGradient(half, half, 0, half, half, half);
  for (const [at, alpha] of FALLOFF[shape]) fill.addColorStop(at, `rgba(${rgb},${alpha})`);
  g.fillStyle = fill;
  g.fillRect(0, 0, SPOT_PX, SPOT_PX);
  return c;
}

/** (x, y)를 가운데로 반지름 rx·ry 의 점을 찍는다. rgb 는 '255,190,104' 꼴. globalAlpha 를 바꿔 두므로 부르는 쪽이 되돌린다 */
export function stampSpot(ctx: Ctx, rgb: string, shape: SpotShape, x: number, y: number, rx: number, ry: number, alpha: number): void {
  const key = `${shape}|${rgb}`;
  let img = cache.get(key);
  if (img === undefined) {
    img = bake(rgb, shape);
    cache.set(key, img);
  }
  if (!img) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, x - rx, y - ry, rx * 2, ry * 2);
}
