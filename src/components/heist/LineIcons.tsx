// 글 화면(타자 테스트 · 랭킹 등)의 작은 단추에 쓰는 선 아이콘(글자색을 따라간다). 크기는 놓인 자리의 CSS 가 정한다.
// 큰 메뉴 버튼의 채운 아이콘은 HeistIcons.tsx
import type { ReactNode } from 'react';

function Line({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export const HomeIcon = () => <Line><path d="M4 11.2 12 4l8 7.2V19a1 1 0 0 1-1 1h-4.6v-5.4H9.6V20H5a1 1 0 0 1-1-1v-7.8Z" /></Line>;
export const RefreshIcon = () => <Line><path d="M19.6 12a7.6 7.6 0 1 1-2.3-5.4" /><path d="M20 3.6v4.2h-4.2" /></Line>;
export const BackIcon = () => <Line><path d="M14.5 5.5 8 12l6.5 6.5" /></Line>;
export const NextIcon = () => <Line><path d="M9.5 5.5 16 12l-6.5 6.5" /></Line>;
export const CloseIcon = () => <Line><path d="m6.5 6.5 11 11m0-11-11 11" /></Line>;
export const ChartIcon = () => <Line><path d="M4 20h16" /><path d="M7 16v-4m5 4V6m5 10V9" /></Line>;
export const SwordsIcon = () => <Line><path d="M4.5 4.5h3.2l9.6 9.6m2.2-9.6h-3.2l-3.5 3.5M9.4 12.4l-2.7 2.7" /><path d="m4.6 14.6 4.8 4.8m5.2 0 4.8-4.8M7 17l-2.6 2.6M17 17l2.6 2.6" /></Line>;
export const ChatIcon = () => <Line><path d="M20 11.4c0 3.9-3.6 7-8 7-.9 0-1.8-.1-2.6-.4L5 19.6l1.1-3.4A6.6 6.6 0 0 1 4 11.4c0-3.9 3.6-7 8-7s8 3.1 8 7Z" /></Line>;
export const GiftIcon = () => <Line><path d="M4.5 9.5h15v3.4h-15zM6 13v6.5h12V13M12 9.5v10" /><path d="M12 9.3S11.3 4.5 8.6 4.5a2.2 2.2 0 0 0-.4 4.4c1.2.3 3.8.4 3.8.4Zm0 0s.7-4.8 3.4-4.8a2.2 2.2 0 0 1 .4 4.4c-1.2.3-3.8.4-3.8.4Z" /></Line>;
export const CardIcon = () => <Line><rect x="4" y="5" width="16" height="14" rx="2.4" /><path d="m8 12.2 2.6 2.6L16 9.4" /></Line>;
export const CrownIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M3.2 7.6a1 1 0 0 1 1.6-.8L8.5 9.7l2.7-5a.9.9 0 0 1 1.6 0l2.7 5 3.7-2.9a1 1 0 0 1 1.6.8l-1.5 9.2a1.2 1.2 0 0 1-1.2 1H5.9a1.2 1.2 0 0 1-1.2-1L3.2 7.6Z" />
  </svg>
);
