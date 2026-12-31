// 번호로 정해지는 난수(0~1) — 상태 없이 그리는 효과가 프레임마다 같은 모양을 갖게 한다.
/** i = 몇 번째 조각, salt = 쓰임새(자리·길이·빠르기마다 다른 값) */
export function grain(i: number, salt: number): number {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
