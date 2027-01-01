// 사이 화면(랭킹·타자 테스트·리그 선택 등)에 까는 밤 도시 — 메인·게임과 같은 하늘·성·마을·거리이고, 달리는 사람만 없다.
// 글을 읽고 치는 화면이라 풍경은 창 크기가 정해질 때 한 장만 그려 둔다. 움직이는 것은 그 위의 별(CSS)과 꽃잎뿐이다.
// 부모가 화면 전체를 덮는 자리(fixed inset-0)를 잡아 줘야 한다 — 부모 크기를 그대로 채운다.
import { useEffect, useRef, useState } from 'react';
import { loadSceneryAssets, peekSceneryAssets } from '../game/heist/heistAssets';
import { createHeistEngine, sceneUnit } from '../game/heist/heistEngine';
import { drawPetals } from '../game/heist/nightAir';

const GROUND_LINE = 0.9;     // 거리를 화면 맨 아래로 내린다 — 가운데는 글이 놓이는 하늘로 비워 둔다
const MAX_DPR = 1.5;         // HeistScene 과 같은 까닭(풀스크린 캔버스의 픽셀 수 제한)
const SETTLE_MS = 220;       // 창 크기가 이만큼 잠잠해지면 하늘까지 새로 그린다(그동안은 늘여서 보여 준다)
const PETAL_FRAME_MS = 32;   // 꽃잎은 천천히 날려 초당 30장이면 넉넉하다

/** 캔버스를 부모 크기에 맞추고 CSS 크기와 배율을 돌려준다. */
function fitCanvas(canvas: HTMLCanvasElement): { w: number; h: number; dpr: number } {
  const w = canvas.parentElement?.clientWidth ?? 0;
  const h = canvas.parentElement?.clientHeight ?? 0;
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  return { w, h, dpr };
}

export default function NightCity({ hasPetals }: { hasPetals: boolean }) {
  return (
    <>
      <Scenery />
      {hasPetals && <Petals />}
    </>
  );
}

function Scenery() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isReady, setIsReady] = useState(() => peekSceneryAssets('city') !== null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const engine = createHeistEngine(ctx, { reduced: true, groundLine: GROUND_LINE, isScenery: true });
    let alive = true;
    let hasArt = false;
    let settle = 0;
    const paint = () => {
      if (hasArt) engine.frame(performance.now());
    };
    const fit = () => {
      const { w, h, dpr } = fitCanvas(canvas);
      engine.resize(w, h, dpr);
      paint();
      window.clearTimeout(settle);
      settle = window.setTimeout(paint, SETTLE_MS);
    };
    const ro = new ResizeObserver(fit);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    fit();
    const show = (assets: Awaited<ReturnType<typeof loadSceneryAssets>>) => {
      if (!alive) return;
      engine.setAssets(assets);
      hasArt = true;
      paint();
      setIsReady(true);
    };
    const ready = peekSceneryAssets('city');
    if (ready) show(ready);
    else void loadSceneryAssets('city').then(show);
    return () => {
      alive = false;
      window.clearTimeout(settle);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className={`hm-city ${isReady ? 'is-ready' : ''}`} />;
}

/** 꽃잎 몇 장 — 메인·게임과 같은 꽃잎이 바람에만 실려 온다 */
function Petals() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isStill] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let size = fitCanvas(canvas);
    const ro = new ResizeObserver(() => {
      size = fitCanvas(canvas);
    });
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    let raf = 0;
    let drawnAt = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - drawnAt < PETAL_FRAME_MS) return;
      drawnAt = now;
      const { w, h, dpr } = size;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      drawPetals(ctx, { W: w, H: h, U: sceneUnit(w, h), gy: h * GROUND_LINE, dpr }, now, 0);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [isStill]);

  return isStill ? null : <canvas ref={canvasRef} className="hm-city is-ready" />;
}
