// 화면마다 깔리는 배경 — node --test scripts/backdropTone.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { backdropTone } from '../src/components/heist/backdropTone.ts';

const assertTone = (tone, paths) => {
  for (const path of paths) assert.equal(backdropTone(path), tone, path);
};

test('달리는 장면은 메인과 종료화면에만 깔린다', () => {
  assertTone('run', ['/', '/game-over']);
});

test('게임 화면에는 배경을 깔지 않는다 — 깔면 같은 장면을 두 번 그린다', () => {
  assertTone('none', ['/game/19']);
});

test('글을 읽으며 치는 화면에는 꽃잎이 날리지 않는다', () => {
  assertTone('calm', ['/test', '/test/stats', '/test/leaderboard', '/race']);
});

test('떨어지는 단어와 긴 글 뒤의 그림은 거의 가린다', () => {
  assertTone('quiet', ['/battle/19/2p', '/battle/invite/ABCD', '/tap', '/privacy', '/terms', '/draw/token']);
});

test('선생님·수업 화면에는 도둑 도시를 깔지 않는다', () => {
  assertTone('relics', ['/school', '/school/manage', '/class/ABC123', '/class/ABC123/result', '/class/ABC123/board']);
});

test('나머지 사이 화면은 밤 도시', () => {
  assertTone('page', ['/league', '/league/19', '/rankings', '/rankings/19', '/daily', '/daily/result', '/c/abcd1234', '/login', '/forgot-password', '/reset-password', '/confirm-email', '/profile', '/insider', '/kiosk']);
});
