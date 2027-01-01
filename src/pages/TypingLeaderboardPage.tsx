// 타자 리더보드 — 월별, 언어(한글/English) × 시간(15/30/60) 탭. monkeytype 리더보드식 표.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import RankMark from '../components/heist/RankMark';
import { BackIcon, RefreshIcon } from '../components/heist/LineIcons';
import Segmented from '../components/typing/Segmented';
import '../components/heist/nightPage.css';
import '../components/typing/typing.css';
import { typingApi, type TypingLeaderboard } from '../api/typing';
import { useEnterMotion } from '../lib/enterMotion';
import type { TestLocale } from '../lib/typingTest/score';

const MODES = [15, 30, 60];

export default function TypingLeaderboardPage() {
  const nav = useNavigate();
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const enter = useEnterMotion(0);
  const [locale, setLocale] = useState<TestLocale>(i18n.language?.startsWith('en') ? 'en' : 'ko');
  const [mode, setMode] = useState(30);
  const [data, setData] = useState<TypingLeaderboard | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let alive = true; // 조건을 빨리 바꾸면 먼저 부른 답이 늦게 와서 덮는다
    setBusy(true);
    setError(null);
    typingApi.leaderboard(locale, mode)
      .then((d) => { if (alive) setData(d); })
      .catch((e) => {
        if (!alive) return;
        setData(null);
        setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => { if (alive) setBusy(false); });
    return () => { alive = false; };
  }, [locale, mode, tries]);

  const entries = data?.entries ?? [];
  const topSpeed = Math.max(1, ...entries.map((e) => e.speed));
  const unit = t(locale === 'ko' ? 'test.unitKo' : 'test.unitEn');

  return (
    <div className="np-page">
      <button type="button" className="np-back" onClick={() => nav('/test')}><BackIcon />{t('test.title')}</button>
      <div className="np-head">
        <h1 className="hm-page-title">{t('board.title')}</h1>
        <span className="np-chip">{t('board.thisMonth')}</span>
      </div>

      {/* 필터 */}
      <div className="tt-controls is-left">
        <Segmented
          options={[{ value: 'ko', label: t('test.langKo') }, { value: 'en', label: t('test.langEn') }]}
          value={locale}
          onChange={(v) => setLocale(v as TestLocale)}
        />
        <Segmented options={MODES.map((m) => ({ value: m, label: t('test.sec', { n: m }) }))} value={mode} onChange={(v) => setMode(v as number)} />
      </div>

      <motion.div {...enter} className="np-panel lb-panel">
        {/* 내 순위 */}
        {user && data?.my_rank && (
          <p className="lb-mine">{t('board.myRank')} <b>#{data.my_rank}</b></p>
        )}
        <table className="lb-table">
          <thead>
            <tr>
              <th className="lb-rank">#</th>
              <th>{t('board.player')}</th>
              <th className="is-num">{t('board.speed')}</th>
              <th className="is-num">{t('board.accuracy')}</th>
              <th className="is-num is-wide">{t('board.consistency')}</th>
              <th className="is-num is-wide">{t('board.plays')}</th>
            </tr>
          </thead>
          <tbody>
            {error && (
              <tr>
                <td colSpan={6} className="lb-note">
                  {t('rankings.errorPrefix', { msg: error })}
                  <button type="button" className="np-btn" onClick={() => setTries((n) => n + 1)}><RefreshIcon />{t('rankings.retry')}</button>
                </td>
              </tr>
            )}
            {!error && (busy || entries.length === 0) && (
              <tr><td colSpan={6} className="lb-note">{busy ? '···' : t('board.empty')}</td></tr>
            )}
            {!busy && entries.map((e) => {
              const isMe = !!user && e.nickname === user.nickname && data?.my_rank === e.rank;
              return (
                <tr key={e.rank} className={isMe ? 'is-me' : ''}>
                  <td className="lb-rank"><RankMark rank={e.rank} /></td>
                  <td className="lb-name">{e.nickname}{isMe && <em>{t('board.you')}</em>}</td>
                  <td className="is-num lb-speed">
                    <span className="np-bar" aria-hidden="true"><i style={{ width: `${(e.speed / topSpeed) * 100}%` }} /></span>
                    <b>{e.speed}</b> <span>{unit}</span>
                  </td>
                  <td className="is-num">{e.accuracy}%</td>
                  <td className="is-num is-wide">{e.consistency}%</td>
                  <td className="is-num is-wide">{e.play_count}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </motion.div>
    </div>
  );
}
