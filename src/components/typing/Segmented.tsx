import type { ReactNode } from 'react';
import '../heist/nightPage.css';

interface SegOption<T> {
  value: T;
  label: ReactNode;
}

interface SegmentedProps<T extends string | number> {
  options: readonly SegOption<T>[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}

/** 여럿 중 하나 고르기(언어 · 시간 · 탭) — 타자 테스트와 랭킹이 같이 쓴다. */
export default function Segmented<T extends string | number>({ options, value, onChange, className = '' }: SegmentedProps<T>) {
  return (
    <div className={`hm-seg ${className}`}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`hm-seg-btn ${value === o.value ? 'is-active' : ''}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
