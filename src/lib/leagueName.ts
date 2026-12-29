// 다른 언어 리그의 이름·설명을 화면 언어로 바꾼다. 서버의 리그 이름은 한 가지 말뿐이다(영어 리그 = 영어).
// 화면과 같은 언어의 리그는 손대지 않는다 — 관리자에서 고친 이름이 그대로 보여야 한다.
import { leagueLocale } from './leagueList.ts';
import type { AppLocale } from '../i18n';

export interface LeagueText {
  name: string;
  description: string;
}

/** names = 사전의 foreignLeagues(리그 code → 화면 언어로 쓴 이름·설명). 거기 없는 리그는 서버 이름 그대로. */
export function localizeLeague<T extends LeagueText & { code: string; lang: string }>(
  league: T,
  screen: AppLocale,
  names: Readonly<Record<string, LeagueText>>,
): T {
  if (leagueLocale(league.lang) === screen) return league;
  const text = names[league.code];
  return text ? { ...league, name: text.name, description: text.description } : league;
}

/** 서버가 리그 이름만 따로 보내는 자리(내 기록·도전장)의 이름 — 목록·게임과 같은 이름이 나오게 한다. code 가 없으면 서버 이름 그대로. */
export function localizeLeagueName(code: string | undefined, serverName: string, names: Readonly<Record<string, LeagueText>>): string {
  const known = code !== undefined && Object.prototype.hasOwnProperty.call(names, code);
  return known ? names[code].name : serverName;
}
