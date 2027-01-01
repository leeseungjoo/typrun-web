import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import type { BattleRankEntry } from '../../api/types';
import { RefreshIcon, SwordsIcon } from '../heist/LineIcons';
import '../heist/heistMenu.css';
import Podium from './Podium';
import RankList from './RankList';
import RankMessage from './RankMessage';
import { Enter, LoadingBlock, Reloadable } from './RankMotion';

/** 배틀 순위(시즌 누적 — 전 리그 통합). reloadKey 가 바뀌면 다시 받는다 */
export default function BattleRankings({ onLeague, reloadKey }: { onLeague: () => void; reloadKey: number }) {
  const { t } = useTranslation();
  const [rows, setRows] = useState<BattleRankEntry[]>([]);
  const [load, setLoad] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [retryKey, setRetryKey] = useState(0);
  const req = useRef(0);

  useEffect(() => {
    const mine = ++req.current;
    setLoad(true);
    setErr(null);
    api.battleRankings(50)
      .then((d) => {
        if (mine !== req.current) return;
        setRows(d.rankings);
        setVersion((v) => v + 1);
        setLoad(false);
      })
      .catch((e) => {
        if (mine !== req.current) return;
        setErr(e instanceof Error ? e.message : String(e));
        setLoad(false);
      });
  }, [reloadKey, retryKey]);

  if (err) {
    return (
      <RankMessage title={t('rankings.errorPrefix', { msg: err })} isError>
        <button type="button" className="np-btn" onClick={() => setRetryKey((k) => k + 1)}><RefreshIcon />{t('rankings.retry')}</button>
      </RankMessage>
    );
  }
  if (version === 0) return <LoadingBlock />;

  const goBattle = (
    <button type="button" className="hm-btn hm-btn--go hm-btn--compact" onClick={onLeague}><SwordsIcon />{t('rankings.goBattle')}</button>
  );
  const topPoints = Math.max(1, rows[0]?.points ?? 0);
  const scoreOf = (r: BattleRankEntry) => t('rankings.points', { n: r.points });
  const metaOf = (r: BattleRankEntry) =>
    t('rankings.battleRecord', { wins: r.wins, losses: r.losses, draws: r.draws, rate: Math.round(r.win_rate) });

  return (
    <Reloadable load={load} version={version}>
      {rows.length === 0 ? (
        <RankMessage
          icon={<SwordsIcon />}
          title={t('rankings.noBattleRecord')}
          body={<>{t('rankings.noBattleRecordLine1')}<br />{t('rankings.noBattleRecordLine2')}</>}
        >
          {goBattle}
        </RankMessage>
      ) : (
        <>
          <Enter className="np-caption">{t('rankings.battleSeasonCaption')}</Enter>
          <Podium
            firstOrder={1}
            players={rows.slice(0, 3).map((r) => ({ key: r.user_seq, player: r, score: scoreOf(r), meta: metaOf(r) }))}
          />
          {rows.length > 3 && (
            <Enter order={4} className="np-panel overflow-hidden">
              <RankList
                rows={rows.slice(3).map((r) => ({
                  key: r.user_seq,
                  rank: r.rank,
                  player: r,
                  score: scoreOf(r),
                  meta: metaOf(r),
                  ratio: r.points / topPoints,
                }))}
              />
            </Enter>
          )}
          <Enter order={5} className="rk-actions">{goBattle}</Enter>
        </>
      )}
    </Reloadable>
  );
}
