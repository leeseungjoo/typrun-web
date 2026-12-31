// 방금 한 판의 결과 — 로그인하러 갔다 오는 동안 이 탭에 붙들어 둔다(일반 게임만). 결과 화면이 쓰고, 저장에 성공하면 지운다.
// 결과 화면의 배경(HeistBackdrop)도 읽는다 — 로그인하고 돌아오면 router state 가 비어 있어 잡혔는지 성공했는지 알 수 없다.
export const PENDING_RESULT_KEY = 'typrun_pending_result';

/** 붙들어 둔 결과. 모양은 확인하지 않는다 — 쓰는 쪽이 검사한다. 없거나 저장소가 막혀 있으면 null */
export function readPendingResult(): unknown {
  try {
    const saved = sessionStorage.getItem(PENDING_RESULT_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}
