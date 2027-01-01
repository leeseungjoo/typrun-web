import { useState, type CSSProperties } from 'react';
import { pickProfileImage } from '../../api/auth';
import './nightPage.css';

const HUES = [200, 222, 250, 282, 318, 345, 20, 168]; // 이름마다 하나씩 — 밤 화면에서 튀지 않는 빛깔만

function hueOf(name: string): number {
  let sum = 0;
  for (const ch of name) sum = (sum * 31 + (ch.codePointAt(0) ?? 0)) % 9973;
  return HUES[sum % HUES.length];
}

export interface AvatarPlayer {
  nickname: string;
  profile_image_data?: string;
  profile_image?: string;
}

interface PlayerAvatarProps {
  player: AvatarPlayer;
  /** 지름(px 또는 CSS 길이) */
  size: number | string;
}

/** 프로필 그림 — 없거나 못 받으면 이름 첫 글자를 보여 준다(학교 PC 는 소셜 그림 주소를 막아 둔 곳이 있다). */
export default function PlayerAvatar({ player, size }: PlayerAvatarProps) {
  const src = pickProfileImage(player);
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  const style = { '--size': typeof size === 'number' ? `${size}px` : size, '--hue': hueOf(player.nickname) } as CSSProperties;
  return (
    <span className="np-avatar" style={style} aria-hidden="true">
      {src && src !== brokenSrc ? (
        <img src={src} alt="" onError={() => setBrokenSrc(src)} />
      ) : (
        [...player.nickname.trim()][0]?.toUpperCase() ?? '?'
      )}
    </span>
  );
}
