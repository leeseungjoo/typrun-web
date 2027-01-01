import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { RankingEntry } from '../../api/types';
import { ENTER_STAGGER_S } from '../../lib/enterMotion';
import { TrophyIcon } from '../heist/HeistIcons';
import { RefreshIcon } from '../heist/LineIcons';
import Podium from './Podium';
import RankList from './RankList';
import RankMessage from './RankMessage';
import { Enter, LoadingBlock, Reloadable } from './RankMotion';
import StartButton from './StartButton';
import { relativeTime } from './relativeTime';

interface ScoreRankingsProps {
  rows: RankingEntry[];
  load: boolean;
  err: string | null;
  version: number;
  onRetry: () => void;
  onPlay: () => void;
  onSelect: (e: RankingEntry) => void;
}

/** 한 리그의 점수 순위 — 1~3등 시상대와 4등부터의 목록 */
export default function ScoreRankings({ rows, load, err, version, onRetry, onPlay, onSelect }: ScoreRankingsProps) {
  const { t } = useTranslation();
  // 이 표가 뜬 뒤 처음 보여 주는 랭킹(첫 진입·탭 왕복)은 함께 뜨는 리그 페이저 다음 박자로, 리그를 넘긴 뒤엔 오자마자 등장
  const [firstShown, setFirstShown] = useState<number | null>(null);
  if (version > 0 && firstShown === null) setFirstShown(version);

  if (err) {
    return (
      <RankMessage title={t('rankings.errorPrefix', { msg: err })} isError>
        <button type="button" className="np-btn" onClick={onRetry}><RefreshIcon />{t('rankings.retry')}</button>
      </RankMessage>
    );
  }
  if (version === 0) return <LoadingBlock />;

  const baseDelay = version === firstShown ? ENTER_STAGGER_S : 0;
  const topScore = Math.max(1, rows[0]?.best_score ?? 0);
  const metaOf = (r: RankingEntry) => `${t('rankings.plays', { count: r.play_count })} · ${relativeTime(r.updated_at, t)}`;

  return (
    <Reloadable load={load} version={version}>
      {rows.length === 0 ? (
        <RankMessage icon={<TrophyIcon />} title={t('rankings.noScoreRecord')} body={t('rankings.beFirst')} baseDelay={baseDelay}>
          <StartButton onClick={onPlay} />
        </RankMessage>
      ) : (
        <>
          <Podium
            baseDelay={baseDelay}
            players={rows.slice(0, 3).map((r) => ({
              key: r.rank,
              player: r,
              score: r.best_score.toLocaleString(),
              meta: metaOf(r),
              onClick: () => onSelect(r),
            }))}
          />
          {rows.length > 3 && (
            <Enter order={3} baseDelay={baseDelay} className="np-panel overflow-hidden">
              <RankList
                rows={rows.slice(3).map((r) => ({
                  key: r.rank,
                  rank: r.rank,
                  player: r,
                  score: r.best_score.toLocaleString(),
                  meta: metaOf(r),
                  ratio: r.best_score / topScore,
                  onClick: () => onSelect(r),
                }))}
              />
            </Enter>
          )}
        </>
      )}
    </Reloadable>
  );
}
