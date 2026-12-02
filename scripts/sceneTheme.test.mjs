// 칠판 배경을 쓰는 주소(src/lib/theme.ts) — 실행: node --test scripts/sceneTheme.test.mjs (Node 24, .ts 직접 import)
import test from 'node:test';
import assert from 'node:assert/strict';
import { isClassroomPath } from '../src/lib/theme.ts';

test('선생님 안내(/school)는 사이트 소개 페이지라 칠판이 아니다', () => {
  assert.equal(isClassroomPath('/school'), false);
  assert.equal(isClassroomPath('/school/'), false);
});

test('수업 도구 화면은 칠판 그대로', () => {
  for (const p of ['/school/manage', '/class/K7M3QP', '/class/K7M3QP/result', '/class/K7M3QP/board']) {
    assert.equal(isClassroomPath(p), true, p);
  }
});

test('일반 화면은 칠판이 아니다', () => {
  for (const p of ['/', '/league', '/kiosk', '/schoolbus', '/classic', '/game/3']) {
    assert.equal(isClassroomPath(p), false, p);
  }
});
