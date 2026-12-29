// 고르는 목록(리그 선택·랭킹·수업 만들기)에 올릴 리그를 고른다. 서버는 리그 전부를 준다 —
// 번호로 찾는 화면(게임·리그 상세·초대)은 언어로 거르지 않는다. 한글 리그 도전장을 영어 화면에서 열어도 그 리그의 규칙으로 쳐야 한다.
import type { AppLocale } from '../i18n';

// 예방교육 리그 넷은 일반 참여가 가장 낮아(2026-11 한 달 게임 시작 9~18회, 한글 타자 1,231회) 목록에서 내렸다(2026-12-02 사장:
// "참여 저조한 리그는 하이드"). 수업용으로 만든 리그라 지우거나 상태를 hidden 으로 바꾸지는 않는다 — 그러면 수업 만들기에서도 사라진다.
// 수업 만들기·선생님 안내(/school)의 리그 칩·주소로 직접 들어오는 길은 그대로 열려 있다.

/** 수업에서만 쓰는 리그(code). 일반 리그 선택·랭킹 목록에는 올리지 않는다. */
export const CLASS_ONLY_LEAGUE_CODES: ReadonlySet<string> = new Set([
  'prev_school_violence',
  'prev_cyber_violence',
  'digital_citizen',
  'prev_drug',
]);

/** 그 리그를 칠 사람이 볼 화면 언어 — 두 언어가 섞인 리그(mix)는 한국어 화면에 올린다. 화면이 없는 언어면 null */
export function leagueLocale(leagueLang: string | undefined): AppLocale | null {
  if (leagueLang === 'en') return 'en';
  return leagueLang === 'ko' || leagueLang === 'mix' ? 'ko' : null;
}

/** 이 언어의 화면에서 고르게 할 리그. keepSeq = 주소로 지목해 들어온 리그는 언어가 달라도 남긴다. */
export function leaguesFor<T extends { lang: string; seq: number }>(leagues: readonly T[], screen: AppLocale, keepSeq?: number): T[] {
  return leagues.filter((c) => leagueLocale(c.lang) === screen || c.seq === keepSeq);
}

/** 일반 목록에 올릴 리그 — 수업에서만 쓰는 리그도 뺀다. keepSeq 는 leaguesFor 와 같다(랭킹 화면을 직접 연 경우). */
export function listedLeagues<T extends { code: string; lang: string; seq: number }>(leagues: readonly T[], screen: AppLocale, keepSeq?: number): T[] {
  return leaguesFor(leagues, screen, keepSeq).filter((c) => !CLASS_ONLY_LEAGUE_CODES.has(c.code) || c.seq === keepSeq);
}

/** 선생님에게 권하는 리그(code) — 화면 언어별. 맨 앞이 수업 만들기의 기본값이다. seq 는 환경마다 달라 code 로 적는다. */
const SCHOOL_LEAGUE_CODES: Readonly<Record<AppLocale, readonly string[]>> = {
  ko: ['ko_words', 'eng_elem_high', 'eng_elem_low', 'prev_school_violence', 'prev_cyber_violence', 'digital_citizen', 'prev_drug', 'anti_gambling'],
  en: ['en_basic', 'en_first_keys', 'en_school', 'en_animals'],
};

/** 선생님 안내의 리그 칩과 수업 만들기의 추천 묶음 */
export function schoolLeagues<T extends { code: string; lang: string; seq: number }>(leagues: readonly T[], screen: AppLocale): T[] {
  const here = leaguesFor(leagues, screen);
  return SCHOOL_LEAGUE_CODES[screen].flatMap((code) => here.find((c) => c.code === code) ?? []);
}

// ── 연습할 언어 — 화면 언어와 따로다. 한국어 화면에서 안내는 한국어로 보면서 영어 타자를 고른다(2026-12-29).

/** 손으로 치는 언어 */
export type PracticeLang = AppLocale;

/** 화면 언어마다 고를 수 있는 연습 언어. 첫째가 기본값이고, 하나뿐이면 고르는 칸이 나오지 않는다. */
const PRACTICE_LANGS: Readonly<Record<AppLocale, readonly PracticeLang[]>> = {
  ko: ['ko', 'en'],
  en: ['en'], // 'ko' 를 더하면 영어 화면에 한글 타자가 열린다 — 외국인 한글 타자 시험판(5주차)은 대표 승인을 받고 연다
};

export function practiceLangs(screen: AppLocale): readonly PracticeLang[] {
  return PRACTICE_LANGS[screen];
}

/** 영어를 치지만 한국어 화면에 올리는 리그 — DB 의 lang 은 '어느 화면에 올릴까'라서 ko 로 들어 있다. */
const ENGLISH_TYPING_CODES: ReadonlySet<string> = new Set(['eng_elem_low', 'eng_elem_high']);

/** 이 리그에서 손으로 치는 언어(ko·en, 섞였으면 mix) */
export function typingLang(league: { code: string; lang: string }): string {
  return ENGLISH_TYPING_CODES.has(league.code) ? 'en' : league.lang;
}

/**
 * 리그 선택에 올릴 리그. 화면 언어를 그대로 연습하면 지금까지의 목록이고, 다른 언어를 고르면 그 언어를 치는 리그만 모인다.
 * 초등 영단어 둘은 두 묶음에 다 나온다 — 기본 목록에서 빼면 지금 하던 사람이 못 찾는다.
 */
export function practiceLeagues<T extends { code: string; lang: string; seq: number }>(leagues: readonly T[], screen: AppLocale, practice: PracticeLang): T[] {
  if (practice === screen) return listedLeagues(leagues, screen);
  return leagues.filter((c) => typingLang(c) === practice && !CLASS_ONLY_LEAGUE_CODES.has(c.code));
}

/** 랭킹에서 넘겨 볼 리그 — 지목한 리그가 든 묶음. 어느 묶음에도 없으면(수업용 등) 기본 묶음에 그 리그를 더한다. */
export function leaguesAround<T extends { code: string; lang: string; seq: number }>(leagues: readonly T[], screen: AppLocale, seq: number): T[] {
  const bundles = practiceLangs(screen).map((lang) => practiceLeagues(leagues, screen, lang));
  return bundles.find((bundle) => bundle.some((c) => c.seq === seq)) ?? listedLeagues(leagues, screen, seq);
}
