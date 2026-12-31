// 콤보 숫자 — 맞힐 때마다 캐릭터 발밑에서 1, 2, 3, 4 … 로 튀어 오르고 5마다 크게 뜬다(2026-12-31 사장).
// 예전에는 화면 위쪽에 큰 글자로 떠서 다음에 칠 단어를 덮었다.
import { memo, type CSSProperties } from 'react';
import { tierColor, tierLabel } from '../../../lib/comboStage';
import type { GroundSlot } from '../../../lib/wordFall';
import { HEIST_LAYOUT } from './heistConfig';
import './heistPlay.css';

/** id = 맞힐 때마다 새 값(움직임을 처음부터 다시 튼다), isMark = 5·10·15 … 를 지난 순간 */
export interface ComboPop { id: number; combo: number; isMark: boolean }

const FONT_PX = { min: 32, max: 84 } as const;
const FILL = 1.45;       // 발과 입력 판 사이의 몇 배를 글자 크기로 쓸지 — 숫자의 키는 글자 크기의 0.7배쯤이다
const MAX_VW = 0.14;     // 폰에서 숫자가 캐릭터보다 커지지 않게(화면 폭 대비)
const LINE_HEIGHT = 0.86; // heistPlay.css 의 .hp-combo 와 같은 값

/** 발 바로 아래, 입력 판 윗변 위에 놓는다. 사이가 넓은 폰에서도 발에서 떨어지지 않는다 */
function slotStyle({ gapPx, panelTop }: GroundSlot): CSSProperties {
  const fontPx = Math.round(Math.min(Math.max(gapPx * FILL, FONT_PX.min), FONT_PX.max, window.innerWidth * MAX_VW));
  const liftPx = Math.max(0, Math.round(gapPx - fontPx * LINE_HEIGHT));
  return { left: `${HEIST_LAYOUT.runnerX * 100}%`, bottom: `calc(${(100 - panelTop).toFixed(2)}% + ${liftPx}px)`, fontSize: fontPx };
}

export default memo(function HeistCombo({ pop, slot }: { pop: ComboPop | null; slot: GroundSlot }) {
  if (!pop) return null;
  return (
    <div className="hp-combo-slot" style={slotStyle(slot)} aria-hidden>
      <div key={pop.id} className={`hp-combo font-impact ${pop.isMark ? 'is-mark' : ''} ${tierColor(pop.combo)}`}>
        <span className="hp-combo-num">{pop.combo}</span>
        <span className="hp-combo-tag">{(pop.isMark && tierLabel(pop.combo)) || 'COMBO'}</span>
      </div>
    </div>
  );
});
