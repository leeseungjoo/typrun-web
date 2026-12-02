// 타자 테스트 회원 혜택(타수 변화 · 로그인 뒤 기록 살리기 · 인증 카드) 규칙 테스트
// `node --test scripts/typingBenefits.test.mjs` (Node 24: .ts 직접 import)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendPoint, fromServerRecent, summarizeTrend, HISTORY_KEEP, TREND_POINTS } from '../src/lib/typingTrend.ts';
import { parsePending, PENDING_TTL_MS } from '../src/lib/typingPending.ts';
import { buildCardModel, formatCardDate } from '../src/lib/typingCardModel.ts';
import { guestNudge, NUDGE_FROM_PLAYS } from '../src/lib/guestNudge.ts';

const point = (over = {}) => ({ locale: 'ko', mode: 30, speed: 200, accuracy: 95, at: '2026-12-01T01:00:00.000Z', ...over });

// ── 타수 변화 ──────────────────────────────────────────────────────
test('첫 기록은 견줄 지난 기록이 없다', () => {
  const s = summarizeTrend([point()], 'ko', 30);
  assert.deepEqual(s.points, [200]);
  assert.equal(s.delta, null);
  assert.equal(s.isBest, false);
  assert.equal(s.gainFromFirst, null);
  assert.equal(s.best, 200);
  assert.equal(s.count, 1);
});

test('같은 언어·시간끼리만 견준다', () => {
  const history = [point({ speed: 180 }), point({ mode: 60, speed: 400 }), point({ locale: 'en', speed: 70 }), point({ speed: 210 })];
  const s = summarizeTrend(history, 'ko', 30);
  assert.deepEqual(s.points, [180, 210]);
  assert.equal(s.delta, 30);
  assert.equal(s.gainFromFirst, 30);
  assert.equal(s.isBest, true);
  assert.equal(s.best, 210);
});

test('지난번보다는 높아도 내 최고보다 낮으면 최고 기록이 아니다', () => {
  const s = summarizeTrend([point({ speed: 300 }), point({ speed: 150 }), point({ speed: 220 })], 'ko', 30);
  assert.equal(s.delta, 70);
  assert.equal(s.isBest, false);
  assert.equal(s.best, 300);
  assert.equal(s.gainFromFirst, -80);
});

test('내 최고와 같은 타수는 새 최고 기록이 아니다', () => {
  const s = summarizeTrend([point({ speed: 300 }), point({ speed: 300 })], 'ko', 30);
  assert.equal(s.isBest, false);
  assert.equal(s.delta, 0);
});

test('그래프에는 최근 기록만 넣고 최고 기록은 보관분 전체에서 찾는다', () => {
  const many = Array.from({ length: TREND_POINTS + 5 }, (_, i) => point({ speed: i === 0 ? 999 : 100 + i }));
  const s = summarizeTrend(many, 'ko', 30);
  assert.equal(s.points.length, TREND_POINTS);
  assert.equal(s.points.at(-1), 100 + TREND_POINTS + 4);
  assert.equal(s.best, 999);
  assert.equal(s.count, TREND_POINTS + 5);
});

test('해당 조건의 기록이 없으면 요약도 없다', () => {
  assert.equal(summarizeTrend([point({ mode: 60 })], 'ko', 30), null);
  assert.equal(summarizeTrend([], 'en', 15), null);
});

test('기록을 덧붙여도 원본은 그대로이고 보관 개수를 넘으면 오래된 것부터 버린다', () => {
  const original = [point({ speed: 1 })];
  const next = appendPoint(original, point({ speed: 2 }));
  assert.equal(original.length, 1);
  assert.deepEqual(next.map((p) => p.speed), [1, 2]);

  let history = [];
  for (let i = 0; i < HISTORY_KEEP + 3; i += 1) history = appendPoint(history, point({ speed: i }));
  assert.equal(history.length, HISTORY_KEEP);
  assert.equal(history[0].speed, 3);
});

test('서버 최근 기록(최신이 앞)은 오래된 순으로 뒤집어 쓴다', () => {
  const recent = [
    { locale: 'ko', mode: 30, speed: 250, accuracy: 97, raw: 260, consistency: 80, date: '2026-12-02T00:00:00.000Z' },
    { locale: 'ko', mode: 30, speed: 210, accuracy: 95, raw: 220, consistency: 78, date: '2026-12-01T00:00:00.000Z' },
  ];
  const s = summarizeTrend(fromServerRecent(recent), 'ko', 30);
  assert.deepEqual(s.points, [210, 250]);
  assert.equal(s.delta, 40);
});

// ── 로그인하러 다녀온 뒤 기록 살리기 ───────────────────────────────
const result = { speed: 320, raw: 330, accuracy: 97, consistency: 81, chars: { correct: 160, incorrect: 4, extra: 0, missed: 1 }, durationSec: 30, unitLabel: '타수', locale: 'ko' };

test('방금 친 기록은 마친 시각과 함께 되살린다', () => {
  const now = Date.parse('2026-12-02T03:00:00.000Z');
  const finishedAt = '2026-12-02T02:58:00.000Z';
  assert.deepEqual(parsePending(JSON.stringify({ result, finishedAt, at: now - 60_000 }), now), { result, finishedAt });
});

test('마친 시각이 없거나 깨졌으면 붙들어 둔 시각을 쓴다', () => {
  const now = Date.parse('2026-12-02T03:00:00.000Z');
  const stashedAt = now - 60_000;
  const expected = { result, finishedAt: new Date(stashedAt).toISOString() };
  assert.deepEqual(parsePending(JSON.stringify({ result, at: stashedAt }), now), expected);
  assert.deepEqual(parsePending(JSON.stringify({ result, finishedAt: 'oops', at: stashedAt }), now), expected);
});

test('오래된 기록은 되살리지 않는다', () => {
  const now = 10_000_000;
  assert.equal(parsePending(JSON.stringify({ result, at: now - PENDING_TTL_MS - 1 }), now), null);
});

test('시각이 앞날이거나 모양이 틀린 값은 버린다', () => {
  const now = 1_000_000;
  assert.equal(parsePending(JSON.stringify({ result, at: now + 60_000 }), now), null);
  assert.equal(parsePending(null, now), null);
  assert.equal(parsePending('{oops', now), null);
  assert.equal(parsePending(JSON.stringify({ result: { ...result, locale: 'jp' }, at: now }), now), null);
  assert.equal(parsePending(JSON.stringify({ result: { ...result, durationSec: 45 }, at: now }), now), null);
  assert.equal(parsePending(JSON.stringify({ result: { ...result, speed: '320' }, at: now }), now), null);
  assert.equal(parsePending(JSON.stringify({ result: { ...result, chars: null }, at: now }), now), null);
});

// ── 인증 카드 ──────────────────────────────────────────────────────
const labels = {
  title: '타수 인증 카드',
  langKo: '한글',
  langEn: 'English',
  unitKo: '타',
  unitEn: 'WPM',
  accuracy: '정확도 {{n}}%',
  duration: '{{n}}초 측정',
  disclaimer: '연습 기록이며 공식 자격·검정이 아닙니다',
  preview: '미리 보기',
  guestName: '내 이름',
};

test('카드 날짜는 한국 시각으로 적는다', () => {
  assert.equal(formatCardDate('2026-12-01T15:30:00.000Z'), '2026.12.02');
  assert.equal(formatCardDate('2026-12-01T14:59:59.000Z'), '2026.12.01');
});

test('카드에는 이름·타수·정확도·측정 시간·날짜가 들어간다', () => {
  const m = buildCardModel({ nickname: '번개손', locale: 'ko', mode: 30, speed: 320, accuracy: 97.4, at: '2026-12-01T15:30:00.000Z' }, labels);
  assert.equal(m.name, '번개손');
  assert.equal(m.speed, '320');
  assert.equal(m.unit, '타');
  assert.equal(m.language, '한글');
  assert.equal(m.accuracy, '정확도 97%');
  assert.equal(m.duration, '30초 측정');
  assert.equal(m.date, '2026.12.02');
  assert.equal(m.isPreview, false);
  assert.equal(m.disclaimer, labels.disclaimer);
});

test('영문 기록은 WPM 으로 적는다', () => {
  const m = buildCardModel({ nickname: 'Fast Fox', locale: 'en', mode: 60, speed: 72, accuracy: 99, at: '2026-12-01T00:00:00.000Z' }, labels);
  assert.equal(m.unit, 'WPM');
  assert.equal(m.language, 'English');
});

test('비회원 미리 보기는 이름 자리를 비워 두고 미리 보기 표시를 한다', () => {
  const m = buildCardModel({ nickname: null, locale: 'ko', mode: 15, speed: 150, accuracy: 90, at: '2026-12-01T00:00:00.000Z' }, labels);
  assert.equal(m.name, '내 이름');
  assert.equal(m.isPreview, true);
  assert.equal(m.previewMark, '미리 보기');
});

test('이름의 앞뒤 공백·줄바꿈은 정리하고, 비어 있으면 미리 보기로 본다', () => {
  assert.equal(buildCardModel({ nickname: '  가\n나  ', locale: 'ko', mode: 15, speed: 1, accuracy: 1, at: '2026-12-01T00:00:00.000Z' }, labels).name, '가 나');
  assert.equal(buildCardModel({ nickname: '   ', locale: 'ko', mode: 15, speed: 1, accuracy: 1, at: '2026-12-01T00:00:00.000Z' }, labels).isPreview, true);
});

// ── 게임 끝 화면: 여러 판 친 비회원에게 건네는 말 ──────────────────
test('세 판째부터 판수를 넣어 말을 건넨다', () => {
  assert.equal(NUDGE_FROM_PLAYS, 3);
  assert.deepEqual(guestNudge(null), { kind: 'rank', plays: 0 });
  assert.deepEqual(guestNudge(1), { kind: 'rank', plays: 1 });
  assert.deepEqual(guestNudge(2), { kind: 'rank', plays: 2 });
  assert.deepEqual(guestNudge(3), { kind: 'keep', plays: 3 });
  assert.deepEqual(guestNudge(12), { kind: 'keep', plays: 12 });
});
