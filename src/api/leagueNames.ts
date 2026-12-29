// 사전에서 다른 언어 리그의 이름을 꺼낸다. 이름을 고르는 규칙은 lib/leagueName(사전을 모르는 순수 함수)에 있다.
import i18n from '../i18n';
import type { LeagueText } from '../lib/leagueName';

export const foreignLeagueNames = (): Record<string, LeagueText> =>
  i18n.t('foreignLeagues', { returnObjects: true }) as Record<string, LeagueText>;
