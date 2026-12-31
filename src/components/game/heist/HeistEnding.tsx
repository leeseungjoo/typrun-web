// 판이 끝난 순간의 제목 — 도망 성공인지 잡힘인지, 그리고 얼마나 버텼는지.
// 하트가 다 떨어져도 정해진 시간 이상 버텼으면 성공이다(lib/roundEnding, 2026-12-31 사장). 점수와는 무관하다.
import { useTranslation } from 'react-i18next';
import type { RoundEnding } from '../../../lib/roundEnding';
import './heistPlay.css';

interface HeistEndingProps {
  ending: RoundEnding;
  survivedSec: number;
  /** 이만큼 버티면 성공(초) — 잡혔을 때 다음 목표로 보여 준다 */
  goalSec: number;
  /** 수업에서 시작한 게임 — '도망' 이라는 말을 쓰지 않는다 */
  isClass: boolean;
}

export default function HeistEnding({ ending, survivedSec, goalSec, isClass }: HeistEndingProps) {
  const { t } = useTranslation();
  const isEscaped = ending === 'escaped';
  const title = isEscaped ? (isClass ? 'game.classEndWin' : 'game.endEscaped') : isClass ? 'game.classEndLose' : 'game.endCaught';
  return (
    <div className={`hp-ending${isEscaped ? ' is-escaped' : ''}`} role="status">
      <strong className="hp-ending-title">{t(title)}</strong>
      <span className="hp-ending-line">
        {t('game.endLasted', { sec: survivedSec })}
        {!isEscaped && ` · ${t('game.endGoal', { sec: goalSec })}`}
      </span>
    </div>
  );
}
