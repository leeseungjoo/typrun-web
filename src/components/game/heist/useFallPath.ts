// 게임 화면의 치수를 잰다 — 단어가 내려오는 길(위 = 태어나는 높이, 아래 = 입력 판 윗변)과 캐릭터가 달리는 땅의 높이.
// 창 크기가 바뀌거나 폰 자판이 오르내리면 다시 잰다. 길은 매 프레임 읽는 ref 라 다시 그리기를 일으키지 않고, 땅은 바뀔 때만 알린다.
import { useLayoutEffect, useRef, useState, type MutableRefObject, type RefObject } from 'react';
import { fallPathOf, groundSlotOf, type FallPath, type GroundSlot } from '../../../lib/wordFall';
import { HEIST_LAYOUT } from './heistConfig';

/** 단어가 내려오는 길 + 그 화면의 높이(px) — 단어를 px 단위의 transform 으로 옮기려면 높이가 필요하다 */
export interface MeasuredPath extends FallPath { stagePx: number }

export interface GameStage { pathRef: MutableRefObject<MeasuredPath>; slot: GroundSlot }

// 아직 못 쟀을 때(출발 전 화면) — 가로 화면과 세로로 선 폰의 실측값
const FLOOR_GUESS = { wide: 78.6, tall: 86.6 } as const;
const guessPath = (): MeasuredPath => {
  const { innerWidth, innerHeight } = window;
  return { top: 8, floor: innerWidth > innerHeight ? FLOOR_GUESS.wide : FLOOR_GUESS.tall, isBehindPanel: false, stagePx: innerHeight };
};
const slotOf = (panelTop: number, stagePx: number): GroundSlot => groundSlotOf(panelTop, stagePx, HEIST_LAYOUT.groundLine);

/** stage 윗변에서 el 윗변까지(px). getBoundingClientRect 는 화면 펀치(살짝 커지는 효과) 중에 값이 틀어져 offsetTop 을 더해 간다 */
function offsetWithin(stage: HTMLElement, el: HTMLElement): number {
  let y = 0;
  for (let node: HTMLElement | null = el; node && node !== stage; node = node.offsetParent as HTMLElement | null) y += node.offsetTop;
  return y;
}

/**
 * stageRef = 게임 화면 전체(입력 판을 품은 요소), topPct = 단어가 태어나는 높이(%)를 주는 함수,
 * isOn = 게임 화면이 떠 있는지(준비 화면에는 잴 것이 없다)
 */
export function useFallPath(stageRef: RefObject<HTMLElement>, topPct: () => number, isOn: boolean): GameStage {
  const pathRef = useRef<MeasuredPath>(guessPath());
  const [slot, setSlot] = useState<GroundSlot>(() => slotOf(pathRef.current.floor, pathRef.current.stagePx));
  const topRef = useRef(topPct);
  topRef.current = topPct;

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const panel = stage?.querySelector<HTMLElement>('.heist-bottom');
    const tab = panel?.querySelector<HTMLElement>('.heist-tab');
    if (!isOn || !stage || !panel || !tab) return;
    const measure = () => {
      const stagePx = stage.clientHeight;
      if (stagePx === 0) return;
      const panelTop = (offsetWithin(stage, tab) / stagePx) * 100;
      pathRef.current = { ...fallPathOf(topRef.current(), panelTop, stagePx), stagePx };
      const next = slotOf(panelTop, stagePx);
      setSlot((prev) => (prev.ground === next.ground && prev.gapPx === next.gapPx && prev.panelTop === next.panelTop ? prev : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    ro.observe(panel);
    return () => ro.disconnect();
  }, [stageRef, isOn]);

  return { pathRef, slot };
}

/** 화면에 그려진 단어 칸의 자리 — x·y = 가운데(%), top = 윗변(%). 효과를 그 자리에서 터뜨리는 데 쓴다 */
export interface WordSpot { x: number; y: number; top: number }

export function readWordSpot(stage: HTMLElement | null, id: number): WordSpot | null {
  const el = stage?.querySelector<HTMLElement>(`[data-word-id="${id}"]`);
  if (!stage || !el) return null;
  const s = stage.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  if (s.width === 0 || s.height === 0) return null;
  return {
    x: ((r.left + r.width / 2 - s.left) / s.width) * 100,
    y: ((r.top + r.height / 2 - s.top) / s.height) * 100,
    top: ((r.top - s.top) / s.height) * 100,
  };
}
