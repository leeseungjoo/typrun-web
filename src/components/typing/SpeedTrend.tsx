import { useTranslation } from 'react-i18next';
import type { TrendSummary } from '../../lib/typingTrend';

interface SpeedTrendProps {
  /** lib/typingTrend 의 summarizeTrend 결과. null 이면 아무것도 그리지 않는다. */
  summary: TrendSummary | null;
  /** 타수 단위 글자 — '타' · 'WPM' */
  unit: string;
  /** account = 계정에 쌓인 기록 · browser = 이 브라우저에만 남은 기록 */
  source: 'account' | 'browser';
  /** 위에 붙이는 작은 제목(예: '한 30s') */
  label?: string;
  className?: string;
}

const WIDTH = 220;
const HEIGHT = 56;
const PAD = 8;

/** 점들을 그래프 좌표로 바꾼다. 값이 모두 같으면 가운데 높이에 가로로 놓는다. */
function toCoords(points: readonly number[]): Array<{ x: number; y: number }> {
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min;
  const stepX = points.length > 1 ? (WIDTH - PAD * 2) / (points.length - 1) : 0;
  return points.map((value, i) => ({
    x: PAD + stepX * i,
    y: span === 0 ? HEIGHT / 2 : HEIGHT - PAD - ((value - min) / span) * (HEIGHT - PAD * 2),
  }));
}

/**
 * 타수 변화 한 덩어리 — "지난번보다 +20타" 한 줄과 최근 기록 그래프.
 * 타자 테스트 결과(이번 기록이 맨 끝 점)와 내 타자 기록 화면에서 같이 쓴다.
 */
export default function SpeedTrend({ summary, unit, source, label, className = '' }: SpeedTrendProps) {
  const { t } = useTranslation();
  if (!summary) return null;

  const { delta, isBest, points, best, count } = summary;
  const isFirst = delta === null;
  const tone = isFirst ? 'first' : isBest ? 'best' : delta > 0 ? 'up' : delta < 0 ? 'down' : 'same';
  const amount = `${Math.abs(delta ?? 0)}${unit}`;
  const headline =
    tone === 'first'
      ? t(source === 'account' ? 'trend.firstAccount' : 'trend.firstBrowser')
      : tone === 'best'
        ? t('trend.best', { delta: amount })
        : tone === 'same'
          ? t('trend.same')
          : t(tone === 'up' ? 'trend.up' : 'trend.down', { delta: amount });
  const toneCls = tone === 'best' ? 'text-accent' : tone === 'up' ? 'text-emerald-300' : 'text-white';
  const coords = points.length > 1 ? toCoords(points) : [];
  const lastCoord = coords[coords.length - 1];

  return (
    <div className={`flex flex-col items-center gap-1.5 text-center ${className}`} role="status">
      {label && <div className="text-xs font-bold text-white/55">{label}</div>}
      <div className={`text-sm font-bold [word-break:keep-all] ${toneCls}`}>{headline}</div>
      {coords.length > 1 && lastCoord && (
        <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="max-w-full" aria-hidden>
          <polyline
            points={coords.map((c) => `${c.x},${c.y}`).join(' ')}
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {coords.slice(0, -1).map((c, i) => (
            <circle key={i} cx={c.x} cy={c.y} r="2.5" fill="rgba(255,255,255,0.7)" />
          ))}
          <circle cx={lastCoord.x} cy={lastCoord.y} r="5" fill="#FFB84C" stroke="#0F1226" strokeWidth="2" />
        </svg>
      )}
      {!isFirst && (
        <div className="text-[11px] text-white/50 tabular-nums">
          {t('trend.myBest', { best: `${best}${unit}` })}
          {' · '}
          {t(source === 'account' ? 'trend.countAccount' : 'trend.countBrowser', { count })}
        </div>
      )}
    </div>
  );
}
