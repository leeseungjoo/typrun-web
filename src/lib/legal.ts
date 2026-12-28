// 법적 고지 표기 정보 (개인정보보호법 §30 — 처리방침 의무 기재 사항)
//
// 운영자/연락처는 표준값으로 채워둠. 실제 등록 정보가 다르면 아래 값만 교체하세요.
export const LEGAL = {
  serviceName: 'Typ Run',
  domain: 'typrun.com',

  // ── 운영 주체 표기 (필요 시 실제 등록 정보로 교체) ──────────
  operator: 'Typ Run',                       // 운영 주체/상호
  operatorSite: 'https://kioskprogram.com',  // 운영사 사이트 (푸터 링크)
  privacyOfficer: 'Typ Run 운영자',           // 개인정보 보호책임자
  contactEmail: 'lsj@kioskprogram.com',  // 공개 연락 이메일
  // ────────────────────────────────────────────────────────

  effectiveDate: '2026-06-11', // 이용약관 시행일
  privacyEffectiveDate: '2026-12-28', // 개인정보처리방침 시행일 — 이용 통계 항목(언어·시간대) 추가 개정. 이전: 2026-10-19 교실 모드
} as const;
