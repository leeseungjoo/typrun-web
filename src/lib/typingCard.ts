// 타수 인증 카드를 그림(PNG)으로 그린다. 글자는 typingCardModel.ts 가 정한다.
// 그림 자료 없이 글자와 선만으로 그린다(캐릭터·삽화를 넣지 않는다 — 그림은 사장이 따로 만든다).
import type { CardModel } from './typingCardModel';

/** 4:5 — 인스타 피드에 그대로 올릴 수 있는 크기 */
export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

const AMBER = '#FFB020';
const INK_TOP = '#0B1026';
const INK_BOTTOM = '#1A2154';
const DISPLAY_FONT = 'Bangers';
const TEXT_FONT = "'Nanum Gothic', 'Malgun Gothic', system-ui, sans-serif";
const FONT_WAIT_MS = 2500;

const display = (px: number) => `400 ${px}px ${DISPLAY_FONT}, ${TEXT_FONT}`;
const text = (px: number, weight = 800) => `${weight} ${px}px ${TEXT_FONT}`;

/** 카드에 쓰는 글꼴이 준비될 때까지 기다린다(오래 걸리면 기본 글꼴로 그린다). */
async function waitForFonts(sample: string): Promise<void> {
  if (!document.fonts?.load) return;
  const loads = Promise.all([
    document.fonts.load(display(100), 'TYPRUN0123456789'),
    document.fonts.load(text(40, 800), sample),
    document.fonts.load(text(40, 700), sample),
  ]);
  const timeout = new Promise<void>((resolve) => { window.setTimeout(resolve, FONT_WAIT_MS); });
  try {
    await Promise.race([loads, timeout]);
  } catch {
    /* 글꼴을 못 받아도 카드는 그린다 */
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** 폭에 맞을 때까지 글자를 줄인다. 가장 작은 크기로도 넘치면 끝을 … 로 자른다. */
function fitText(ctx: CanvasRenderingContext2D, value: string, maxWidth: number, sizes: readonly number[], font: (px: number) => string): string {
  for (const px of sizes) {
    ctx.font = font(px);
    if (ctx.measureText(value).width <= maxWidth) return value;
  }
  let cut = value;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut}…`;
}

function drawBackground(ctx: CanvasRenderingContext2D): void {
  const sky = ctx.createLinearGradient(0, 0, 0, CARD_HEIGHT);
  sky.addColorStop(0, INK_TOP);
  sky.addColorStop(1, INK_BOTTOM);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // 숫자 뒤의 은은한 빛
  const glow = ctx.createRadialGradient(CARD_WIDTH / 2, 600, 40, CARD_WIDTH / 2, 600, 560);
  glow.addColorStop(0, 'rgba(255, 176, 32, 0.20)');
  glow.addColorStop(1, 'rgba(255, 176, 32, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // 증서 테두리 — 굵은 선 하나, 안쪽에 가는 선 하나
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 6;
  roundRect(ctx, 36, 36, CARD_WIDTH - 72, CARD_HEIGHT - 72, 36);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 176, 32, 0.45)';
  ctx.lineWidth = 2;
  roundRect(ctx, 56, 56, CARD_WIDTH - 112, CARD_HEIGHT - 112, 24);
  ctx.stroke();
}

function drawChips(ctx: CanvasRenderingContext2D, labels: readonly string[], centerY: number): void {
  const PAD_X = 30;
  const GAP = 18;
  const HEIGHT = 68;
  ctx.font = text(34, 700);
  const widths = labels.map((label) => ctx.measureText(label).width + PAD_X * 2);
  const total = widths.reduce((sum, w) => sum + w, 0) + GAP * (labels.length - 1);
  let x = (CARD_WIDTH - total) / 2;
  labels.forEach((label, i) => {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 2;
    roundRect(ctx, x, centerY - HEIGHT / 2, widths[i], HEIGHT, HEIGHT / 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillText(label, x + widths[i] / 2, centerY + 2);
    x += widths[i] + GAP;
  });
}

function drawSpeed(ctx: CanvasRenderingContext2D, model: CardModel): void {
  const SPEED_PX = 360;
  const UNIT_GAP = 22;
  ctx.font = display(SPEED_PX);
  const speedWidth = ctx.measureText(model.speed).width;
  ctx.font = text(76, 800);
  const unitWidth = ctx.measureText(model.unit).width;
  const left = (CARD_WIDTH - (speedWidth + UNIT_GAP + unitWidth)) / 2;
  const baseline = 730;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = display(SPEED_PX);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillText(model.speed, left + 8, baseline + 10);
  ctx.fillStyle = AMBER;
  ctx.fillText(model.speed, left, baseline);
  ctx.font = text(76, 800);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(model.unit, left + speedWidth + UNIT_GAP, baseline - 8);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
}

function drawName(ctx: CanvasRenderingContext2D, model: CardModel): void {
  const maxWidth = CARD_WIDTH - 260;
  const name = fitText(ctx, model.name, maxWidth, [84, 72, 60, 50], (px) => text(px, 800));
  const centerY = 980;
  if (model.isPreview) {
    // 이름이 들어갈 자리 — 점선 상자
    const width = Math.max(ctx.measureText(name).width + 120, 360);
    ctx.setLineDash([14, 12]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 3;
    roundRect(ctx, (CARD_WIDTH - width) / 2, centerY - 62, width, 124, 24);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  } else {
    ctx.fillStyle = '#FFFFFF';
  }
  ctx.fillText(name, CARD_WIDTH / 2, centerY);
  if (!model.isPreview) {
    ctx.fillStyle = AMBER;
    ctx.fillRect(CARD_WIDTH / 2 - 90, centerY + 64, 180, 6);
  }
}

function drawPreviewMark(ctx: CanvasRenderingContext2D, mark: string): void {
  ctx.save();
  ctx.translate(CARD_WIDTH / 2, CARD_HEIGHT / 2);
  ctx.rotate(-Math.PI / 7);
  ctx.font = text(150, 800);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.fillText(mark, 0, 0);
  ctx.restore();
}

function drawCard(ctx: CanvasRenderingContext2D, model: CardModel): void {
  drawBackground(ctx);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = display(84);
  ctx.fillStyle = AMBER;
  ctx.fillText('TYPRUN', CARD_WIDTH / 2, 168);
  ctx.font = text(46, 800);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(model.title, CARD_WIDTH / 2, 262);

  drawSpeed(ctx, model);
  drawChips(ctx, [model.language, model.duration, model.accuracy], 838);
  drawName(ctx, model);

  ctx.font = text(36, 700);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fillText(`${model.date}  ·  typrun.com`, CARD_WIDTH / 2, 1130);
  ctx.font = text(26, 700);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.fillText(model.disclaimer, CARD_WIDTH / 2, 1238);

  if (model.isPreview) drawPreviewMark(ctx, model.previewMark);
}

/** 카드를 PNG 로 그려 돌려준다. 그릴 수 없는 브라우저면 오류를 던진다. */
export async function renderTypingCard(model: CardModel): Promise<Blob> {
  await waitForFonts(`${model.title}${model.name}${model.unit}${model.language}${model.accuracy}${model.duration}${model.disclaimer}${model.previewMark}`);
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  drawCard(ctx, model);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('card export failed'))), 'image/png');
  });
}

/** 저장할 때 쓰는 파일 이름 — typrun-320-20261202.png */
export function cardFileName(model: CardModel): string {
  return `typrun-${model.speed}-${model.date.replace(/\./g, '')}.png`;
}
