// 빌드타임 SEO 사전 렌더 — 네이버·구글 크롤러가 JS 실행 전에 읽는 HTML 을 생성한다.
// (네이버 Yeti 는 2022년부터 Chromium 렌더링을 하지만, 사전 렌더 HTML 이 여전히 1차 판단 근거다.
//  네이버는 SSR/사전 렌더를 권장한다 — 크롤러와 사용자에게 "같은 내용의 다른 표현"이어야 클로킹이 아니다.)
//
// vite build 후 dist/index.html 셸을 읽어 다음을 생성한다:
//   dist/index.html          /            (en, 자기 canonical)
//   dist/kr/index.html       /kr          (ko, 한국어 메인)
//   dist/test/index.html     /test        (en)
//   dist/kr/test/index.html  /kr/test     (ko)
//   dist/kr/league/19/index.html  /kr/league/19  (ko — 한글 타자연습 리그 착지 페이지, 단독)
//   dist/kr/school/index.html     /kr/school     (ko — 선생님용 교실 모드 소개, React SchoolPage 와 같은 내용)
//   dist/school/index.html        /school        (en — 위의 영어판. 문구는 화면 사전 en.ts classroom.* 과 글자까지 같다)
//   dist/kr/kiosk/index.html      /kr/kiosk      (ko — 행사·렌탈 소개, React KioskPage 와 같은 내용)
//   dist/kr/privacy/index.html, dist/kr/terms/index.html   (ko 법적 고지 — 신뢰 신호)
//   dist/privacy/index.html  영어 요약 + 한국어 정본 (정본이 한국어라 canonical 은 /kr/privacy)
//   dist/terms/index.html    (본문이 한국어이므로 /kr/terms 로 canonical 통합)
//   dist/app.html            사전 렌더 대상이 아닌 앱 라우트용 폴백 셸 (noindex, canonical 없음)
//   dist/sitemap.xml         canonical URL 만 + lastmod (수기 관리 폐지)
//
// 본문은 #root 안에 주입 — React createRoot().render() 가 마운트 시 통째로 교체한다.
// nginx try_files 가 경로별 파일을 서빙하고, 미매칭 경로는 app.html(noindex) 로 폴백한다.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DIST = join(HERE, '..', 'dist');
// 화면(PrivacyPage.tsx)과 같은 파일을 읽는다 — 영어 요약을 두 군데에 적지 않는다
const PRIVACY_EN = JSON.parse(readFileSync(join(HERE, '../src/lib/privacySummaryEn.json'), 'utf8'));
const CONTACT_EMAIL = 'lsj@kioskprogram.com'; // src/lib/legal.ts 와 같은 값
const ORIGIN = 'https://typrun.com';
const BUILD_DATE = new Date().toISOString().slice(0, 10);
// 공유 미리보기 그림(1200x630) — 페이지 언어별 문구판. 셸(index.html)·app.html 폴백은 글자 없는 중립판
// (app.html 은 /kr/class/… 같은 한국어 링크와 영문 링크가 함께 쓰므로). 그림을 바꿀 땐 파일 이름도 바꿔 공유 캐시를 피한다.
const OG_IMAGE = { ko: `${ORIGIN}/og/typrun-heist-ko.jpg`, en: `${ORIGIN}/og/typrun-heist-en.jpg` };

const OPERATOR_FOOTER_KO =
  '<a href="/kr/school">선생님용 교실 모드</a> · <a href="/kr/kiosk">행사·렌탈</a> · ' +
  '<a href="/kr/privacy">개인정보처리방침</a> · <a href="/kr/terms">이용약관</a> · ' +
  '운영사: Typ Run (<a href="https://kioskprogram.com" rel="noopener">kioskprogram.com</a>) · ' +
  '<a href="https://sayihello.com" rel="noopener">sayihello</a> · © 2026 Typ Run';
const OPERATOR_FOOTER_EN =
  '<a href="/school">For teachers</a> · <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms</a> · ' +
  'Operator: Typ Run (<a href="https://kioskprogram.com" rel="noopener">kioskprogram.com</a>) · ' +
  '<a href="https://sayihello.com" rel="noopener">sayihello</a> · © 2026 Typ Run';

/** 선생님 안내의 두 언어 주소 */
const SCHOOL_PAIR = { en: `${ORIGIN}/school`, ko: `${ORIGIN}/kr/school` };

/**
 * 페이지 정의.
 * - title 은 25~40자, 주 키워드 1회 + 브랜드 1회 (키워드 반복·홍보문구 나열은 네이버 감점 항목)
 * - description 은 60~80자, 페이지마다 고유
 * - hreflang: null 이면 상호 참조 쌍이 없는 페이지 → 셸의 hreflang 3줄을 삭제한다
 * - sitemap: false 면 sitemap 에 넣지 않는다(canonical 이 다른 URL 을 가리키는 중복 페이지)
 * - 본문은 실제 서비스에 존재하는 기능만 서술한다(없는 기능을 쓰면 낚시성 판정 + 즉시 이탈)
 */
const PAGES = [
  {
    out: 'index.html',
    lang: 'en',
    canonical: `${ORIGIN}/`,
    hreflang: { en: `${ORIGIN}/`, ko: `${ORIGIN}/kr` },
    priority: '1.0',
    title: 'TypRun — Free Online Typing Game &amp; Multiplayer Battle',
    description:
      'Free browser typing game with real-time multiplayer battles. Measure your WPM and accuracy, then climb the monthly leaderboard — no install, no signup.',
    ogLocale: 'en_US',
    ogLocaleAlt: 'ko_KR',
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'TypRun',
      alternateName: ['TypRun typing game', '타입런', '타입런 타자게임'],
      url: `${ORIGIN}/`,
      applicationCategory: 'GameApplication',
      operatingSystem: 'Web',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description:
        'Free browser typing game with real-time multiplayer battles, WPM measurement and a monthly leaderboard.',
      inLanguage: ['en', 'ko'],
      publisher: { '@type': 'Organization', name: 'Typ Run', url: 'https://kioskprogram.com' },
    },
    body: `
      <nav aria-label="Main">
        <a href="/test">Typing Test</a>
        <a href="/kr">한국어</a>
      </nav>
      <main>
        <h1>Free Online Typing Game and Multiplayer Typing Battles — TypRun</h1>
        <p>TypRun is a free typing game that runs in your browser — no install, no signup.
           Type the falling words before they pile up, race a friend in real time, check your
           WPM and accuracy in the typing test, and climb the leaderboard that resets on the
           1st of every month.</p>
        <h2>Typing speed test — WPM and accuracy</h2>
        <p>Choose 15, 30 or 60 seconds and get words per minute, accuracy and consistency.
           Korean and English word sets are both supported.</p>
        <h2>Real-time battles and typing race</h2>
        <p>Send an invite link and battle head to head, or run the race mode and finish the word
           list as fast as you can.</p>
      </main>
      <footer>${OPERATOR_FOOTER_EN}</footer>`,
  },
  {
    out: 'kr/index.html',
    lang: 'ko',
    canonical: `${ORIGIN}/kr`,
    hreflang: { en: `${ORIGIN}/`, ko: `${ORIGIN}/kr` },
    priority: '0.9',
    title: '무료 타자게임 · 온라인 타자연습 — 타입런(TypRun)',
    description:
      '설치와 회원가입 없이 브라우저에서 바로 하는 무료 타자게임. 한글 타수와 영타 WPM을 재고, 친구와 실시간으로 대결합니다.',
    ogLocale: 'ko_KR',
    ogLocaleAlt: 'en_US',
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: '타입런(TypRun)',
      alternateName: ['타입런', 'TypRun', '타입런 타자게임'],
      url: `${ORIGIN}/kr`,
      applicationCategory: 'GameApplication',
      operatingSystem: 'Web',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
      description:
        '무료 온라인 타자게임 — 떨어지는 단어를 입력하는 게임, 타자 속도 테스트, 실시간 대결, 월간 랭킹.',
      inLanguage: ['ko', 'en'],
      publisher: { '@type': 'Organization', name: 'Typ Run', url: 'https://kioskprogram.com' },
    },
    body: `
      <nav aria-label="주 메뉴">
        <a href="/kr/test">타자 속도 테스트</a>
        <a href="/kr/league/19">한글 타자연습 리그</a>
        <a href="/">English</a>
      </nav>
      <main>
        <h1>무료 타자게임과 온라인 타자연습 — 타입런(TypRun)</h1>
        <p>타입런은 설치도 회원가입도 없이 브라우저에서 바로 시작하는 무료 타자게임입니다.
           위에서 떨어지는 단어를 입력해 없애는 방식이라 타자연습이 게임처럼 진행되고,
           1분에 맞힌 단어 수와 정확도가 기록됩니다.</p>
        <h2>게임 모드</h2>
        <p>떨어지는 단어를 입력하는 기본 게임, 시간을 정해 속도를 재는 타자 속도 테스트,
           단어를 모두 입력해 결승선까지 달리는 타자 레이스, 초대 링크로 친구와 겨루는
           실시간 대결, 모바일 전용 탭 러너를 제공합니다.</p>
        <h2>주제별 리그</h2>
        <p>생초보 한글부터 <a href="/kr/league/19">한글 타자연습</a>, 영어 단어, 아이돌, 사자성어까지
           주제별 리그에서 원하는 단어로 연습할 수 있습니다. 리그마다 난이도가 다르게 설정되어 있습니다.</p>
        <h2>랭킹과 시즌</h2>
        <p>랭킹은 매월 1일 초기화되어 누구나 새로 도전할 수 있습니다. 로그인 없이도 플레이할 수
           있고, 로그인하면 기록이 저장되어 월간 랭킹에 집계됩니다.</p>
      </main>
      <footer>${OPERATOR_FOOTER_KO}</footer>`,
  },
  {
    out: 'test/index.html',
    lang: 'en',
    canonical: `${ORIGIN}/test`,
    hreflang: { en: `${ORIGIN}/test`, ko: `${ORIGIN}/kr/test` },
    priority: '0.8',
    title: 'Typing Speed Test — Measure Your WPM Free | TypRun',
    description:
      'Free typing speed test in 15, 30 or 60 seconds. Measure WPM, accuracy and consistency, then compare on the monthly leaderboard.',
    ogLocale: 'en_US',
    ogLocaleAlt: 'ko_KR',
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'TypRun Typing Test',
      url: `${ORIGIN}/test`,
      applicationCategory: 'GameApplication',
      operatingSystem: 'Web',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: 'Free typing speed test — 15, 30 or 60 seconds. WPM, accuracy and consistency.',
      inLanguage: ['en', 'ko'],
    },
    body: `
      <nav aria-label="Main">
        <a href="/">Home</a>
        <a href="/kr/test">한국어</a>
      </nav>
      <main>
        <h1>Typing Speed Test — WPM, Accuracy and Consistency</h1>
        <p>Pick 15, 30 or 60 seconds (30 is the default) and start typing. TypRun measures words
           per minute, accuracy and consistency in real time and saves your personal best.
           English and Korean word sets are both supported — no signup required.</p>
        <h2>What the numbers mean</h2>
        <p>WPM counts every five correct characters as one word, accuracy is the share of correct
           keystrokes, and consistency shows how steady your pace stays. Press Tab to retake.</p>
      </main>
      <footer>${OPERATOR_FOOTER_EN}</footer>`,
  },
  {
    out: 'kr/test/index.html',
    lang: 'ko',
    canonical: `${ORIGIN}/kr/test`,
    hreflang: { en: `${ORIGIN}/test`, ko: `${ORIGIN}/kr/test` },
    priority: '0.8',
    title: '타자 속도 테스트 — 타수·정확도 무료 측정 | 타입런',
    description:
      '15·30·60초 중 원하는 시간으로 타자 속도를 측정합니다. 한글 분당 타수와 영문 WPM, 정확도와 균일도를 함께 확인하세요.',
    ogLocale: 'ko_KR',
    ogLocaleAlt: 'en_US',
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: '타입런 타자 속도 테스트',
      url: `${ORIGIN}/kr/test`,
      applicationCategory: 'GameApplication',
      operatingSystem: 'Web',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
      description: '무료 타자 속도 테스트 — 15·30·60초, 분당 타수·WPM·정확도·균일도 측정.',
      inLanguage: ['ko', 'en'],
    },
    body: `
      <nav aria-label="주 메뉴">
        <a href="/kr">홈</a>
        <a href="/test">English</a>
      </nav>
      <main>
        <h1>타자 속도 테스트 — 분당 타수와 정확도 무료 측정</h1>
        <p>15초·30초·60초 중 원하는 시간을 고르고(기본 30초) 아무 키나 누르면 측정이 시작됩니다.
           한글은 분당 타수, 영어는 WPM으로 속도를 계산하고 정확도와 균일도, 정타·오타 수까지
           함께 보여줍니다. 회원가입 없이 무료로 이용할 수 있습니다.</p>
        <h2>측정 항목</h2>
        <p>분당 타수와 WPM은 정확히 입력한 양을 기준으로 계산하고, 정확도는 전체 입력 중 정타
           비율, 균일도는 속도가 얼마나 일정했는지를 뜻합니다. Tab 키로 언제든 다시 시작합니다.</p>
        <h2>기록 저장과 리더보드</h2>
        <p>로그인하면 테스트 기록이 저장되고 내 통계와 타자 리더보드에서 다른 이용자와 비교할 수
           있습니다. 랭킹은 매월 1일 초기화됩니다.</p>
      </main>
      <footer>${OPERATOR_FOOTER_KO}</footer>`,
  },
  {
    out: 'kr/privacy/index.html',
    lang: 'ko',
    canonical: `${ORIGIN}/kr/privacy`,
    hreflang: null,
    priority: '0.4',
    title: '개인정보처리방침 — 타입런(TypRun)',
    description:
      '타입런(typrun.com)이 수집하는 개인정보 항목과 이용 목적, 보유 기간, 이용자의 권리와 문의 창구를 안내합니다.',
    ogLocale: 'ko_KR',
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: '개인정보처리방침 — 타입런(TypRun)',
      url: `${ORIGIN}/kr/privacy`,
      inLanguage: 'ko',
      isPartOf: { '@type': 'WebSite', name: '타입런(TypRun)', url: `${ORIGIN}/kr` },
    },
    body: `
      <nav aria-label="주 메뉴">
        <a href="/kr">홈</a>
        <a href="/kr/terms">이용약관</a>
      </nav>
      <main>
        <h1>개인정보처리방침</h1>
        <p>Typ Run(typrun.com, 이하 “서비스”)는 이용자의 개인정보를 중요하게 생각하며,
           「개인정보 보호법」 등 관련 법령을 준수합니다. 본 방침은 서비스가 어떤 개인정보를
           어떤 목적으로 수집·이용하며 어떻게 보호하는지 설명합니다.</p>
        <h2>1. 수집하는 개인정보 항목</h2>
        <p>이메일 회원가입 시 이메일·비밀번호(암호화 저장)·닉네임, 소셜 로그인 시 제공사
           식별자와 제공사가 전달한 이메일·닉네임·프로필 이미지, 선택 항목으로 자기소개와
           프로필 이미지를 수집합니다. 게임 이용 시 점수·정확도·타수(WPM)·콤보·플레이 시간이
           자동 생성되며, 경품 당첨 시 상품 발송용 이메일, 문의 접수 시 이름과 회신용 연락처를
           받습니다. 부정 이용·도배 방지를 위해 접속 IP 주소를 자동 수집합니다.
           이용 통계를 위해 이용한 페이지 주소와 시각, 들어온 경로, 게임 종류·리그·판 길이, 주요 기능을
           쓴 기록, 브라우저 탭마다 새로 만드는 임의의 번호, 화면·브라우저 언어, 시간대, 터치 화면 여부를
           자동 수집하며, 로그인한 회원은 계정에 연결되어 저장될 수 있습니다.
           교실 모드에서는 수업을 만드는 선생님(회원)의 수업 이름과 선택한 리그, 수업에 참여하는
           학생(비회원)이 직접 입력한 번호 또는 별명과 게임 기록, 같은 기기의 기록을 묶기 위한
           무작위 기기 토큰을 저장하며, 학생의 계정·이름·연락처는 받지 않습니다.</p>
        <h2>2. 개인정보의 수집·이용 목적</h2>
        <p>회원 식별과 로그인 유지, 타자 게임 서비스 제공과 점수 기록 및 리그·랭킹 운영,
           경품 추첨과 당첨 안내, 친구 추천 이벤트 집계, 문의 응대, 매크로·도배 등 부정 이용
           방지와 서비스 안정성 확보, 이용 통계 분석과 서비스 개선을 목적으로 이용합니다.</p>
        <h2>3. 보유 및 이용 기간</h2>
        <p>개인정보는 수집·이용 목적이 달성되거나 회원 탈퇴 시 지체 없이 파기합니다. 단 관련
           법령에 따라 보존이 필요한 경우 해당 기간 동안 보관합니다. 게임 기록·랭킹은 회원
           탈퇴 시까지 보관하며 통계는 익명 처리 후 보관할 수 있습니다. 교실 모드 수업과 학생
           기록은 수업을 만든 날부터 30일 뒤 자동 삭제됩니다.</p>
        <h2>4. 제3자 제공 및 처리위탁</h2>
        <p>서비스는 이용자의 개인정보를 외부에 판매하거나 제공하지 않습니다. 다만 소셜
           로그인(카카오·구글·네이버) 인증과 회원 인증·비밀번호 재설정·문의 회신 메일 발송을
           위한 위탁·연동이 이루어질 수 있으며, 변경 시 본 방침을 통해 사전 고지합니다.</p>
        <h2>5. 이용자의 권리와 행사 방법</h2>
        <p>이용자는 언제든지 자신의 개인정보를 열람·정정·삭제하거나 처리정지를 요청할 수
           있습니다. 닉네임·자기소개·프로필 이미지·이메일은 프로필 화면에서 직접 수정할 수
           있으며, 회원 탈퇴 및 기타 요청은 아래 연락처로 문의해 주시기 바랍니다.</p>
        <h2>6. 안전성 확보 조치</h2>
        <p>비밀번호는 복호화 불가능한 방식으로 암호화하여 저장하고, 통신 구간에 SSL/TLS
           암호화를 적용하며, 접근 권한을 최소화하고 관리자 인증을 적용합니다.</p>
        <h2>7. 개인정보 보호책임자</h2>
        <p>운영 주체는 Typ Run이며, 개인정보 처리에 관한 문의·불만·피해 구제는
           lsj@kioskprogram.com 으로 연락해 주시기 바랍니다.</p>
        <h2>8. 권익 침해 구제 방법</h2>
        <p>개인정보 침해 상담·신고가 필요한 경우 개인정보분쟁조정위원회(privacy.go.kr,
           1833-6972), 개인정보침해신고센터(privacy.kisa.or.kr, 118), 대검찰청
           사이버수사과(spo.go.kr, 1301), 경찰청 사이버수사국(ecrm.police.go.kr, 182)에
           문의할 수 있습니다.</p>
        <h2>9. 방침의 변경</h2>
        <p>본 개인정보처리방침은 법령·서비스 변경에 따라 개정될 수 있으며, 변경 시 서비스 내
           공지를 통해 안내합니다.</p>
      </main>
      <footer>${OPERATOR_FOOTER_KO}</footer>`,
  },
  {
    out: 'kr/terms/index.html',
    lang: 'ko',
    canonical: `${ORIGIN}/kr/terms`,
    hreflang: null,
    priority: '0.4',
    title: '이용약관 — 타입런(TypRun)',
    description:
      '타입런 서비스 이용약관. 회원가입과 계정 관리, 이용자의 의무, 경품 이벤트, 이용 제한과 면책 범위를 규정합니다.',
    ogLocale: 'ko_KR',
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: '이용약관 — 타입런(TypRun)',
      url: `${ORIGIN}/kr/terms`,
      inLanguage: 'ko',
      isPartOf: { '@type': 'WebSite', name: '타입런(TypRun)', url: `${ORIGIN}/kr` },
    },
    body: `
      <nav aria-label="주 메뉴">
        <a href="/kr">홈</a>
        <a href="/kr/privacy">개인정보처리방침</a>
      </nav>
      <main>
        <h1>이용약관</h1>
        <h2>제1조 (목적)</h2>
        <p>본 약관은 Typ Run(typrun.com, 이하 “서비스”)가 제공하는 타자 게임, 랭킹·리그,
           경품 추첨 및 친구 추천 이벤트 등 일체의 서비스 이용에 관한 운영자와 이용자 간의
           권리·의무 및 책임 사항을 규정함을 목적으로 합니다.</p>
        <h2>제2조 (회원가입 및 계정)</h2>
        <p>이용자는 이메일 또는 소셜 로그인(카카오·구글·네이버)으로 회원가입할 수 있습니다.
           이메일 가입 시 이메일 인증을 완료해야 정상적으로 로그인할 수 있으며, 계정 정보는
           본인이 관리할 책임이 있고 타인에게 양도·대여할 수 없습니다.</p>
        <h2>제3조 (이용자의 의무)</h2>
        <p>매크로·자동 입력 등 비정상적인 방법으로 점수·랭킹을 조작하는 행위, 닉네임·자기소개에
           욕설·비방·음란물 등 타인의 권리를 침해하는 내용을 사용하는 행위, 타인의 계정을
           도용하거나 서비스 운영을 방해하는 행위, 문의·신고 기능을 도배하거나 허위 사실을
           접수하는 행위를 하여서는 안 됩니다.</p>
        <h2>제4조 (경품 및 이벤트)</h2>
        <p>경품 추첨은 공지된 기간·조건에 따라 진행되며, 상품 발송을 위해 당첨자의 이메일 등
           연락 정보가 필요할 수 있습니다. 부정한 방법으로 참여하거나 당첨된 경우 당첨과 보상은
           취소될 수 있고, 경품의 종류·수량·일정은 운영 사정에 따라 변경될 수 있습니다.</p>
        <h2>제5조 (서비스의 제공 및 변경)</h2>
        <p>운영자는 서비스의 내용·기능을 개선하기 위해 일부를 변경하거나, 운영상·기술상
           필요에 따라 서비스의 전부 또는 일부를 중단할 수 있습니다. 중대한 변경 시 사전에
           공지합니다.</p>
        <h2>제6조 (이용 제한)</h2>
        <p>이용자가 본 약관 또는 관련 법령을 위반한 경우, 운영자는 사전 통지 후(긴급한 경우
           통지 없이) 게시물 삭제, 점수·랭킹 초기화, 이용 정지 또는 계정 해지 등의 조치를 취할
           수 있습니다.</p>
        <h2>제7조 (면책)</h2>
        <p>천재지변·정전·외부 서비스 장애 등 운영자의 통제 범위를 벗어난 사유로 인한 손해와,
           이용자 본인의 부주의로 발생한 손해에 대해서는 책임을 지지 않습니다.</p>
        <h2>제8조 (약관의 변경 및 준거법)</h2>
        <p>본 약관은 관련 법령에 따라 변경될 수 있으며, 변경 시 서비스 내 공지를 통해 알립니다.
           명시되지 않은 사항은 관련 법령 및 상관례에 따르며, 분쟁은 대한민국 법을 준거법으로
           합니다.</p>
      </main>
      <footer>${OPERATOR_FOOTER_KO}</footer>`,
  },
  {
    out: 'kr/league/19/index.html',
    lang: 'ko',
    canonical: `${ORIGIN}/kr/league/19`,
    hreflang: null,
    priority: '0.7',
    title: '한글 타자연습 게임 — 한글 타자 리그 | 타입런',
    description:
      '일상 한글 단어와 속담 343개로 하는 무료 한글 타자연습 게임. 받침과 띄어쓰기까지 연습하고 월간 랭킹에 도전하세요.',
    ogLocale: 'ko_KR',
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: '한글 타자연습 게임 — 한글 타자 리그 | 타입런',
      url: `${ORIGIN}/kr/league/19`,
      inLanguage: 'ko',
      isPartOf: { '@type': 'WebSite', name: '타입런(TypRun)', url: `${ORIGIN}/kr` },
      about: { '@type': 'Thing', name: '한글 타자연습' },
    },
    body: `
      <nav aria-label="주 메뉴">
        <a href="/kr">홈</a>
        <a href="/kr/league">리그 전체</a>
        <a href="/kr/test">타자 속도 테스트</a>
      </nav>
      <main>
        <h1>한글 타자연습 게임 — 한글 타자 리그</h1>
        <p>한글 타자 리그는 일상에서 자주 쓰는 한글 단어와 속담 343개로 타자연습을 하는 타입런의 랭킹
           리그입니다. 화면 위에서 떨어지는 단어를 그대로 입력해 없애는 방식이라, 자판을 외우는
           단계를 지난 분이 속도와 정확도를 함께 끌어올리기에 알맞습니다. 설치나 회원가입 없이
           브라우저에서 바로 시작할 수 있습니다.</p>
        <h2>어떤 단어가 나오나요</h2>
        <p>학교·하늘·친구 같은 두세 글자 단어부터 도서관·놀이터·지하철역 같은 네다섯 글자 단어,
           닭갈비·괜찮다·읽다처럼 겹받침이 들어간 단어, 떡볶이·쌀밥·꽃다발처럼 쌍자음이 들어간
           단어, 두근두근·알록달록 같은 의성어·의태어, 그리고 “티끌 모아 태산”, “천 리 길도 한
           걸음부터” 같은 속담 서른 개가 섞여 나옵니다. 긴 단어일수록 점수가 높고, 연속으로
           맞히면 콤보 배율이 붙습니다.</p>
        <h2>랭킹과 대결</h2>
        <p>로그인하면 점수가 저장되어 매월 1일 초기화되는 월간 랭킹에 집계됩니다. 같은 리그에서
           2인 실시간 배틀을 하거나, 초대 링크를 보내 친구와 1:1로 겨룰 수도 있습니다. 게임이
           끝나면 지금 점수로 몇 위인지 바로 보여 드립니다.</p>
      </main>
      <footer>${OPERATOR_FOOTER_KO}</footer>`,
  },
  {
    // ⚠ React SchoolPage(src/pages/SchoolPage.tsx · i18n classroom.*) 와 같은 내용을 유지할 것 — 패리티
    out: 'kr/school/index.html',
    lang: 'ko',
    canonical: `${ORIGIN}/kr/school`,
    hreflang: SCHOOL_PAIR,
    priority: '0.7',
    title: '학교 수업용 타자연습 — 교실 모드 | 타입런',
    description:
      '링크 하나로 반 전체가 같은 리그에서 겨루는 무료 타자연습 수업 도구. 학생은 가입 없이 번호만 입력하고 반 랭킹은 전자칠판에 띄웁니다.',
    ogLocale: 'ko_KR',
    ogLocaleAlt: 'en_US',
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: '학교 수업용 타자연습 — 교실 모드 | 타입런',
      url: `${ORIGIN}/kr/school`,
      inLanguage: 'ko',
      isPartOf: { '@type': 'WebSite', name: '타입런(TypRun)', url: `${ORIGIN}/kr` },
      about: { '@type': 'Thing', name: '타자연습 수업' },
      audience: { '@type': 'EducationalAudience', educationalRole: 'teacher' },
    },
    body: `
      <nav aria-label="주 메뉴">
        <a href="/kr">홈</a>
        <a href="/kr/league">리그 전체</a>
        <a href="/kr/league/19">한글 타자연습 리그</a>
      </nav>
      <main>
        <p>선생님용 · 무료</p>
        <h1>수업에 바로 쓰는 타자연습</h1>
        <p>타입런 교실 모드 — 링크 하나로 반 전체가 같은 리그에 들어오고, 전자칠판에 반 랭킹이
           실시간으로 올라갑니다. 설치도, 학생 회원가입도 필요 없어요.</p>
        <p>이미 여러 학교에서 수업 시간에 타입런을 쓰고 있어요.</p>
        <h2>수업 준비는 3단계</h2>
        <ol>
          <li><h3>리그 고르고 수업 만들기</h3>
            <p>구글·카카오·네이버로 로그인하고 수업 이름과 리그를 고르면 수업 코드가 나와요.</p></li>
          <li><h3>링크·QR·코드 공유</h3>
            <p>패들렛·클래스룸·학급 단톡에 링크를 붙이거나 칠판에 코드를 적어 주세요.
               학생은 번호만 입력하면 바로 시작해요.</p></li>
          <li><h3>전자칠판에 반 랭킹 띄우기</h3>
            <p>반 랭킹 화면은 5초마다 자동으로 바뀌어요. 수업이 끝나면 기록을 CSV로 내려받을 수 있어요.</p></li>
        </ol>
        <h2>학교에서 쓰기 좋은 이유</h2>
        <ul>
          <li><h3>설치 없이 브라우저로</h3><p>크롬북·태블릿·컴퓨터실 PC 어디서나 열려요.</p></li>
          <li><h3>학생 개인정보 수집 없음</h3>
            <p>학생은 가입하지 않고 번호나 별명만 입력해요. 이름 대신 번호를 쓰도록 안내해 주세요.</p></li>
          <li><h3>기록은 30일 뒤 자동 삭제</h3><p>반 랭킹과 기록은 수업을 만든 날부터 30일 동안만 보관돼요.</p></li>
          <li><h3>한글·영어·예방교육 리그</h3>
            <p>한글 타자연습과 초등 영단어에 학교폭력·사이버폭력·디지털 시민성·마약 예방 리그까지 있어요.</p></li>
        </ul>
        <h2>수업에 어울리는 리그</h2>
        <p>타자를 연습하는 동안 예방교육 표어가 손에 익도록 만든 리그도 있어요.</p>
        <p><a href="/kr/league/19">한글 타자연습</a> · 초등(고학년) 영단어 · 초등(저학년) 영단어 ·
           학교폭력 예방 · 사이버폭력 예방 · 디지털 시민성 · 마약·약물 예방 · 불법 도박 근절 캠페인</p>
        <h2>자주 묻는 질문</h2>
        <dl>
          <dt>학생도 회원가입을 해야 하나요?</dt>
          <dd>아니요. 학생은 수업 링크로 들어와 번호나 별명만 입력하면 됩니다. 수업을 만드는 선생님만 로그인해요.</dd>
          <dt>한 반에 몇 명까지 되나요?</dt>
          <dd>한 수업에 최대 200명까지 참여할 수 있어요. 반 랭킹 화면에는 상위 30명이 보이고, CSV에는 참여한 학생 전체가 담겨요.</dd>
          <dt>비용이 드나요?</dt>
          <dd>무료예요.</dd>
          <dt>수업 중에 기록을 멈출 수 있나요?</dt>
          <dd>반 랭킹 화면에서 수업 마치기를 누르면 더 이상 기록이 올라가지 않아요. 다시 열 수도 있어요.</dd>
          <dt>모르는 사람이 수업에 들어오면 어떻게 하나요?</dt>
          <dd>학생이 다 들어온 뒤 반 랭킹 화면에서 입장 잠그기를 누르면 새로 들어올 수 없어요. 이미 참여한 학생은
             계속할 수 있고, 일주일 넘게 쓰지 않은 수업은 저절로 잠겨서 선생님이 다시 열 때까지 아무도 새로 들어올 수 없어요.</dd>
        </dl>
        <h2>학교 축제·행사에는 키오스크로</h2>
        <p>타입런을 키오스크와 기계식 키보드째 빌려 드려요. 단어는 행사에 맞춰 바꿀 수 있어요.
           <a href="/kr/kiosk">행사·렌탈 안내 보기 →</a></p>
      </main>
      <footer>${OPERATOR_FOOTER_KO}</footer>`,
  },
  {
    // ⚠ 화면 사전 en.ts classroom.* 과 글자까지 같아야 한다 — 패리티(scripts/schoolPage.test.mjs 가 본다)
    out: 'school/index.html',
    lang: 'en',
    canonical: `${ORIGIN}/school`,
    hreflang: SCHOOL_PAIR,
    priority: '0.7',
    title: 'Free Typing Game for the Classroom — TypRun for Teachers',
    description:
      'Create a class, share one link and show a live typing leaderboard on your board. Works in the browser, free, and students do not need accounts.',
    ogLocale: 'en_US',
    ogLocaleAlt: 'ko_KR',
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Free Typing Game for the Classroom — TypRun for Teachers',
      url: `${ORIGIN}/school`,
      inLanguage: 'en',
      isPartOf: { '@type': 'WebSite', name: 'TypRun', url: `${ORIGIN}/` },
      about: { '@type': 'Thing', name: 'Typing practice in class' },
      audience: { '@type': 'EducationalAudience', educationalRole: 'teacher' },
    },
    body: `
      <nav aria-label="Main">
        <a href="/">Home</a>
        <a href="/test">Typing Test</a>
        <a href="/kr/school" lang="ko" hreflang="ko">한국어</a>
      </nav>
      <main>
        <p>For teachers · Free</p>
        <h1>A typing game your whole class can play</h1>
        <p>Create a class, share one link, and every student plays the same word list. A live class
           leaderboard updates on your board. Nothing to install, and students do not need accounts.</p>
        <p>Schools in South Korea already use TypRun in class.</p>
        <h2>Ready in 3 steps</h2>
        <ol>
          <li><h3>Pick a league, create a class</h3>
            <p>Sign in with Google or email, name your class and pick a league (a word list). You get a
               class code right away.</p></li>
          <li><h3>Share the link, QR or code</h3>
            <p>Post the link in Google Classroom or Padlet, or write the code on the board. Students type a
               number or nickname and start.</p></li>
          <li><h3>Put the leaderboard on the big screen</h3>
            <p>The class leaderboard refreshes every 5 seconds. Download results as CSV after class.</p></li>
        </ol>
        <h2>Why it works in school</h2>
        <ul>
          <li><h3>Runs in the browser</h3><p>Works on Chromebooks, laptops and lab PCs. Nothing to install.</p></li>
          <li><h3>No student accounts</h3>
            <p>Students enter a number or nickname, never an email or a password. Ask them to use numbers
               instead of names.</p></li>
          <li><h3>Results deleted after 30 days</h3>
            <p>Class leaderboards and results are kept for 30 days from the day the class was created.</p></li>
          <li><h3>From first keys to full words</h3>
            <p>First Keys teaches the keyboard row by row at a slow pace. Basic Words, School Words and
               Animals build speed after that.</p></li>
        </ul>
        <h2>Leagues that fit a lesson</h2>
        <p>New to the keyboard? Start with First Keys. Students who know the keys can go on to Basic Words or
           School Words.</p>
        <p>Basic Words · First Keys · School Words · Animals</p>
        <h2>FAQ</h2>
        <dl>
          <dt>Do students need accounts?</dt>
          <dd>No. Students open the class link and enter a number or nickname. Only the teacher who creates the
             class signs in.</dd>
          <dt>How many students per class?</dt>
          <dd>Up to 200 students can join one class. The leaderboard shows the top 30, and the CSV includes
             every student who took part.</dd>
          <dt>Does it cost anything?</dt>
          <dd>No, it is free.</dd>
          <dt>Can I stop the class?</dt>
          <dd>Press End class on the leaderboard screen and no more results are accepted. You can reopen it any
             time.</dd>
          <dt>What if a stranger gets the class code?</dt>
          <dd>Once your students are in, press Lock entry on the leaderboard screen and no one new can join.
             Students who already have a result can keep playing. A class that has not been used for over a week
             locks itself until you open it again.</dd>
        </dl>
        <h2>What we store about students</h2>
        <p>The number or nickname they type, their game results and a random ID for the device. As with every
           visitor, the IP address and basic usage data are collected too. Class results are deleted 30 days
           after you create the class. <a href="/privacy">Read the privacy policy →</a></p>
      </main>
      <footer>${OPERATOR_FOOTER_EN}</footer>`,
  },
  {
    // ⚠ React KioskPage(src/pages/KioskPage.tsx · i18n kiosk.*) 와 같은 내용을 유지할 것 — 패리티
    out: 'kr/kiosk/index.html',
    lang: 'ko',
    canonical: `${ORIGIN}/kr/kiosk`,
    hreflang: null,
    priority: '0.7',
    title: '타자게임 키오스크 렌탈 — 행사·팝업·축제 | 타입런',
    description:
      '타입런 타자게임을 키오스크와 기계식 키보드째 빌려 드립니다. 행사에 맞춘 단어, 현장 랭킹, 설치와 철수까지 한 번에 문의하세요.',
    ogLocale: 'ko_KR',
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: '타자게임 키오스크 렌탈 — 행사·팝업·축제 | 타입런',
      url: `${ORIGIN}/kr/kiosk`,
      inLanguage: 'ko',
      isPartOf: { '@type': 'WebSite', name: '타입런(TypRun)', url: `${ORIGIN}/kr` },
      about: { '@type': 'Thing', name: '타자게임 키오스크 렌탈' },
      provider: { '@type': 'Organization', name: '사랑공장', url: 'https://kioskprogram.com' },
    },
    body: `
      <nav aria-label="주 메뉴">
        <a href="/kr">홈</a>
        <a href="/kr/league">게임 해 보기</a>
        <a href="/kr/school">선생님용 교실 모드</a>
      </nav>
      <main>
        <p>행사 · 팝업 · 학교 축제</p>
        <h1>이 타자게임을 행사장에 그대로</h1>
        <p>타입런을 키오스크와 기계식 키보드째 빌려 드립니다. 단어는 행사에 맞춰 바꾸고,
           현장 랭킹은 화면에 바로 띄웁니다.</p>
        <p>렌탈 문의는 이 페이지의 '렌탈 문의하기'로 날짜·장소·대수만 알려 주세요.
           <a href="https://boinkxr.typrun.com" rel="noopener">렌탈 장비 보기</a></p>
        <p>2026년 10월 서울 한남동 팝업스토어에서 타자게임 키오스크 2대를 12일 동안 운영했어요.</p>
        <h2>진행은 3단계</h2>
        <ol>
          <li><h3>문의하기</h3>
            <p>행사 날짜와 장소, 필요한 대수를 알려 주시면 견적서를 보내 드려요.</p></li>
          <li><h3>단어 정하기</h3>
            <p>브랜드 이름, 제품명, 노래 가사, 교육 용어처럼 행사에 맞는 단어로 게임을 채워요.</p></li>
          <li><h3>설치하고 회수하기</h3>
            <p>행사 전에 와서 설치하고, 끝나면 회수해 갑니다.</p></li>
        </ol>
        <h2>행사장에 잘 맞는 이유</h2>
        <ul>
          <li><h3>보는 대신 직접 칩니다</h3>
            <p>참가자가 브랜드 이름과 문구를 손으로 직접 입력해요. 손으로 친 단어는 눈으로만 본 단어보다 기억에 남습니다.</p></li>
          <li><h3>기계식 키보드와 현장 랭킹</h3>
            <p>경쾌한 기계식 키보드로 치고, 점수는 현장 랭킹에 바로 올라가요. 랭킹은 날마다 새로 시작하게 할 수 있어요.</p></li>
          <li><h3>직원이 붙어 있지 않아도</h3>
            <p>한 판이 끝나거나 손을 떼면 대기 화면으로 돌아가고, 게임과 상관없는 키는 잠가 둡니다.</p></li>
          <li><h3>장비부터 설치까지 한 곳에서</h3>
            <p>타입런을 만든 사랑공장이 키오스크를 직접 제작해요. 겉면 래핑, 설치, 철수까지 한 번에 맡길 수 있어요.</p></li>
        </ul>
        <h2>이런 자리에 어울려요</h2>
        <p>팝업스토어 · 박람회·전시 부스 · 학교 축제 · 사내 행사·교육 · 매장 프로모션</p>
        <h2>자주 묻는 질문</h2>
        <dl>
          <dt>단어를 우리 것으로 바꿀 수 있나요?</dt>
          <dd>네. 원하는 단어와 문장 목록을 주시면 그 단어로 게임이 진행돼요. 한글과 영어 모두 됩니다.</dd>
          <dt>며칠부터 빌릴 수 있나요?</dt>
          <dd>하루 행사부터 몇 주짜리 팝업까지 가능해요.</dd>
          <dt>비용은 얼마인가요?</dt>
          <dd>기간과 대수, 래핑 여부에 따라 달라져요. 문의 주시면 견적서로 안내해 드려요.</dd>
          <dt>서울이 아니어도 되나요?</dt>
          <dd>네. 다만 지역에 따라 운송비가 달라져요.</dd>
          <dt>화면을 우리 브랜드 디자인으로 바꿀 수 있나요?</dt>
          <dd>네. 로고와 색을 넣는 것부터 화면 전체를 새로 만드는 것까지 가능하고, 범위에 따라 따로 견적을 드려요.</dd>
        </dl>
        <h2>먼저 해 보고 정하세요</h2>
        <p>지금 이 사이트에서 하는 게임이 그대로 들어갑니다. <a href="/kr/league">게임 해 보기</a></p>
      </main>
      <footer>${OPERATOR_FOOTER_KO}</footer>`,
  },
];

const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** 영어 요약(privacySummaryEn.json) + 한국어 정본 — 화면 PrivacyPage 의 영어판과 같은 순서 */
function englishPrivacyBody(koreanBody) {
  const korean = /<main>([\s\S]*)<\/main>/.exec(koreanBody);
  if (!korean) throw new Error('prerender: kr/privacy 본문에서 <main> 을 찾지 못했습니다');
  const mail = `<a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>`;
  const text = (raw) => escapeHtml(raw).replace('{{email}}', mail);
  const sections = PRIVACY_EN.sections.map(({ heading, text: lead, items, note }) =>
    [
      `        <h2>${text(heading)}</h2>`,
      lead && `        <p>${text(lead)}</p>`,
      items && `        <ul>\n${items.map((item) => `          <li>${text(item)}</li>`).join('\n')}\n        </ul>`,
      note && `        <p>${text(note)}</p>`,
    ].filter(Boolean).join('\n'),
  );
  // 이 쪽의 h1 은 영어 제목 하나 — 한국어 정본의 제목은 한 단계씩 내린다
  const koreanPolicy = korean[1].replace(/(<\/?)h2>/g, '$1h3>').replace(/(<\/?)h1>/g, '$1h2>');
  return `
      <nav aria-label="Main">
        <a href="/">Home</a>
        <a href="/terms">Terms</a>
      </nav>
      <main>
        <h1>${text(PRIVACY_EN.title)}</h1>
        <p>${text(PRIVACY_EN.notice)}</p>
${sections.join('\n')}
        <h2>${text(PRIVACY_EN.koreanHeading)}</h2>
        <div lang="ko">${koreanPolicy}</div>
      </main>
      <footer>${OPERATOR_FOOTER_EN}</footer>`;
}

// 법적 고지의 영어 트리 URL — 정본이 한국어이므로 /kr/* 로 canonical 통합하고 sitemap 제외.
const koPrivacy = PAGES.find((p) => p.out === 'kr/privacy/index.html');
const koTerms = PAGES.find((p) => p.out === 'kr/terms/index.html');
PAGES.push(
  {
    ...koPrivacy,
    out: 'privacy/index.html',
    sitemap: false,
    lang: 'en',
    title: `${PRIVACY_EN.title} — TypRun`,
    description: PRIVACY_EN.description,
    ogLocale: 'en_US',
    jsonld: { ...koPrivacy.jsonld, name: `${PRIVACY_EN.title} — TypRun`, url: `${ORIGIN}/privacy`, inLanguage: ['en', 'ko'] },
    body: englishPrivacyBody(koPrivacy.body),
  },
  { ...koTerms, out: 'terms/index.html', sitemap: false },
);

/** 하이드레이션 전 플래시가 깨져 보이지 않게 하는 최소 스타일 (앱 배경 #0F1226 동일) */
const SEO_STYLE = `
    <style>
      .seo-pre{min-height:100vh;background:#0F1226;color:#e7e9f4;font-family:Pretendard,'Nanum Gothic',sans-serif;padding:48px 20px;box-sizing:border-box}
      .seo-pre nav a,.seo-pre footer a{color:#9aa3d0;margin-right:14px;text-decoration:none}
      .seo-pre main{max-width:760px;margin:32px auto;line-height:1.7}
      .seo-pre h1{font-size:1.5rem}.seo-pre h2{font-size:1.15rem;margin-top:1.6em}
      .seo-pre footer{max-width:760px;margin:40px auto 0;font-size:.85rem;color:#8b91b5}
    </style>`;

/* 본문 글꼴 미리 받기 — 셸(index.html)에는 한국어용·라틴용이 다 적혀 있다. 쪽마다 쓰는 것 하나만 남긴다.
   기준은 주소(/kr 아래인지) — 앱이 화면 언어를 고르는 기준과 같다. /privacy·/terms 는 본문이 한국어여도 영문 쪽 주소라 라틴용. */
const KO_FONT_TAGS = {
  cdn: /\s*<link rel="preconnect" href="https:\/\/cdn\.jsdelivr\.net"[^>]*\/>/,
  preload: /\s*<link\s+rel="preload"\s+as="font"[^>]*href="([^"]*PretendardVariable\.woff2)"\s*\/>/,
};
const LATIN_FONT_TAG = /\s*<!-- 한국어가 아닌 화면의 본문 글꼴[^>]*-->\s*<link\s+rel="preload"\s+as="font"[^>]*href="([^"]*TypRunLatin[^"]*\.woff2)"\s*\/>/;
const LATIN_SEO_FONT = "'TypRun Latin',system-ui,sans-serif";

function keepOneBodyFont(html, out) {
  if (out.startsWith('kr/')) return replaceOnce(html, LATIN_FONT_TAG, '', '라틴 글꼴 preload 삭제', out);
  const withoutCdn = replaceOnce(html, KO_FONT_TAGS.cdn, '', '글꼴 CDN preconnect 삭제', out);
  return replaceOnce(withoutCdn, KO_FONT_TAGS.preload, '', '한국어 글꼴 preload 삭제', out);
}

/** 폴백 셸(app.html)은 /kr/… 링크와 영문 링크가 같이 쓴다 — 받는 순간 주소를 보고 그 언어 글꼴 하나만 받는다. */
function pickBodyFontAtRuntime(html) {
  const koHref = KO_FONT_TAGS.preload.exec(html)?.[1];
  const latinHref = LATIN_FONT_TAG.exec(html)?.[1];
  if (!koHref || !latinHref) throw new Error('prerender: app.html — 본문 글꼴 preload 를 찾지 못했습니다');
  const script =
    "\n    <script>(function(){var l=document.createElement('link');l.rel='preload';l.as='font';l.type='font/woff2';l.crossOrigin='anonymous';" +
    `l.href=/^\\/kr(\\/|$)/.test(location.pathname)?'${koHref}':'${latinHref}';document.head.appendChild(l)})()</script>`;
  return html.replace(KO_FONT_TAGS.preload, () => script).replace(LATIN_FONT_TAG, '');
}

const HREFLANG_BLOCK =
  /\s*<!-- hreflang[^>]*-->\s*<link rel="alternate" hreflang="en"[^>]*\/>\s*<link rel="alternate" hreflang="ko"[^>]*\/>\s*<link rel="alternate" hreflang="x-default"[^>]*\/>/;

function replaceOnce(html, pattern, replacement, what, out) {
  if (!pattern.test(html)) {
    throw new Error(`prerender: ${out} — ${what} 치환 대상을 찾지 못했습니다(셸 구조 변경 확인 필요)`);
  }
  return html.replace(pattern, replacement);
}

function renderPage(shell, page) {
  let html = shell;
  const o = page.out;

  html = replaceOnce(html, /<html lang="[^"]*">/, `<html lang="${page.lang}">`, 'html lang', o);
  html = replaceOnce(html, /<title>[\s\S]*?<\/title>/, `<title>${page.title}</title>`, 'title', o);
  html = replaceOnce(
    html,
    /<meta name="description" content="[^"]*" \/>/,
    `<meta name="description" content="${page.description}" />`,
    'description',
    o,
  );
  html = replaceOnce(
    html,
    /<link rel="canonical" href="[^"]*" \/>/,
    `<link rel="canonical" href="${page.canonical}" />`,
    'canonical',
    o,
  );

  if (page.hreflang) {
    html = replaceOnce(
      html,
      /<link rel="alternate" hreflang="en" href="[^"]*" \/>/,
      `<link rel="alternate" hreflang="en" href="${page.hreflang.en}" />`,
      'hreflang en',
      o,
    );
    html = replaceOnce(
      html,
      /<link rel="alternate" hreflang="ko" href="[^"]*" \/>/,
      `<link rel="alternate" hreflang="ko" href="${page.hreflang.ko}" />`,
      'hreflang ko',
      o,
    );
    html = replaceOnce(
      html,
      /<link rel="alternate" hreflang="x-default" href="[^"]*" \/>/,
      `<link rel="alternate" hreflang="x-default" href="${page.hreflang.en}" />`,
      'hreflang x-default',
      o,
    );
  } else {
    // 상호 참조 쌍이 없는 페이지는 hreflang 을 치환하지 않고 삭제한다(잘못된 언어 대체 신호 방지)
    html = replaceOnce(html, HREFLANG_BLOCK, '', 'hreflang 블록 삭제', o);
    html = replaceOnce(
      html,
      /\s*<meta property="og:locale:alternate" content="[^"]*" \/>/,
      '',
      'og:locale:alternate 삭제',
      o,
    );
  }

  html = replaceOnce(html, /<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${page.title}" />`, 'og:title', o);
  html = replaceOnce(
    html,
    /<meta property="og:description" content="[^"]*" \/>/,
    `<meta property="og:description" content="${page.description}" />`,
    'og:description',
    o,
  );
  html = replaceOnce(html, /<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${page.canonical}" />`, 'og:url', o);
  html = replaceOnce(html, /<meta property="og:locale" content="[^"]*" \/>/, `<meta property="og:locale" content="${page.ogLocale}" />`, 'og:locale', o);
  if (page.hreflang) {
    html = replaceOnce(
      html,
      /<meta property="og:locale:alternate" content="[^"]*" \/>/,
      `<meta property="og:locale:alternate" content="${page.ogLocaleAlt}" />`,
      'og:locale:alternate',
      o,
    );
  }
  html = replaceOnce(html, /<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${page.title}" />`, 'twitter:title', o);
  html = replaceOnce(
    html,
    /<meta name="twitter:description" content="[^"]*" \/>/,
    `<meta name="twitter:description" content="${page.description}" />`,
    'twitter:description',
    o,
  );
  const ogImage = OG_IMAGE[page.lang] ?? OG_IMAGE.en;
  html = replaceOnce(html, /<meta property="og:image" content="[^"]*" \/>/, `<meta property="og:image" content="${ogImage}" />`, 'og:image', o);
  html = replaceOnce(html, /<meta name="twitter:image" content="[^"]*" \/>/, `<meta name="twitter:image" content="${ogImage}" />`, 'twitter:image', o);
  html = replaceOnce(
    html,
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json">\n    ${JSON.stringify(page.jsonld, null, 2).replace(/\n/g, '\n    ')}\n    </script>`,
    'JSON-LD',
    o,
  );
  html = keepOneBodyFont(html, o);
  const seoStyle = o.startsWith('kr/') ? SEO_STYLE : SEO_STYLE.replace("Pretendard,'Nanum Gothic',sans-serif", LATIN_SEO_FONT);
  html = html.replace('</head>', `${seoStyle}\n  </head>`);
  html = replaceOnce(
    html,
    /<div id="root"><\/div>/,
    `<div id="root"><div class="seo-pre">${page.body}\n    </div></div>`,
    '본문 주입',
    o,
  );
  return html;
}

/** 치환 누락 감지 — 셸 마커가 바뀌면 조용히 잘못된 메타가 나가는 것을 막는다 */
function assertReplaced(html, page) {
  const checks = [
    [`<title>${page.title}</title>`, 'title'],
    [`content="${page.description}"`, 'description'],
    [`<link rel="canonical" href="${page.canonical}" />`, 'canonical'],
    [`<meta property="og:url" content="${page.canonical}" />`, 'og:url'],
    [`<html lang="${page.lang}">`, 'html lang'],
    ['class="seo-pre"', '본문'],
  ];
  for (const [needle, what] of checks) {
    if (!html.includes(needle)) throw new Error(`prerender: ${page.out} — ${what} 반영 실패`);
  }
  const isKr = page.out.startsWith('kr/');
  if (KO_FONT_TAGS.preload.test(html) !== isKr || LATIN_FONT_TAG.test(html) === isKr) {
    throw new Error(`prerender: ${page.out} — 본문 글꼴 preload 가 하나만 남지 않았습니다`);
  }
  // 정적 본문(.seo-pre)이 Pretendard 를 부르면 미리 받기를 지워도 2MB 를 받는다
  if (!isKr && /font-family:[^;}]*Pretendard/.test(html)) {
    throw new Error(`prerender: ${page.out} — 정적 본문 글꼴이 아직 Pretendard 입니다`);
  }
  if (!page.hreflang && /hreflang=/.test(html)) {
    throw new Error(`prerender: ${page.out} — hreflang 이 남아 있습니다(단독 페이지여야 함)`);
  }
  const titleLen = page.title.replace(/&amp;/g, '&').length;
  const descLen = page.description.length;
  if (titleLen > 40) console.warn(`  ⚠ ${page.out} title ${titleLen}자 — 네이버 권고 40자 초과`);
  if (descLen > 80) console.warn(`  ⚠ ${page.out} description ${descLen}자 — 네이버 권고 80자 초과`);
}

/**
 * 사전 렌더 대상이 아닌 앱 라우트(/kr/race, /kr/league, /profile …)용 폴백 셸.
 * canonical·hreflang·JSON-LD 를 제거하고 noindex 를 넣어, 같은 HTML 이 여러 URL 에서
 * 색인되는 것(영문 루트 셸이 /terms 로 색인되던 문제)을 막는다. 사용자에게는 SPA 가 정상 동작한다.
 */
function renderAppShell(shell) {
  let html = shell;
  html = html.replace(/\s*<link rel="canonical" href="[^"]*" \/>/, '');
  html = html.replace(HREFLANG_BLOCK, '');
  html = html.replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/, '');
  html = html.replace(
    /<title>[\s\S]*?<\/title>/,
    '<title>TypRun</title>\n    <meta name="robots" content="noindex, follow" />',
  );
  html = pickBodyFontAtRuntime(html);
  if (!html.includes('noindex')) throw new Error('prerender: app.html noindex 주입 실패');
  if (/rel="canonical"/.test(html)) throw new Error('prerender: app.html 에 canonical 이 남아 있습니다');
  return html;
}

function renderSitemap(pages) {
  const entries = pages
    .filter((p) => p.sitemap !== false)
    .map((p) => {
      const alt = p.hreflang
        ? [
            `    <xhtml:link rel="alternate" hreflang="en" href="${p.hreflang.en}"/>`,
            `    <xhtml:link rel="alternate" hreflang="ko" href="${p.hreflang.ko}"/>`,
            `    <xhtml:link rel="alternate" hreflang="x-default" href="${p.hreflang.en}"/>`,
          ].join('\n')
        : null;
      return [
        '  <url>',
        `    <loc>${p.canonical}</loc>`,
        alt,
        `    <lastmod>${BUILD_DATE}</lastmod>`,
        '    <changefreq>weekly</changefreq>',
        `    <priority>${p.priority}</priority>`,
        '  </url>',
      ]
        .filter(Boolean)
        .join('\n');
    });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}

const shell = readFileSync(join(DIST, 'index.html'), 'utf8');
if (!shell.includes('<div id="root"></div>')) {
  throw new Error('prerender: dist/index.html 에 빈 #root 가 없습니다 — 셸 구조 변경 여부를 확인하세요.');
}

for (const page of PAGES) {
  const outPath = join(DIST, page.out);
  mkdirSync(dirname(outPath), { recursive: true });
  const html = renderPage(shell, page);
  assertReplaced(html, page);
  writeFileSync(outPath, html, 'utf8');
  console.log(`prerender: ${page.out} (${page.lang}) — ${page.canonical}`);
}

writeFileSync(join(DIST, 'app.html'), renderAppShell(shell), 'utf8');
console.log('prerender: app.html (noindex 폴백 셸)');

writeFileSync(join(DIST, 'sitemap.xml'), renderSitemap(PAGES), 'utf8');
console.log(`prerender: sitemap.xml (${PAGES.filter((p) => p.sitemap !== false).length} URL, lastmod ${BUILD_DATE})`);
