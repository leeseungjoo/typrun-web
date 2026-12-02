// 타수 인증 카드에 들어갈 글자를 정한다(그리는 일은 typingCard.ts).
// 타자 테스트 기록을 이름과 함께 그림 한 장으로 만들어 저장·공유하게 하는 회원 혜택이다(2026-12-02).
// ⚠ 공식 자격·검정이 아니라는 문구(disclaimer)는 카드에서 빼지 않는다.

export interface CardInput {
  /** 회원 닉네임. 비회원 미리 보기는 null */
  nickname: string | null;
  locale: 'ko' | 'en';
  /** 측정 시간(초) */
  mode: number;
  speed: number;
  /** 0~100 */
  accuracy: number;
  /** 기록한 시각(ISO) */
  at: string;
}

/** 화면 언어에 맞춘 문구 — `{{n}}` 자리에 숫자가 들어간다 */
export interface CardLabels {
  title: string;
  langKo: string;
  langEn: string;
  unitKo: string;
  unitEn: string;
  accuracy: string;
  duration: string;
  disclaimer: string;
  preview: string;
  guestName: string;
}

export interface CardModel {
  title: string;
  name: string;
  speed: string;
  unit: string;
  language: string;
  accuracy: string;
  duration: string;
  date: string;
  disclaimer: string;
  /** 비회원 미리 보기 — 이름 자리가 비어 있고 저장할 수 없다 */
  isPreview: boolean;
  previewMark: string;
}

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const pad2 = (n: number) => String(n).padStart(2, '0');

/** 카드 날짜 — 어디서 보든 한국 날짜로 `2026.12.02` */
export function formatCardDate(iso: string): string {
  const kst = new Date(new Date(iso).getTime() + KST_OFFSET_MS);
  return `${kst.getUTCFullYear()}.${pad2(kst.getUTCMonth() + 1)}.${pad2(kst.getUTCDate())}`;
}

const fill = (template: string, n: number) => template.replace('{{n}}', String(n));

export function buildCardModel(input: CardInput, labels: CardLabels): CardModel {
  const name = (input.nickname ?? '').replace(/\s+/g, ' ').trim();
  const isPreview = name.length === 0;
  const isKorean = input.locale === 'ko';
  return {
    title: labels.title,
    name: isPreview ? labels.guestName : name,
    speed: String(Math.round(input.speed)),
    unit: isKorean ? labels.unitKo : labels.unitEn,
    language: isKorean ? labels.langKo : labels.langEn,
    accuracy: fill(labels.accuracy, Math.round(input.accuracy)),
    duration: fill(labels.duration, input.mode),
    date: formatCardDate(input.at),
    disclaimer: labels.disclaimer,
    isPreview,
    previewMark: labels.preview,
  };
}
