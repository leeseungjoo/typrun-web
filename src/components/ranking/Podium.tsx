import { motion } from 'framer-motion';
import { useEnterMotion } from '../../lib/enterMotion';
import { CrownIcon } from '../heist/LineIcons';
import PlayerAvatar, { type AvatarPlayer } from '../heist/PlayerAvatar';
import RankMark from '../heist/RankMark';
import './ranking.css';

export interface PodiumPlayer {
  key: string | number;
  player: AvatarPlayer;
  score: string;
  meta: string;
  onClick?: () => void;
}

interface PodiumProps {
  /** 1등부터 차례로(많아야 셋) */
  players: readonly PodiumPlayer[];
  /** 1등이 몇 번째로 등장하는지 — 2·3등은 그 뒤를 잇는다 */
  firstOrder?: number;
  baseDelay?: number;
}

/**
 * 1~3등은 박스 없이 왕관·메달·프로필 테두리·점수 색으로만 구분한다(2026-11-18 사장: "박스를 빼도 괜찮을 것 같다").
 * 1등이 가운데 — 자리만 CSS 로 옮기고 읽는 순서(1·2·3등)는 그대로 둔다.
 */
export default function Podium({ players, firstOrder = 0, baseDelay = 0 }: PodiumProps) {
  return (
    <div className="rk-podium" data-count={players.length}>
      {players.map(({ key, ...p }, i) => (
        <PodiumSpot key={key} {...p} place={i + 1} order={firstOrder + i} baseDelay={baseDelay} />
      ))}
    </div>
  );
}

function PodiumSpot({
  player,
  score,
  meta,
  onClick,
  place,
  order,
  baseDelay,
}: Omit<PodiumPlayer, 'key'> & { place: number; order: number; baseDelay: number }) {
  const enter = useEnterMotion(order, baseDelay);
  const body = (
    // 호버로 살짝 뜨는 움직임은 안쪽 요소에만(바깥은 framer-motion 등장 전용 — transition 클래스 금지)
    <span className="rk-spot-in">
      <span className="rk-face">
        {place === 1 && <span className="rk-crown"><CrownIcon /></span>}
        <PlayerAvatar player={player} size="var(--face)" />
        <RankMark rank={place} />
      </span>
      <span className="rk-spot-name">{player.nickname}</span>
      <span className="rk-spot-score">{score}</span>
      <span className="rk-spot-meta">{meta}</span>
    </span>
  );
  if (!onClick) return <motion.div {...enter} className="rk-spot" data-place={place}>{body}</motion.div>;
  return (
    <motion.button type="button" {...enter} onClick={onClick} className="rk-spot" data-place={place}>
      {body}
    </motion.button>
  );
}
