// 고른 '연습할 언어' 기억 — 게임을 하고 리그 선택으로 돌아와도 그대로 보이게 한다.
// 이 탭에서만 기억한다: 학교·PC방처럼 여럿이 쓰는 컴퓨터에서 앞사람이 고른 언어가 다음 사람에게 남지 않게.
import type { PracticeLang } from './leagueList';

const STORE_KEY = 'typrun_practice_lang';

/** 고를 수 있는 값(첫째가 기본값) 가운데 기억해 둔 것. 없거나 고를 수 없는 값이면 기본값. */
export function readPracticeLang(options: readonly PracticeLang[]): PracticeLang {
  try {
    const saved = sessionStorage.getItem(STORE_KEY);
    return options.find((lang) => lang === saved) ?? options[0];
  } catch {
    return options[0];
  }
}

export function rememberPracticeLang(lang: PracticeLang): void {
  try {
    sessionStorage.setItem(STORE_KEY, lang);
  } catch {
    /* 기억하지 못해도 이 화면에서 고른 것은 그대로 쓴다 */
  }
}
