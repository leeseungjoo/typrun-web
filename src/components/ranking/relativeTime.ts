import type { TFunction } from 'i18next';

/** '3시간 전' 같은 지난 시간. 일주일이 넘으면 날짜로 적는다. */
export function relativeTime(input: string, t: TFunction): string {
  if (!input) return '';
  const ts = Date.parse(input);
  if (Number.isNaN(ts)) return input;
  const sec = Math.floor((Date.now() - ts) / 1000);
  if (sec < 60) return t('rankings.justNow');
  const min = Math.floor(sec / 60);
  if (min < 60) return t('rankings.minutesAgo', { n: min });
  const hr = Math.floor(min / 60);
  if (hr < 24) return t('rankings.hoursAgo', { n: hr });
  const day = Math.floor(hr / 24);
  if (day < 7) return t('rankings.daysAgo', { n: day });
  return new Date(ts).toLocaleDateString();
}
