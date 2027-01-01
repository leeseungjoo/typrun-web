import PlayerAvatar, { type AvatarPlayer } from '../heist/PlayerAvatar';
import RankMark from '../heist/RankMark';
import '../heist/nightPage.css';
import './ranking.css';

export interface RankRow {
  key: string | number;
  rank: number;
  player: AvatarPlayer;
  score: string;
  meta: string;
  /** 1등에 견준 길이(0~1) */
  ratio: number;
  onClick?: () => void;
}

/** 4등부터의 목록 — 순위 · 얼굴 · 이름 · 점수를 한 줄에. 폰은 덧붙인 말을 점수 아래로 내린다 */
export default function RankList({ rows }: { rows: readonly RankRow[] }) {
  return (
    <ul className="rk-list">
      {rows.map((r) => {
        const cells = (
          <>
            <RankMark rank={r.rank} />
            <PlayerAvatar player={r.player} size={36} />
            <span className="rk-row-name">{r.player.nickname}</span>
            <span className="np-bar" aria-hidden="true"><i style={{ width: `${r.ratio * 100}%` }} /></span>
            <span className="rk-row-score"><b>{r.score}</b><small>{r.meta}</small></span>
          </>
        );
        return (
          <li key={r.key}>
            {r.onClick ? <button type="button" className="rk-row" onClick={r.onClick}>{cells}</button> : <div className="rk-row">{cells}</div>}
          </li>
        );
      })}
    </ul>
  );
}
