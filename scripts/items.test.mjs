// 게임 아이템 이름·설명 번역 테스트 — `node --test scripts/items.test.mjs`
// 아이템 문구가 사전 밖(lib/items.ts)에 있어 영어 화면에 한국어가 나오던 일(2026-12-28)이 다시 생기지 않게 한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEM_POOL } from '../src/lib/items.ts';
import { ko } from '../src/i18n/locales/ko.ts';
import { en } from '../src/i18n/locales/en.ts';

const HANGUL = /[\u3130-\u318F\uAC00-\uD7A3]/;

test('모든 아이템의 이름과 설명이 두 언어 사전에 있다', () => {
  for (const { effect } of ITEM_POOL) {
    for (const [lang, dict] of Object.entries({ ko, en })) {
      const text = dict.items[effect];
      assert.ok(text?.name, `${lang} ${effect} 이름 없음`);
      assert.ok(text?.hint, `${lang} ${effect} 설명 없음`);
    }
  }
});

test('영어 사전의 아이템 문구에 한글이 없다', () => {
  for (const [effect, { name, hint }] of Object.entries(en.items)) {
    assert.ok(!HANGUL.test(name + hint), `${effect}: ${name} / ${hint}`);
  }
});

test('아이템 정의에는 문구를 두지 않는다(사전으로만)', () => {
  for (const item of ITEM_POOL) {
    assert.ok(!('name' in item) && !('hint' in item), item.effect);
  }
});

test('한국어 이름과 설명은 사전으로 옮기기 전 그대로다', () => {
  assert.deepEqual(
    Object.fromEntries(ITEM_POOL.map((i) => [ko.items[i.effect].name, ko.items[i.effect].hint])),
    {
      슬로우: '6초간 낙하 60% 감속',
      프리즈: '3초간 모두 정지',
      부스터: '10초간 점수 x10 (즉시 발동)',
      폭탄: '화면 단어 폭파 + 점수 보너스 (배틀: 랜덤 최대 5개·콤보 반영)',
      시간연장: '게임 시간 +10초',
      방어막: '다음 miss 1회 무효',
      저격: '가장 아래 단어 1개 즉시 폭파 (+100)',
      콤보부스트: '콤보 즉시 +5',
      힐: 'HP +1',
      블러: '5초간 단어 흐림(상대에게)',
      가속: '3초간 낙하 1.5배(상대에게)',
      단어폭주: '즉시 4개 추가 스폰(상대에게)',
      콤보붕괴: '콤보 즉시 0(상대에게)',
    },
  );
});
