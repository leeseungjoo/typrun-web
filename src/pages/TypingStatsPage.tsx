// 내 타자 기록(통계) — PB 그리드(이번 달 locale×mode) + 최근 이력 + 시즌 요약. monkeytype 어카운트식.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import { typingApi, type TypingHistoryEntry, type TypingMyStats } from '../api/typing';
import SpeedTrend from '../components/typing/SpeedTrend';
import TypingCardModal from '../components/typing/TypingCardModal';
import type { CardInput } from '../lib/typingCardModel';
import { fromServerRecent, summarizeTrend, type TrendLocale, type TrendSummary } from '../lib/typingTrend';

const unit = (locale: string) => (locale === 'en' ? 'WPM' : '타수');
const modeTag = (locale: string, mode: number) => `${locale === 'en' ? 'EN' : '한'} ${mode}s`;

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

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export default function TypingStatsPage() {
  const nav = useNavigate();
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const [data, setData] = useState<TypingMyStats | null>(null);
  const [busy, setBusy] = useState(true);
  const [cardInput, setCardInput] = useState<CardInput | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) { setBusy(false); return; }
    setBusy(true);
    typingApi.myStats()
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setBusy(false));
  }, [user, loading]);

  const hasRecords = !!data && (data.pbs.length > 0 || data.recent.length > 0);
  const trends = data ? trendGroups(data.recent) : [];
  const trendUnit = (locale: string) => (locale === 'en' ? ` ${t('test.unitEn')}` : t('card.unitKo'));
  const openCard = (r: TypingHistoryEntry) => {
    if (!user || (r.locale !== 'ko' && r.locale !== 'en')) return;
    setCardInput({ nickname: user.nickname, locale: r.locale, mode: r.mode, speed: r.speed, accuracy: r.accuracy, at: r.date });
  };

  return (
    <div className="min-h-screen max-w-3xl mx-auto px-6 py-12">
      <button className="text-white/45 text-sm hover:text-white mb-4" onClick={() => nav('/test')}>
        ← {t('test.title')}
      </button>
      <div className="flex items-baseline justify-between mb-6">
        <h1 className="font-impact text-4xl md:text-5xl tracking-wide">{t('stats.title')}</h1>
        <span className="text-white/40 text-sm">{t('stats.thisMonth')}</span>
      </div>

      {/* 비로그인 */}
      {!loading && !user && (
        <div className="card text-center py-10">
          <p className="text-white/70 mb-4">{t('stats.loginRequired')}</p>
          <button className="btn-primary" onClick={() => nav('/login', { state: { from: '/test/stats' } })}>
            {t('stats.login')}
          </button>
        </div>
      )}

      {user && busy && <div className="text-white/40 text-center py-10">···</div>}

      {user && !busy && !hasRecords && (
        <div className="card text-center py-10">
          <p className="text-white/60 mb-4">{t('stats.empty')}</p>
          <button className="btn-primary" onClick={() => nav('/test')}>{t('stats.goTest')}</button>
        </div>
      )}

      {user && !busy && hasRecords && data && (
        <div className="flex flex-col gap-8">
          {/* 요약 */}
          <div className="grid grid-cols-2 gap-3">
            <Summary label={t('stats.tests')} value={data.summary.tests} />
            <Summary label={t('stats.timeTyping')} value={fmtTime(data.summary.seconds)} />
          </div>

          {/* 타수 변화 — 같은 조건으로 두 번 이상 잰 것만 */}
          {trends.length > 0 && (
            <section>
              <h2 className="text-white/55 text-sm font-bold mb-1">{t('trend.title')}</h2>
              <p className="text-white/40 text-xs mb-3">{t('trend.hint')}</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {trends.map((g) => (
                  <div key={`${g.locale}-${g.mode}`} className="card !p-4">
                    <SpeedTrend summary={g.summary} unit={trendUnit(g.locale)} source="account" label={modeTag(g.locale, g.mode)} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* PB 그리드 */}
          {data.pbs.length > 0 && (
            <section>
              <h2 className="text-white/55 text-sm font-bold mb-3">{t('stats.pb')}</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {data.pbs.map((pb) => (
                  <motion.div
                    key={`${pb.locale}-${pb.mode}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="card !p-4"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-white/55">{modeTag(pb.locale, pb.mode)}</span>
                      <span className="text-[10px] text-accent font-bold">#{pb.rank_no}</span>
                    </div>
                    <div className="font-impact text-4xl text-white tabular-nums leading-none">{pb.speed}</div>
                    <div className="text-[10px] text-white/40 mt-0.5">{unit(pb.locale)}</div>
                    <div className="text-xs text-white/55 mt-2 tabular-nums">
                      {pb.accuracy}% · {t('stats.plays', { count: pb.play_count })}
                    </div>
                  </motion.div>
                ))}
              </div>
            </section>
          )}

          {/* 최근 이력 */}
          {data.recent.length > 0 && (
            <section>
              <h2 className="text-white/55 text-sm font-bold mb-3">{t('stats.recent')}</h2>
              <div className="card !p-0 overflow-x-auto">
                <table className="w-full text-sm whitespace-nowrap">
                  <thead className="text-white/40 text-xs border-b border-white/10">
                    <tr>
                      <th className="text-left font-medium pl-3 pr-1.5 md:px-4 py-2.5">{t('stats.mode')}</th>
                      <th className="text-right font-medium px-1.5 md:px-3 py-2.5">{t('stats.speed')}</th>
                      <th className="text-right font-medium px-1.5 md:px-3 py-2.5">{t('stats.accuracy')}</th>
                      <th className="text-right font-medium px-1.5 md:px-3 py-2.5">{t('stats.date')}</th>
                      <th className="text-right font-medium pl-1.5 pr-3 md:px-4 py-2.5">{t('card.rowButton')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent.map((r, i) => (
                      <tr key={i} className="border-b border-white/5 last:border-0">
                        <td className="pl-3 pr-1.5 md:px-4 py-2.5 text-white/70">{modeTag(r.locale, r.mode)}</td>
                        <td className="px-1.5 md:px-3 py-2.5 text-right tabular-nums text-white font-semibold">
                          {r.speed} <span className="text-white/35 text-xs">{unit(r.locale)}</span>
                        </td>
                        <td className="px-1.5 md:px-3 py-2.5 text-right tabular-nums text-white/70">{r.accuracy}%</td>
                        <td className="px-1.5 md:px-3 py-2.5 text-right text-white/45 text-xs">
                          {/* 폰에서는 월·일만 — 다섯 칸이 한 줄에 들어가게 */}
                          <span className="md:hidden">{new Date(r.date).toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' })}</span>
                          <span className="hidden md:inline">{new Date(r.date).toLocaleDateString()}</span>
                        </td>
                        <td className="pl-1.5 pr-3 md:px-4 py-1.5 text-right">
                          <button
                            type="button"
                            onClick={() => openCard(r)}
                            aria-label={t('card.rowAria', { speed: `${r.speed}${trendUnit(r.locale)}` })}
                            className="px-2.5 py-1 rounded-full border border-accent/50 text-accent text-xs font-bold hover:bg-accent/10"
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
            <button className="btn-ghost" onClick={() => nav('/test/leaderboard')}>
              {t('result.leaderboard')}
            </button>
          </div>
        </div>
      )}

      {cardInput && <TypingCardModal input={cardInput} onClose={() => setCardInput(null)} />}
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card text-center py-5">
      <div className="font-impact text-3xl text-accent tabular-nums leading-none">{value}</div>
      <div className="text-xs text-white/45 mt-1.5">{label}</div>
    </div>
  );
}
