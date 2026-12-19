// 디지털 해시계의 수학(화면 없이도 돈다): 글자 무늬 · 얇은 원판(슬라이스)의 틈 · 빛줄기가 틈을 지나는지의 판정
// 원통의 축은 지축과 나란하다(z, 북쪽이 +). 해는 축 둘레를 한 시간에 15° 돈다: 시간각 H(오후가 +), 적위 δ 일 때 해의 방향은
//   (cos δ sin H, cos δ cos H, sin δ)   — x 는 서쪽이 +, y 는 바닥에서 멀어지는 쪽
// 원통은 숫자가 바뀌는 시각마다 한 장씩, 그 시각의 해 쪽으로 돌려 놓은 얇은 원판을 축 방향으로 쌓은 것이다. 원판에는 해 쪽으로 곧게 뚫린 틈이 있다
export const D2R = Math.PI / 180;
export const R = 1.48, GY = 3.8, PITCH = 0.48, TS = 0.1, GAP = 0.3, WALL = 0.07;   // 원통 반지름, 축의 높이, 바닥에 찍히는 줄 간격, 원판 한 장의 두께, 글자 사이 막힌 구간의 폭, 틈 사이 벽의 최소 두께
export const STEP_MIN = 40, STEP = STEP_MIN / 4, SPAN = 30, ACC = 6.5, ROWS = 5, COLS = 17;   // 40분 = 10°, 10:00 ~ 14:00, 틈이 빛을 받아 주는 각 ±ACC°
export const K = Math.round(2 * SPAN / STEP) + 1;
const FONT = { 0: "111101101101111", 1: "010110010010111", 2: "111001111100111", 3: "111001111001111", 4: "101101111001001", 5: "111100111001111", 6: "111100111101111", 7: "111001001001001", 8: "111101111101111", 9: "111101111001111" };
export const label = (min) => { const m = Math.round(min); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; };
export const SLOTS = Array.from({ length: K }, (_, k) => { const a = -SPAN + k * STEP, min = 720 + 4 * a; return { k, a, min, label: label(min) }; });
// 칸 배치: 숫자 3 · 막힘 · 숫자 3 · 막힘 · 쌍점 · 막힘 · 숫자 3 · 막힘 · 숫자 3
const CELL = [[0, 0], [0, 1], [0, 2], null, [1, 0], [1, 1], [1, 2], null, [2, 0], null, [3, 0], [3, 1], [3, 2], null, [4, 0], [4, 1], [4, 2]];
export const blank = (c) => !CELL[c];
export function lit(k, r, c) {
  const e = CELL[c]; if (!e) return 0; if (e[0] === 2) return r === 1 || r === 3 ? 1 : 0;
  const ch = SLOTS[k].label.replace(":", "").padStart(4, " ")[e[0] > 2 ? e[0] - 1 : e[0]]; return ch === " " ? 0 : +FONT[ch][r * 3 + e[1]];
}
// 축 방향 배치: 칸 c 의 북쪽 끝에서부터의 거리, 원통의 길이. 숫자 칸 하나는 원판 K 장(북쪽부터 k = 0, 1, …)
const W = (c) => (blank(c) ? GAP : K * TS), Z0 = []; { let z = 0; for (let c = 0; c < COLS; c++) { Z0.push(z); z += W(c); } Z0.push(z); }
export const LEN = Z0[COLS], colZ = (c) => LEN / 2 - Z0[c], colW = W, sliceZ = (c, k) => LEN / 2 - Z0[c] - (k + 1) * TS;   // 칸의 북쪽 끝 z, 칸의 폭, 원판 (c, k) 의 남쪽 끝 z
// 원판 (k, c) 의 틈: 원판을 돌리기 전의 좌표(틈이 y 방향으로 뻗는다)에서 x 의 구간들.
// 줄 r 의 점은 바닥에서 x = (r − 2)·PITCH − GY·tan H 에 찍혀야 하므로 축에서 (r − 2)·PITCH·cos H 만큼 비껴 지나는 빛을 통과시킨다.
// 폭은 그 자리의 현의 길이 L 에 맞춰 L·tan ACC 로 잡는다: 빛이 틈과 Δ 만큼 어긋나면 L·tan|Δ| 만큼 옆으로 밀리므로, 통과율은 1 − tan|Δ| / tan ACC
export function slits(k, c) {
  const ca = Math.cos(SLOTS[k].a * D2R), out = [];
  for (let r = 0; r < ROWS; r++) if (lit(k, r, c)) { const u = (r - 2) * PITCH * ca, w = Math.min(2 * Math.sqrt(R * R - u * u) * Math.tan(ACC * D2R), PITCH * ca - WALL); out.push({ r, u, w, lo: u - w / 2, hi: u + w / 2 }); }
  return out.sort((p, q) => p.lo - q.lo);
}
// 원판 (k, c) 의 평면 안에서(적위 0), 틈의 방향과 Δ° 어긋나고 축에서 d 만큼 비껴 지나는 빛줄기가 원판을 통과하는가:
// 원판 속에 있는 동안(현) x 좌표가 움직이는 범위가 한 틈 안에 온전히 들어 있어야 한다. 통과한 틈을 돌려준다(없으면 null)
export function pass(k, c, d, delta) {
  if (Math.abs(d) >= R) return null; const h = Math.sqrt(R * R - d * d), x = d * Math.cos(delta * D2R), e = Math.abs(h * Math.sin(delta * D2R));
  for (const s of slits(k, c)) if (x - e >= s.lo - 1e-12 && x + e <= s.hi + 1e-12) return s;
  return null;
}
// 시간각 H 일 때 칸 c 의 원판 k 가 줄 r 의 점으로 보내는 빛의 양(그 틈을 똑바로 지날 때를 1 로): 축에서 비껴 난 거리 d 를 촘촘히 훑는다
export function level(k, c, r, H, n = 400) {
  const s = slits(k, c).find((q) => q.r === r); if (!s) return 0; let m = 0; const lo = s.u - 1.5 * s.w, span = 3 * s.w;
  for (let i = 0; i < n; i++) { const p = pass(k, c, lo + (i + 0.5) / n * span, H - SLOTS[k].a); if (p && p.r === r) m++; }
  return m / n * span / s.w;
}
// 닫힌 식: 틈과 Δ° 어긋난 빛의 통과율(현의 길이가 틈의 폭 안에서 변하는 것은 무시한 근사), 적위 δ° 인 빛이 길이 L 의 틈을 지나는 동안 두께 TS 의 원판을 벗어나지 않는 비율
export const ideal = (delta) => Math.max(0, 1 - Math.tan(Math.abs(delta) * D2R) / Math.tan(ACC * D2R));
export const axial = (dec, L) => Math.max(0, 1 - L * Math.tan(Math.abs(dec) * D2R) / TS);
