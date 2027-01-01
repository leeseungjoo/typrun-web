import './nightPage.css';

/** 순위 표시 — 1·2·3등은 금·은·동 메달, 그 아래는 숫자 */
export default function RankMark({ rank }: { rank: number }) {
  return <span className="np-rank" data-medal={rank <= 3 ? rank : undefined}>{rank}</span>;
}
