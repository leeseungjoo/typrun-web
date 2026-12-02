// 도둑 포즈 한 장 — 준비(살금살금)·게임오버(들킴)·신기록(환호) 화면에 놓는 장식 그림.
// 그림은 사장 생성본(디자인/20261117/배경/귀여운 도둑의 세 가지 포즈.png)을 heist-ingest 로 자른 것이다.
//
// 사용 예
//   <HeistPose pose="sneak" />                       // 최소
//   <HeistPose pose="cheer" className="h-40" />      // 높이 지정(가로는 비율대로)
import './heistMenu.css';

export type HeistPoseName = 'sneak' | 'caught' | 'cheer';
/** 포즈 그림이 있는 캐릭터 — 도둑, 탐험가(세계의 유물 · 수업 게임). */
export type HeistPoseCast = 'thief' | 'explorer';

interface PoseArt {
  file: string;
  w: number;
  h: number;
}

// 원본 픽셀 크기 — 그림이 뜨기 전에도 자리를 잡아 화면이 밀리지 않게 한다
const POSE_ART: Record<HeistPoseCast, Record<HeistPoseName, PoseArt>> = {
  thief: {
    sneak: { file: 'sneak', w: 451, h: 376 },
    caught: { file: 'caught', w: 514, h: 392 },
    cheer: { file: 'cheer', w: 399, h: 578 },
  },
  // 탐험가: 돋보기로 살피기 · 미라에게 잡혀 웃음 · 환호 (디자인/20261202 R10)
  explorer: {
    sneak: { file: 'explorer_ready', w: 448, h: 470 },
    caught: { file: 'explorer_caught', w: 467, h: 464 },
    cheer: { file: 'explorer_cheer', w: 476, h: 491 },
  },
};

/** 그 캐릭터 쌍에 포즈 그림이 있으면 그 이름을, 없으면 null(학생·병아리·신부는 포즈 그림이 없다). */
export function poseCastOf(cast: string): HeistPoseCast | null {
  return cast === 'thief' || cast === 'explorer' ? cast : null;
}

interface HeistPoseProps {
  pose: HeistPoseName;
  /** 어느 캐릭터의 포즈인지(기본 도둑) */
  cast?: HeistPoseCast;
  /** 높이 지정용(예: "h-32"). 기본은 그림 원래 크기. */
  className?: string;
}

export default function HeistPose({ pose, cast = 'thief', className = '' }: HeistPoseProps) {
  const { file, w, h } = POSE_ART[cast][pose];
  return (
    <img
      src={`/heist/pose/${file}.webp`}
      width={w}
      height={h}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`hm-pose ${className}`}
    />
  );
}
