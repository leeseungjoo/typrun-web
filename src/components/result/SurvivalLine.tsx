import { useTranslation } from 'react-i18next';
import { endingOf } from '../../lib/roundEnding';

interface SurvivalLineProps {
  /** 이 판에서 버틴 시간(초) */
  sec: number;
  /** 이 판의 길이(초). 모르는 옛 결과는 버틴 시간만 보여 준다 */
  roundSec?: number;
  /** 수업 결과 — '도망' 이라는 말을 쓰지 않는다 */
  isClass?: boolean;
  /** 제목이 이미 '도망 성공!' 이라고 말한 화면에서는 끈다 */
  hasTitle?: boolean;
}

/** '도망 성공! · 72초 버텼어요' 한 줄 — 결과 화면들이 같이 쓴다. 잡힌 판은 버틴 시간만. */
export default function SurvivalLine({ sec, roundSec, isClass = false, hasTitle = true }: SurvivalLineProps) {
  const { t } = useTranslation();
  const isEscaped = !!roundSec && endingOf(sec, roundSec) === 'escaped';
  return (
    <>
      {hasTitle && isEscaped && <strong className="font-extrabold text-amber-200">{t(isClass ? 'game.classEndWin' : 'game.endEscaped')} · </strong>}
      {t('game.endLasted', { sec })}
    </>
  );
}
