// 디지털 해시계의 수학(화면 없이도 돈다): 글자 무늬 · 통로의 배치 · 빛줄기 추적 · 해의 자리
// 막대 좌표: u = 지축 방향(북극 쪽이 +, 막대의 길이 방향), h = 막대의 두께 방향(춘분 정오의 해 쪽이 +, 밑면이 0), v = 동쪽이 +. 길이의 단위는 틈의 폭 A
// 글자는 막대의 길이 방향으로 읽는다: 북쪽 끝이 글자의 왼쪽, 동쪽이 글자의 위(서쪽에 서서 바닥을 내려다보면 바로 읽힌다)
// 해의 방향은 (sin δ, cos δ cos H, −cos δ sin H). δ 는 적위, H 는 시간각(오후가 +). 해는 점광원으로 본다(시지름 0.53° 는 넣지 않았다)
export const D2R = Math.PI / 180, OBL = 23.44;
const FONT = { 0: "111101101101111", 1: "010110010010111", 2: "111001111100111", 3: "111001111001111", 4: "101101111001001", 5: "111100111001111", 6: "111100111101111", 7: "111001001001001", 8: "111101111101111", 9: "111101111001111", " ": "000000000000000" };
export const label = (min) => { const m = Math.round(min); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; };
export const A = 1, B = 6, ROWS = 17, COLS = 5, TOL = 24, MARGIN = 0.04, NV = 4, NU = B;   // 틈 A × B(남북으로 길다), 지축 방향으로 ROWS 칸 · 동서로 COLS 칸, 통로가 받아 주는 적위 ±TOL°, 틈 하나에 빛줄기 NV × NU 개
const slope = (H) => -Math.tan(H * D2R);
// 시간각 ±SPAN° 동안(30 이면 10:00 ~ 14:00, 45 이면 9:00 ~ 15:00) 숫자가 stepMin 분마다 바뀌는 블록을 설계한다.
// 간격이 촘촘할수록 통로가 길어지고(LEN), 범위가 넓을수록 부채꼴이 넓어져, 그만큼 점 사이(Q, PU)를 멀리 띄워야 한다
export function design(stepMin, SPAN = 30) {
  const STEP = stepMin / 4, NK = Math.round(2 * SPAN / STEP) + 1, HK = (k) => -SPAN + k * STEP, minuteOf = (k) => 720 + 4 * HK(k);
  // 두께: 이웃 장면의 기울기 차가 가장 작은 곳(정오 둘레, tan STEP)에서도 벽 기울기의 여유 G 가 들어가도록
  const LEN = Math.ceil(10 * A * (1 + MARGIN) * 1.05 / Math.tan(STEP * D2R)) / 10, G = (A / LEN) * (1 + MARGIN);
  // 통로 (r, c, k) 는 쐐기꼴: 밑면의 틈에서 시작해 위로 가며 벌어진다. 동서 방향의 두 벽은 이웃 장면의 빛(기울기 TK[k ± 1])이 딱 막히는 기울기
  //   −A/2 + h·LO[k] ≤ v − XS(c) ≤ A/2 + h·HI[k] ,  |u − US(r)| ≤ B/2 + h·FK[k] ,  0 ≤ h ≤ LEN
  // 지축 방향으로 벌어지는 정도 FK 는 모든 장면에 같게(가장 많이 비껴가는 범위 끝의 값으로) 두어, 한 틈의 통로들이 같은 홈(슬롯) 안에 놓이게 한다
  const TK = [], LO = [], HI = [], FK = [];
  for (let k = 0; k < NK; k++) { TK.push(slope(HK(k))); LO.push(slope(HK(k) + STEP) + G); HI.push(slope(HK(k) - STEP) - G); FK.push(Math.tan(TOL * D2R) / Math.cos(SPAN * D2R)); }
  const FANW = A + 2 * LEN * HI[0], Q = Math.ceil(FANW + 0.3);                                   // 한 틈의 통로들이 윗면에서 차지하는 폭, 그것이 겹치지 않는 틈 간격(동서)
  const DRIFT = LEN * (Math.tan(OBL * D2R) + Math.tan(TOL * D2R)) / Math.cos(SPAN * D2R), PU = B + 2 * Math.ceil(DRIFT / 2 + 0.05);   // 빛이 지축 방향으로 비껴가는 거리 + 통로가 벌어진 거리, 그보다 넓게 띄운 줄 간격
  const US = (r) => ((ROWS - 1) / 2 - r) * PU, XS = (c) => (c - (COLS - 1) / 2) * Q;             // 줄 r(0 이 맨 위)과 칸 c(0 이 맨 서쪽)의 틈 가운데
  const HU = ROWS * PU / 2, HV = COLS * Q / 2, BU = HU - (PU - B) / 2 + LEN * FK[0] + 2, BV = HV - (Q - A) / 2 + LEN * HI[0] + 2;   // 글자 영역(칸 전체)의 반폭, 블록의 반폭(어느 통로도 옆면으로 나가지 않는다)
  // BITS[k][r]: 장면 k 에서 지축 방향 r 번째 줄(0 이 북쪽 끝 = 글자의 맨 왼쪽 세로줄)에 켜지는 칸(비트 c, 0 이 서쪽 = 글자의 맨 아래).
  // 글자의 세로줄 배치는 숫자 3 · 빈칸 · 숫자 3 · 빈칸 · 쌍점 · 빈칸 · 숫자 3 · 빈칸 · 숫자 3
  const BITS = Array.from({ length: NK }, (_, k) => {
    const m = minuteOf(k), t = String(Math.floor(m / 60)).padStart(2, " ") + String(m % 60).padStart(2, "0"), rows = new Int32Array(ROWS);
    [0, 4, 10, 14].forEach((r0, i) => { for (let gr = 0; gr < 5; gr++) for (let gc = 0; gc < 3; gc++) if (FONT[t[i]][gr * 3 + gc] === "1") rows[r0 + gc] |= 1 << (4 - gr); });
    rows[8] |= (1 << 3) | (1 << 1); return rows;
  });
  const lit = (k, r, c) => (BITS[k][r] >> c) & 1;
  // 밑면의 점 (u0, v0) 에서 해 쪽으로 올라가는 빛줄기 (u0 + hσ, v0 + hτ) 가 윗면까지 줄곧 통로 속에 있으면 1.
  // 지금 들어 있는 통로들 가운데 가장 멀리 가는 것을 골라 그 끝으로 옮겨 가기를 되풀이한다(통로들의 합집합이 [0, LEN] 을 덮는지를 정확히 판정).
  // 다른 칸 · 다른 줄의 통로도 모두 살피므로, 통로끼리 이어져 빛이 새는 길이 있다면 그것도 그대로 드러난다
  function pass(u0, v0, sig, tau) {
    let h = 0;
    for (let it = 0; it < 64; it++) {
      const hp = h + 1e-7, u = u0 + hp * sig, v = v0 + hp * tau; let best = h;
      for (let k = 0; k < NK; k++) {
        const c0 = Math.max(0, Math.ceil((v - A / 2 - hp * HI[k]) / Q + (COLS - 1) / 2)), c1 = Math.min(COLS - 1, Math.floor((v + A / 2 - hp * LO[k]) / Q + (COLS - 1) / 2)), w = B / 2 + hp * FK[k];
        for (let c = c0; c <= c1; c++) for (let r = 0; r < ROWS; r++) {
          if (!((BITS[k][r] >> c) & 1) || Math.abs(u - US(r)) > w) continue;
          let ex = LEN; const e = v0 - XS(c), du = u0 - US(r);
          if (tau - HI[k] > 1e-12) ex = Math.min(ex, (A / 2 - e) / (tau - HI[k])); if (LO[k] - tau > 1e-12) ex = Math.min(ex, (A / 2 + e) / (LO[k] - tau));
          if (sig - FK[k] > 1e-12) ex = Math.min(ex, (B / 2 - du) / (sig - FK[k])); if (-sig - FK[k] > 1e-12) ex = Math.min(ex, (B / 2 + du) / (-sig - FK[k]));
          if (ex > best) best = ex;
        }
      }
      if (best >= LEN - 1e-7) return 1; if (best <= hp) return 0; h = best;
    }
    return 0;
  }
  // 틈 하나만 있다고 할 때 장면 k 의 통로가 통과시키는 비율(닫힌 식). 추적 결과와 견주는 데 쓴다
  const ideal = (k, H) => { const t = slope(H); return Math.max(0, Math.min(1, 1 - LEN * Math.max(t - HI[k], LO[k] - t, 0) / A)); };
  // 틈마다 NV × NU 개의 빛줄기를 쏘아 밝기(0 또는 255)를 out 에 채운다. out 은 글자 영역 전체의 그림: 가로 TW = 동서(틈의 폭 A 를 NV 칸으로), 세로 TH = 지축(길이 1 에 한 칸, 아래가 −u)
  const TW = COLS * Q * NV, TH = ROWS * PU, X0 = (c) => c * Q * NV + (Q - A) / 2 * NV, Y0 = (r) => (ROWS - 1 - r) * PU + (PU - B) / 2;
  function render(out, H, dec) {
    out.fill(0); if (Math.abs(H) > 85) return out; const sig = Math.tan(dec * D2R) / Math.cos(H * D2R), tau = slope(H);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (let j = 0; j < NU; j++) for (let i = 0; i < NV; i++)
      if (pass(US(r) + ((j + 0.5) / NU - 0.5) * B, XS(c) + ((i + 0.5) / NV - 0.5) * A, sig, tau)) out[(Y0(r) + j) * TW + X0(c) + i] = 255;
    return out;
  }
  // 틈 하나의 밝기(0 ~ 1): render 가 채운 그림에서 읽는다
  const level = (out, r, c) => { let n = 0; for (let j = 0; j < NU; j++) for (let i = 0; i < NV; i++) n += out[(Y0(r) + j) * TW + X0(c) + i]; return n / (255 * NV * NU); };
  return { stepMin, SPAN, STEP, NK, HK, minuteOf, LEN, G, TK, LO, HI, FK, FANW, DRIFT, Q, PU, US, XS, HU, HV, BU, BV, lit, pass, ideal, TW, TH, render, level, fill: A * B / (Q * PU) };
}

// ── 해의 자리(천문력의 간단한 식, 오차는 0.01° 안팎): 날짜 → 적위 δ(°) 와 균시차(분, 해시계 − 평균시) ──
export function sun(year, dayOfYear) {
  const n = Date.UTC(year, 0, dayOfYear, 3) / 864e5 - 10957.5;             // 그날 한국 시각 정오(= 3시 UTC)의 J2000.0 기준 날수
  const L = 280.46 + 0.9856474 * n, g = (357.528 + 0.9856003 * n) * D2R, lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D2R, ob = (23.439 - 4e-7 * n) * D2R;
  const dec = Math.asin(Math.sin(ob) * Math.sin(lam)) / D2R, ra = Math.atan2(Math.cos(ob) * Math.sin(lam), Math.cos(lam)) / D2R;
  let e = (L - ra) % 360; if (e > 180) e -= 360; if (e < -180) e += 360;
  return { dec, eot: e * 4 };
}
