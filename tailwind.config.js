/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // 사이트 주 색 — 도둑 런의 빨강(heistMenu.css --hm-crimson 과 같은 값). 2026-12-02 까지는 임시 보라(#6A4FFC)였고,
        // 그 탓에 로그인·내 정보·타자 테스트·배틀 대기 화면만 보라 버튼으로 따로 놀았다.
        primary: '#E63A58',
        accent: '#FFB84C',
        ink: '#0F1226',
      },
      fontFamily: {
        sans: ['Pretendard', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
