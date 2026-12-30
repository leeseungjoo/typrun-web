// 시즌(월별 순위표) — 새 달의 시즌은 그달 첫 점수가 저장될 때 서버에 생긴다. 그 전에는 서버가 빈 객체({})를 준다.
import type { Season } from '../api/types';

/** 아직 없는 시즌이면 null — 메인에 "년 월 시즌 진행중" 처럼 숫자가 빠진 문장이 나오지 않게 한다 */
export function seasonOrNull(season: Partial<Season> | null | undefined): Season | null {
  return season?.year && season.month ? (season as Season) : null;
}
