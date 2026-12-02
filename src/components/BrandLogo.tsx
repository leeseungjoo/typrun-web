import { Link } from 'react-router-dom';

interface BrandLogoProps {
  className?: string;
}

// 메인 화면과 같은 제목 로고 그림(public/heist/ui) — 원본 크기를 적어 두어 그림이 뜨기 전에도 자리가 잡힌다
const TITLE_LOGO = { src: '/heist/ui/title_logo.webp', width: 1266, height: 522 } as const;

/**
 * 로그인·비밀번호 화면 머리에 두는 제목 로고. 누르면 홈으로 간다.
 * 예전에는 글자로 쓴 'TypRun'(보라색 Run)이라 이 화면들만 다른 사이트처럼 보였다(2026-12-02).
 */
export default function BrandLogo({ className = '' }: BrandLogoProps) {
  return (
    <Link to="/" className={`block w-fit mx-auto rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${className}`}>
      <img
        src={TITLE_LOGO.src}
        width={TITLE_LOGO.width}
        height={TITLE_LOGO.height}
        alt="TypRun"
        draggable={false}
        className="h-20 w-auto"
      />
    </Link>
  );
}
