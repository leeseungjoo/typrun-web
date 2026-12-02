import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import type { TypingSaveResponse } from '../../api/typing';
import type { SocialProvider } from '../../lib/socialLogin';
import type { TestResult } from '../../lib/typingTest/score';
import type { TrendSummary } from '../../lib/typingTrend';
import GuestSavePanel from './GuestSavePanel';
import SpeedTrend from './SpeedTrend';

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
  /** 인증 카드 창 열기(회원 = 내 카드, 비회원 = 미리 보기) */
  onCard: () => void;
  /** 저장에 실패했을 때 다시 저장 */
  onRetrySave: () => void;
  onSocialLogin: (provider: SocialProvider) => void;
  onEmailLogin: () => void;
}

/** 타자 테스트 결과 — 타수·정확도 + 타수 변화 + (회원) 저장 상태·인증 카드 / (비회원) 가입 안내 */
export default function TypingResultCard({
  result,
  saveState,
  isLoggedIn,
  trend,
  onRestart,
  onStats,
  onLeaderboard,
  onCard,
  onRetrySave,
  onSocialLogin,
  onEmailLogin,
}: TypingResultCardProps) {
  const { t } = useTranslation();
  const { chars } = result;
  const trendUnit = result.locale === 'ko' ? t('card.unitKo') : ` ${t('test.unitEn')}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-2xl flex flex-col items-center"
    >
      <div className="flex items-end gap-8 mb-6">
        <div className="text-center">
          <div className="font-impact text-7xl md:text-8xl text-accent leading-none tabular-nums">
            {result.speed}
          </div>
          <div className="text-sm text-white/50 mt-1">{result.unitLabel}</div>
        </div>
        <div className="grid grid-cols-1 gap-2 pb-2 text-left">
          <Mini label={t('test.accuracy')} value={`${result.accuracy}%`} />
          <Mini label={t('test.raw')} value={result.raw} />
          <Mini label={t('test.consistency')} value={`${result.consistency}%`} />
        </div>
      </div>

      <div className="text-white/50 text-sm mb-4">
        {t('test.chars')}:{' '}
        <span className="text-white tabular-nums">
          {chars.correct}/{chars.incorrect}/{chars.extra}/{chars.missed}
        </span>
      </div>

      <SpeedTrend summary={trend} unit={trendUnit} source={isLoggedIn ? 'account' : 'browser'} className="mb-4" />

      {/* 회원: 저장 상태 · 순위 · 인증 카드 / 비회원: 가입하면 남는 것 + 바로 로그인 */}
      {isLoggedIn ? (
        <div className="min-h-[2.5rem] flex flex-wrap items-center justify-center gap-2 mb-6" role="status">
          {saveState.saving && <span className="text-white/50 text-sm">{t('result.saving')}</span>}
          {saveState.err && (
            <>
              <span className="text-red-300 text-sm">{t('result.saveFailed')}</span>
              <button
                type="button"
                onClick={onRetrySave}
                className="px-3 py-1.5 rounded-full border border-white/30 text-white/85 text-sm font-bold hover:bg-white/10"
              >
                {t('result.retrySave')}
              </button>
            </>
          )}
          {saveState.res && (
            <>
              {saveState.res.is_new_best && (
                <span className="px-3 py-1 rounded-full bg-yellow-400 text-black font-bold text-sm">
                  {t('result.newBest')}
                </span>
              )}
              {saveState.res.rank_no > 0 && (
                <span className="text-white/75 text-sm">
                  {t('result.rankThisMonth', { rank: saveState.res.rank_no })}
                </span>
              )}
              <button
                type="button"
                onClick={onCard}
                className="px-3 py-1.5 rounded-full border border-accent/60 text-accent text-sm font-bold hover:bg-accent/10"
              >
                {t('result.getCard')}
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="w-full flex justify-center mb-6">
          <GuestSavePanel onSocial={onSocialLogin} onEmail={onEmailLogin} onPreviewCard={onCard} />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3">
        <button className="btn-primary" onClick={onRestart}>↻ {t('test.restart')}</button>
        <button className="btn-ghost" onClick={onStats}>{t('result.myRecords')}</button>
        <button className="btn-ghost" onClick={onLeaderboard}>{t('result.leaderboard')}</button>
      </div>
    </motion.div>
  );
}

function Mini({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="text-2xl font-bold tabular-nums text-white">{value}</span>
      <span className="text-xs text-white/45">{label}</span>
    </div>
  );
}
