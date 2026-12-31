// 밤공기에 떠다니는 것들 — 꽃잎, 가로등 둘레의 빛가루, 이따금 스치는 별똥별. 전부 시각과 거리만으로 그린다(상태 없음).
// 떨어지는 단어를 가리지 않게 작고 옅게 둔다.
import { grain } from './grain';
import { stampSpot } from './softSpot';
import type { SceneFrame } from './nightSky';

type Ctx = CanvasRenderingContext2D;

const PETALS = 18;
const MOTES = 16;
const METEOR_EVERY_MS = 9000;
const METEOR_MS = 720;
const PETAL_TONES = ['#F7D6EA', '#E9A9CF', '#D690C2'] as const; // 달빛 아래의 분홍 — 낮의 흰 분홍을 그대로 쓰면 밤에 떠 보인다
const MOTE_TONE = '255,206,128';

/** 꽃잎 — 앞쪽일수록 크고 빠르다. 캐릭터보다 앞에 그린다 */
export function drawPetals(ctx: Ctx, f: SceneFrame, now: number, dist: number): void {
  const span = f.W * 1.12;
  for (let i = 0; i < PETALS; i += 1) {
    const near = 0.4 + 0.6 * grain(i, 41);
    const x = span - (((now / 1000) * f.U * 0.05 * near + dist * f.U * 0.16 * near + grain(i, 42) * span) % span) - f.W * 0.06;
    const y = f.gy * (0.16 + 0.82 * grain(i, 43)) + Math.sin(now / (900 + 500 * grain(i, 44)) + i) * f.U * 0.03;
    const r = f.U * 0.0098 * near;
    const flip = Math.sin(now / (420 + 260 * grain(i, 45)) + i * 2.2);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(now / 1600 + i);
    ctx.scale(1, 0.35 + 0.65 * Math.abs(flip));
    ctx.globalAlpha = 0.42 + 0.42 * near;
    ctx.fillStyle = PETAL_TONES[i % 3 === 0 ? 0 : flip > 0 ? 1 : 2];
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.quadraticCurveTo(-r * 0.2, -r * 1.15, r, -r * 0.18);
    ctx.quadraticCurveTo(r * 0.72, 0, r, r * 0.18);
    ctx.quadraticCurveTo(-r * 0.2, r * 1.15, -r, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/** 빛가루 — 거리 높이에서 느리게 떠오르며 깜빡인다. 캐릭터보다 뒤에 그린다 */
export function drawMotes(ctx: Ctx, f: SceneFrame, now: number, dist: number): void {
  const span = f.W * 1.1;
  for (let i = 0; i < MOTES; i += 1) {
    const near = 0.35 + 0.65 * grain(i, 51);
    const x = span - ((dist * f.U * 0.4 * near + (now / 1000) * f.U * 0.012 + grain(i, 52) * span) % span) - f.W * 0.05;
    const y = f.gy - f.U * (0.03 + 0.4 * grain(i, 53) ** 1.4) + Math.sin(now / (900 + 900 * grain(i, 54)) + i * 1.7) * f.U * 0.02;
    const blink = 0.5 + 0.5 * Math.sin(now / (520 + 700 * grain(i, 55)) + i * 2.9);
    const r = f.U * 0.011 * near;
    stampSpot(ctx, MOTE_TONE, 'glow', x, y, r, r, 0.15 + 0.7 * blink);
  }
  ctx.globalAlpha = 1;
}

/** 별똥별 — 아홉 초쯤에 하나, 하늘 위쪽을 비스듬히 스친다. 먼 배경보다 뒤에 그린다 */
export function drawMeteor(ctx: Ctx, f: SceneFrame, now: number): void {
  const n = Math.floor(now / METEOR_EVERY_MS);
  const t = (now - n * METEOR_EVERY_MS - grain(n, 31) * (METEOR_EVERY_MS - METEOR_MS)) / METEOR_MS;
  if (t <= 0 || t >= 1) return;
  const len = f.U * 0.2;
  const x = f.W * (0.3 + 0.62 * grain(n, 32)) - f.U * 0.4 * t;
  const y = f.gy * (0.2 + 0.18 * grain(n, 33)) + f.U * 0.15 * t;
  const line = ctx.createLinearGradient(x, y, x + len, y - len * 0.37);
  const glow = Math.sin(t * Math.PI) * 0.85;
  line.addColorStop(0, `rgba(255,255,255,${glow.toFixed(3)})`);
  line.addColorStop(1, 'rgba(180,196,255,0)');
  ctx.strokeStyle = line;
  ctx.lineWidth = Math.max(1.2, f.U * 0.0019);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + len, y - len * 0.37);
  ctx.stroke();
}
