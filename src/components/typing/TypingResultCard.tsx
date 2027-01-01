import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import type { TypingSaveResponse } from '../../api/typing';
import type { SocialProvider } from '../../lib/socialLogin';
import type { TestResult } from '../../lib/typingTest/score';
import type { TrendSummary } from '../../lib/typingTrend';
import { useEnterMotion } from '../../lib/enterMotion';
import { TrophyIcon } from '../heist/HeistIcons';
import { CardIcon, ChartIcon, CrownIcon, HomeIcon, RefreshIcon } from '../heist/LineIcons';
import '../heist/nightPage.css';
import './typing.css';
import GuestSavePanel from './GuestSavePanel';
import SpeedTrend from './SpeedTrend';
import StatTile from './StatTile';

export type SaveState = { saving: boolean; res?: TypingSaveResponse; err?: string };

interface TypingResultCardProps {
  result: TestResult;
  saveState: SaveState;
  isLoggedIn: boolean;
  /** 타수 변화 — 회원은 계정 기록, 비회원은 이 브라우저 기록 */
  trend: TrendSummary | null;
  onRestart: () => void;
  onStats: () => void;
  onLeaderboard: () => void;
  onHome: () => void;
  /** 인증 카드 창 열기(회원 = 내 카드, 비회원 = 미리 보기) */
  onCard: () => void;
  /** 저장에 실패했을 때 다시 저장 */
  onRetrySave: () => void;
  onSocialLogin: (provider: SocialProvider) => void;
  onEmailLogin: () => void;
}

/** 타자 테스트 결과 — 왼쪽은 타수·정확도·타수 변화, 오른쪽은 (회원) 저장 상태·인증 카드 / (비회원) 가입 안내 */
export default function TypingResultCard({
  result,
  saveState,
  isLoggedIn,
  trend,
  onRestart,
  onStats,
  onLeaderboard,
  onHome,
  onCard,
  onRetrySave,
  onSocialLogin,
  onEmailLogin,
}: TypingResultCardProps) {
  const { t } = useTranslation();
  const enter = useEnterMotion(0);
  const { chars } = result;
  const isKo = result.locale === 'ko';

  return (
    <>
      <motion.div {...enter} className="np-panel tr-panel">
        <div className="tr-main">
          <p className="tr-speed"><b>{result.speed}</b>{t(isKo ? 'test.unitKo' : 'test.unitEn')}</p>
          <dl className="tr-tiles">
            <StatTile label={t('test.accuracy')} value={`${result.accuracy}%`} />
            <StatTile label={t('test.raw')} value={result.raw} />
            <StatTile label={t('test.consistency')} value={`${result.consistency}%`} />
          </dl>
          <SpeedTrend summary={trend} unit={isKo ? t('card.unitKo') : ` ${t('test.unitEn')}`} source={isLoggedIn ? 'account' : 'browser'} />
          <p className="tr-chars">
            {t('test.chars')} <b>{chars.correct}/{chars.incorrect}/{chars.extra}/{chars.missed}</b>
          </p>
          <button type="button" className="hm-btn hm-btn--go hm-btn--compact tr-again" onClick={onRestart}>
            <RefreshIcon />{t('test.restart')}
          </button>
        </div>

        <div className="tr-side">
          {isLoggedIn ? (
            <SavedStatus saveState={saveState} onRetrySave={onRetrySave} onCard={onCard} />
          ) : (
            <GuestSavePanel onSocial={onSocialLogin} onEmail={onEmailLogin} onPreviewCard={onCard} />
          )}
        </div>
      </motion.div>

      <div className="tt-actions is-three">
        <button type="button" className="np-btn" onClick={onStats}><ChartIcon />{t('result.myRecords')}</button>
        <button type="button" className="np-btn" onClick={onLeaderboard}><TrophyIcon />{t('result.leaderboard')}</button>
        <button type="button" className="np-btn" onClick={onHome}><HomeIcon />{t('test.home')}</button>
      </div>
    </>
  );
}

/** 회원 — 저장이 끝나면 이번 달 순위와 인증 카드 */
function SavedStatus({ saveState, onRetrySave, onCard }: Pick<TypingResultCardProps, 'saveState' | 'onRetrySave' | 'onCard'>) {
  const { t } = useTranslation();
  const { saving, err, res } = saveState;
  return (
    <div className="tr-saved" role="status">
      {saving && <p className="tr-note">{t('result.saving')}</p>}
      {err && (
        <>
          <p className="tr-note is-bad">{t('result.saveFailed')}</p>
          <button type="button" className="np-btn" onClick={onRetrySave}><RefreshIcon />{t('result.retrySave')}</button>
        </>
      )}
      {res && (
        <>
          {res.is_new_best && <p className="tr-best"><CrownIcon />{t('result.newBest')}</p>}
          {res.rank_no > 0 && <p className="tr-rank">{t('result.rankThisMonth', { rank: res.rank_no })}</p>}
          <button type="button" className="np-btn" onClick={onCard}><CardIcon />{t('result.getCard')}</button>
        </>
      )}
    </div>
  );
}
