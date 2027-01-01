// 도둑 런 사이트 배경 — 화면 성격에 따라 갈아 끼운다(2026-11-17 사장, 사이 화면의 밤 도시는 2027-01-01). 성격을 나누는 규칙은 backdropTone.ts
import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import HeistDemoScene from './HeistDemoScene';
import NightCity from './NightCity';
import { backdropTone, GAME_OVER_PATH } from './backdropTone';
import { readLastCast } from '../game/heist/heistCast';
import { endingFromState } from '../../lib/roundEnding';
import { readPendingResult } from '../../lib/pendingResult';
import './heistMenu.css';

const RELICS_KEYART_SRC = '/heist/bg/keyart_relics.webp';
const STAR_COUNT = 44;
const SKY_BOTTOM_PCT = 48; // 그림에서 하늘이 끝나는 높이(%). 별은 이 위에만 뿌린다

interface BackdropStar {
  left: number; // %
  top: number; // %
  size: number; // px
  dur: number; // s
  delay: number; // s (음수 — 첫 프레임부터 제각각 반짝이게)
  max: number; // 최대 밝기
}

function buildStars(): BackdropStar[] {
  return Array.from({ length: STAR_COUNT }, () => {
    const dur = 3 + Math.random() * 5;
    return {
      left: Math.random() * 100,
      top: Math.random() * SKY_BOTTOM_PCT,
      size: Math.random() < 0.18 ? 3 : Math.random() < 0.5 ? 2 : 1.5,
      dur,
      delay: -Math.random() * dur,
      max: 0.45 + Math.random() * 0.5,
    };
  });
}

export default function HeistBackdrop() {
  const { pathname, state } = useLocation();
  const tone = backdropTone(pathname);
  // 방금 한 판이 성공이었는지 — 화면을 옮길 때만 읽는다(결과를 저장하고 나면 붙들어 둔 값이 지워진다)
  const isEscaped = useMemo(
    () => pathname.startsWith(GAME_OVER_PATH) && endingFromState(state ?? readPendingResult()) === 'escaped',
    [pathname, state],
  );

  if (tone === 'none') return <div className="hm-backdrop" data-tone="none" aria-hidden="true" />;

  if (tone === 'run') {
    const isGameOver = pathname.startsWith(GAME_OVER_PATH);
    // 종료화면은 방금 한 리그의 캐릭터가 쫓기는(성공한 판이면 따돌린) 장면, 메인은 언제나 도둑
    const mood = !isGameOver ? 'attract' : isEscaped ? 'escaped' : 'chased';
    const cast = isGameOver ? readLastCast() : 'thief';
    return (
      <div className="hm-backdrop" data-tone="run" aria-hidden="true">
        {/* key = 분위기가 바뀌면 씬을 새로 시작한다(가짜 카운터가 이어지면 꼬리와 넘어짐이 어긋난다) */}
        <HeistDemoScene key={mood} mood={mood} cast={cast} />
        <div className="hm-backdrop-veil" />
      </div>
    );
  }

  return (
    <div className="hm-backdrop" data-tone={tone} aria-hidden="true">
      {tone === 'relics' ? <RelicsKeyArt /> : <NightCity hasPetals={tone === 'page'} />}
      <Stars />
      <div className="hm-backdrop-veil" />
    </div>
  );
}

function RelicsKeyArt() {
  // 그림을 못 받으면(오프라인·경로 오류) 깨진 그림 표시 대신 밤하늘 바탕만 남긴다
  const [isArtBroken, setIsArtBroken] = useState(false);
  if (isArtBroken) return null;
  return <img className="hm-backdrop-art" src={RELICS_KEYART_SRC} alt="" decoding="async" draggable={false} onError={() => setIsArtBroken(true)} />;
}

function Stars() {
  const stars = useMemo(buildStars, []);
  return stars.map((s, i) => (
    <span
      key={i}
      className="hm-star"
      style={{
        left: `${s.left}%`,
        top: `${s.top}%`,
        width: `${s.size}px`,
        height: `${s.size}px`,
        ['--hm-star-dur' as string]: `${s.dur}s`,
        ['--hm-star-delay' as string]: `${s.delay}s`,
        ['--hm-star-max' as string]: `${s.max}`,
      }}
    />
  ));
}
