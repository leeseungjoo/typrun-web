// 내 타자 기록(통계) — PB 그리드(이번 달 locale×mode) + 최근 이력 + 시즌 요약. monkeytype 어카운트식.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import { typingApi, type TypingHistoryEntry, type TypingMyStats } from '../api/typing';
import { TrophyIcon } from '../components/heist/HeistIcons';
import { BackIcon, RefreshIcon } from '../components/heist/LineIcons';
import '../components/heist/nightPage.css';
import '../components/typing/typing.css';
import SpeedTrend from '../components/typing/SpeedTrend';
import TypingCardModal from '../components/typing/TypingCardModal';
import type { CardInput } from '../lib/typingCardModel';
import { fromServerRecent, summarizeTrend, type TrendLocale, type TrendSummary } from '../lib/typingTrend';
import { useEnterMotion } from '../lib/enterMotion';

/** 타수 변화를 보여 줄 조건(언어 · 시간) 수 — 기록이 많은 것부터 */
const TREND_GROUPS = 3;

interface TrendGroup {
  locale: TrendLocale;
  mode: number;
  summary: TrendSummary;
}

/** 최근 기록을 언어·시간별로 묶어 타수 변화를 만든다. 두 번 이상 잰 조건만, 많이 잰 순서로. */
function trendGroups(recent: readonly TypingHistoryEntry[]): TrendGroup[] {
  const points = fromServerRecent(recent);
  const keys = [...new Set(points.map((p) => `${p.locale}|${p.mode}`))];
  return keys
    .map((key) => {
      const [locale, mode] = key.split('|');
      const summary = summarizeTrend(points, locale as TrendLocale, Number(mode));
      return summary ? { locale: locale as TrendLocale, mode: Number(mode), summary } : null;
    })
    .filter((g): g is TrendGroup => g !== null && g.summary.count >= 2)
    .sort((a, b) => b.summary.count - a.summary.count)
    .slice(0, TREND_GROUPS);
}

export default function TypingStatsPage() {
  const nav = useNavigate();
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const [data, setData] = useState<TypingMyStats | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const [cardInput, setCardInput] = useState<CardInput | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) { setBusy(false); return; }
    setBusy(true);
    setError(null);
    typingApi.myStats()
      .then(setData)
      .catch((e) => {
        setData(null);
        setError(e instanceof Error ? e.message : String(e)); // 못 받은 것을 '기록이 없다'고 말하지 않는다
      })
      .finally(() => setBusy(false));
  }, [user, loading, tries]);

  const hasRecords = !!data && (data.pbs.length > 0 || data.recent.length > 0);
  const trends = data ? trendGroups(data.recent) : [];
  const trendUnit = (locale: string) => (locale === 'en' ? ` ${t('test.unitEn')}` : t('card.unitKo'));
  const unit = (locale: string) => t(locale === 'en' ? 'test.unitEn' : 'test.unitKo');
  const modeTag = (locale: string, mode: number) => `${t(locale === 'en' ? 'test.langEn' : 'test.langKo')} ${t('test.sec', { n: mode })}`;
  const typedTime = (sec: number) =>
    sec < 60 ? t('test.sec', { n: sec }) : t('stats.minSec', { m: Math.floor(sec / 60), s: sec % 60 });
  const enter = useEnterMotion(0);
  const openCard = (r: TypingHistoryEntry) => {
    if (!user || (r.locale !== 'ko' && r.locale !== 'en')) return;
    setCardInput({ nickname: user.nickname, locale: r.locale, mode: r.mode, speed: r.speed, accuracy: r.accuracy, at: r.date });
  };

  return (
    <div className="np-page">
      <button type="button" className="np-back" onClick={() => nav('/test')}><BackIcon />{t('test.title')}</button>
      <div className="np-head">
        <h1 className="hm-page-title">{t('stats.title')}</h1>
        <span className="np-chip">{t('stats.thisMonth')}</span>
      </div>

      {/* 비로그인 */}
      {!loading && !user && (
        <div className="np-panel my-empty">
          <p>{t('stats.loginRequired')}</p>
          <button type="button" className="btn-primary" onClick={() => nav('/login', { state: { from: '/test/stats' } })}>
            {t('stats.login')}
          </button>
        </div>
      )}

      {user && busy && <div className="np-panel my-empty">···</div>}

      {user && !busy && error && (
        <div className="np-panel my-empty">
          <p>{t('rankings.errorPrefix', { msg: error })}</p>
          <button type="button" className="np-btn" onClick={() => setTries((n) => n + 1)}><RefreshIcon />{t('rankings.retry')}</button>
        </div>
      )}

      {user && !busy && !error && !hasRecords && (
        <div className="np-panel my-empty">
          <p>{t('stats.empty')}</p>
          <button type="button" className="btn-primary" onClick={() => nav('/test')}>{t('stats.goTest')}</button>
        </div>
      )}

      {user && !busy && hasRecords && data && (
        <motion.div {...enter} className="my-stack">
          {/* 요약 */}
          <div className="np-panel my-sum">
            <div><b>{data.summary.tests}</b>{t('stats.tests')}</div>
            <div><b>{typedTime(data.summary.seconds)}</b>{t('stats.timeTyping')}</div>
          </div>

          {/* 타수 변화 — 같은 조건으로 두 번 이상 잰 것만 */}
          {trends.length > 0 && (
            <section className="np-panel my-section">
              <h2>{t('trend.title')}</h2>
              <p>{t('trend.hint')}</p>
              <div className="my-grid my-trends">
                {trends.map((g) => (
                  <div key={`${g.locale}-${g.mode}`} className="my-tile">
                    <SpeedTrend summary={g.summary} unit={trendUnit(g.locale)} source="account" label={modeTag(g.locale, g.mode)} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* PB 그리드 */}
          {data.pbs.length > 0 && (
            <section className="np-panel my-section">
              <h2>{t('stats.pb')}</h2>
              <div className="my-grid grid-cols-2 md:grid-cols-3">
                {data.pbs.map((pb) => (
                  <article key={`${pb.locale}-${pb.mode}`} className="my-tile my-pb">
                    <header>{modeTag(pb.locale, pb.mode)} <b>#{pb.rank_no}</b></header>
                    <p className="my-speed"><b>{pb.speed}</b>{unit(pb.locale)}</p>
                    <footer>{pb.accuracy}% · {t('stats.plays', { count: pb.play_count })}</footer>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* 최근 이력 */}
          {data.recent.length > 0 && (
            <section className="np-panel lb-panel my-section my-recent-box">
              <h2>{t('stats.recent')}</h2>
              <div className="overflow-x-auto">
                <table className="lb-table my-recent">
                  <thead>
                    <tr>
                      <th>{t('stats.mode')}</th>
                      <th className="is-num">{t('stats.speed')}</th>
                      <th className="is-num">{t('stats.accuracy')}</th>
                      <th className="is-num is-wide">{t('stats.date')}</th>
                      <th className="is-num">{t('card.rowButton')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent.map((r, i) => (
                      <tr key={i}>
                        <td>
                          {modeTag(r.locale, r.mode)}
                          <small className="my-date">{new Date(r.date).toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' })}</small>
                        </td>
                        <td className="is-num lb-speed"><b>{r.speed}</b> <span>{unit(r.locale)}</span></td>
                        <td className="is-num">{r.accuracy}%</td>
                        <td className="is-num is-wide">{new Date(r.date).toLocaleDateString()}</td>
                        <td className="is-num">
                          <button
                            type="button"
                            onClick={() => openCard(r)}
                            aria-label={t('card.rowAria', { speed: `${r.speed}${trendUnit(r.locale)}` })}
                            className="lb-link"
                          >
                            {t('card.rowGet')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <div className="flex justify-center">
            <button type="button" className="np-btn" onClick={() => nav('/test/leaderboard')}><TrophyIcon />{t('result.leaderboard')}</button>
          </div>
        </motion.div>
      )}

      {cardInput && <TypingCardModal input={cardInput} onClose={() => setCardInput(null)} />}
    </div>
  );
}
