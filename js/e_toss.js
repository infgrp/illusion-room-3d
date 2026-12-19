// 던진 막대는 왜 누워 있을까: 허공에서 도는 막대를 아무 순간에 보면 '거의 수평' 이 '거의 수직' 보다 훨씬 많다
// 방향 u 는 단위구 위의 점(±u). 수직 = 두 극의 모자(넓이 ∝ δ²), 수평 = 적도의 띠(넓이 ∝ δ). 등방이면 P(수평)/P(수직) = cot(δ/2) ≈ 2/δ
// 공중에서는 무게중심에 대한 토크가 없어 각운동량 L 이 보존되고, 가는 막대의 축은 L 에 수직인 평면 안에서 등속으로 돈다
import { THREE, V3, ui } from "./core.js";
const N = 36, LEN = 0.9, G = V3(3.7, 2.3, 0), R = 1.1, GRAV = 9.8, BIN = 0.05, NB = 1800, MAXP = 6000, FLIP = 20 * Math.PI / 180, D = Math.PI / 180;
const C_H = new THREE.Color(0x5fd0ff), C_V = new THREE.Color(0xffa040), C_O = new THREE.Color(0x6e6b86);
const MODES = { iso: "아무렇게나 (각운동량 등방)", flip: "공중제비 (각운동량 수평 ±20°)", planar: "한 평면 안에서만 (2차원)" };
let mode = "iso", dH = 10, dV = 10, inH, inV, sld, paused = false, rods = [], hist = new Float64Array(NB), nObs = 0, globe, band, caps, dots, dotN = 0, dotI = 0, cv, sel, st = {}, drawT = 0;
const Y = V3(0, 1, 0), q = new THREE.Quaternion(), tmp = V3(0, 0, 0);

// ── 각운동량 방향과, 그에 수직인 평면의 정규직교기저 ──
function sampleL() {
  const r = Math.random(), a = 2 * Math.PI * Math.random();
  if (mode === "planar") return V3(0, 0, 1);                                       // 화면과 나란한 연직면 안에서만 돈다
  if (mode === "flip") { const b = (2 * r - 1) * FLIP; return V3(Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)); }
  const y = 2 * r - 1, s = Math.sqrt(1 - y * y); return V3(s * Math.cos(a), y, s * Math.sin(a));   // 구면 위 균등
}
function basis(L) {
  const e1 = L.clone().cross(Math.abs(L.y) < 0.9 ? Y : V3(1, 0, 0)).normalize(); return [e1, L.clone().cross(e1)];
}
const axisAt = (r, out) => out.copy(r.e1).multiplyScalar(Math.cos(r.ph)).addScaledVector(r.e2, Math.sin(r.ph));

// ── 이론: 고도각 α(수평면과 이루는 각)의 누적분포 F(x) = P(α < x) ──
// L 의 고도가 b 이면 막대 축의 높이 성분은 |u_y| = cos b · |sin φ| (φ 균등) 이므로 P(|u_y| < s) = (2/π) asin(min(1, s / cos b))
function cdf(x) {
  if (mode === "iso") return Math.sin(x);
  if (mode === "planar") return 2 * x / Math.PI;
  let s = 0; const M = 400;
  for (let i = 0; i < M; i++) { const b = (-1 + (2 * i + 1) / M) * FLIP; s += (2 / Math.PI) * Math.asin(Math.min(1, Math.sin(x) / Math.cos(b))); }
  return s / M;
}

// ── 관측 기록: 고도각 0.05° 칸의 도수분포. δ 를 바꿔도 다시 셀 수 있다 ──
function record(uy) { const a = Math.asin(Math.min(1, Math.abs(uy))) / D; hist[Math.min(NB - 1, Math.floor(a / BIN))]++; nObs++; }
function counts() {
  const kh = Math.round(dH / BIN), kv = NB - Math.round(dV / BIN); let h = 0, v = 0;
  for (let i = 0; i < kh; i++) h += hist[i]; for (let i = kv; i < NB; i++) v += hist[i]; return [h, v];
}
const kind = (uy) => { const a = Math.asin(Math.min(1, Math.abs(uy))) / D; return a < dH ? C_H : a > 90 - dV ? C_V : C_O; };

// ── 방향 구 위의 점 ──
function addDot(u) {
  const P = dots.geometry.attributes.position, Cc = dots.geometry.attributes.color;
  for (const s of [1, -1]) {
    P.setXYZ(dotI, s * u.x * R * 1.012, s * u.y * R * 1.012, s * u.z * R * 1.012); const c = kind(u.y); Cc.setXYZ(dotI, c.r, c.g, c.b);
    dotI = (dotI + 1) % MAXP; dotN = Math.min(MAXP, dotN + 1);
  }
  P.needsUpdate = Cc.needsUpdate = true; dots.geometry.setDrawRange(0, dotN);
}
function recolor() {
  const P = dots.geometry.attributes.position, Cc = dots.geometry.attributes.color;
  for (let i = 0; i < dotN; i++) { const c = kind(P.getY(i) / (R * 1.012)); Cc.setXYZ(i, c.r, c.g, c.b); } Cc.needsUpdate = true;
}
function zones() {
  for (const m of [band, ...caps]) m.geometry.dispose(); const h = dH * D, v = dV * D;
  band.geometry = new THREE.SphereGeometry(R * 1.004, 96, 12, 0, 2 * Math.PI, Math.PI / 2 - h, 2 * h);
  caps[0].geometry = new THREE.SphereGeometry(R * 1.004, 96, 12, 0, 2 * Math.PI, 0, v);
  caps[1].geometry = new THREE.SphereGeometry(R * 1.004, 96, 12, 0, 2 * Math.PI, Math.PI - v, v);
}

// ── 막대 던지기 ──
function spinUp(r) { [r.e1, r.e2] = basis(sampleL()); r.ph = Math.random() * 2 * Math.PI; r.w = (4 + 6 * Math.random()) * (Math.random() < 0.5 ? -1 : 1); }
function toss(r, wait = 0) {
  r.p.set(-3.6 + 4.6 * Math.random(), 0.35, -1.3 + 2.6 * Math.random()); r.v.set((Math.random() - 0.5) * 0.8, 6.2 + 1.6 * Math.random(), (Math.random() - 0.5) * 0.6);
  r.wait = wait; spinUp(r);
}
function reset() { hist.fill(0); nObs = 0; dotN = dotI = 0; dots.geometry.setDrawRange(0, 0); for (const r of rods) spinUp(r); }
function batch(n) {
  for (let i = 0; i < n; i++) { const r = {}; spinUp(r); r.ph = Math.random() * 2 * Math.PI; axisAt(r, tmp); record(tmp.y); if (i % 60 === 0) addDot(tmp); }
}

// ── 허용 오차 지정: 0.05° ≤ δ, δ_H + δ_V ≤ 90° (두 구역이 겹치지 않게). 틀린 값은 되돌린다 ──
const fmtD = (x) => String(+x.toFixed(2)), aria = (t) => [...ui.root.querySelectorAll("input[type=text]")].pop()?.setAttribute("aria-label", t);
function setTol(h, v) {
  const q = (x) => Math.round(x / BIN) * BIN;
  if (!Number.isFinite(h) || !Number.isFinite(v)) return; h = q(h); v = q(v);
  if (h < BIN || v < BIN || h + v > 90 + 1e-9) return;   // 받아들일 수 없는 값은 무시한다(쓰는 도중일 수 있다). 적용된 값은 수치 칸에 보인다
  dH = h; dV = v; zones(); recolor(); inH.set(fmtD(dH)); inV.set(fmtD(dV)); sld.set(dH === dV && dH >= 0.5 && dH <= 30 ? dH : sld.get());
}

// ── 고도각 막대그래프: 시뮬레이션(막대) 과 이론(선) ──
function draw() {
  const g = cv.getContext("2d"), W = cv.width, H = cv.height, K = 18, pad = 18; g.clearRect(0, 0, W, H);
  const sim = [], th = []; for (let k = 0; k < K; k++) { let s = 0; for (let i = k * 100; i < (k + 1) * 100; i++) s += hist[i]; sim.push(nObs ? s / nObs : 0); th.push(cdf((k + 1) * 5 * D) - cdf(k * 5 * D)); }
  const top = Math.max(0.12, ...sim, ...th) * 1.1, bw = (W - 2 * pad) / K, yy = (p) => H - pad - (p / top) * (H - 2 * pad);
  for (let k = 0; k < K; k++) { const a = k * 5 + 2.5; g.fillStyle = a < dH ? "#5fd0ff" : a > 90 - dV ? "#ffa040" : "rgba(150,146,180,.6)"; g.fillRect(pad + k * bw + 1, yy(sim[k]), bw - 2, H - pad - yy(sim[k])); }
  g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); for (let k = 0; k < K; k++) { g.lineTo(pad + k * bw, yy(th[k])); g.lineTo(pad + (k + 1) * bw, yy(th[k])); } g.stroke();
  g.fillStyle = "#c8cbe6"; g.font = "20px sans-serif"; g.fillText("0° 수평", pad, H - 1); g.textAlign = "right"; g.fillText("90° 수직", W - pad, H - 1); g.textAlign = "left";
}

export default {
  id: "toss", name: "던진 막대는 왜 누울까", icon: "🥢", color: "#7fe0c0", short: "허공의 막대를 찍으면 누운 막대가 선 막대보다 열 배 넘게 많다", how: "δ 를 바꾸며 수치를 지켜보세요", tint: 0x1f5a50,
  cam: { size: 3.0, w: 10.6, target: [0.2, 2.3, 0] }, floorY: 0, beams: 0.35, stay: 6, travel: 4,
  views: [{ n: "정면", az: 0, el: 6 }, { n: "방향 구", az: 25, el: 24, zoom: 2.3, c: [G.x, G.y, G.z] }, { n: "위에서", az: 0, el: 84, secret: true }],
  steps: [
    { t: "수평일까 수직일까", v: 0, act: "iso", h: "막대 서른여섯 개를 아무렇게나 돌려 던집니다. 어느 순간 사진을 찍으면 거의 누운 막대(<b style='color:#5fd0ff'>하늘색</b>)와 거의 선 막대(<b style='color:#ffa040'>주황</b>) 가운데 어느 쪽이 많을까요? 기준은 수평 또는 수직에서 $\\delta$ 이내(처음에는 $10°$)입니다. 조절판의 수치를 지켜보세요." },
    { t: "방향은 구 위의 점", v: 1, act: "iso", h: "막대의 방향을 지름의 양 끝, 곧 구 위의 두 점으로 찍었습니다. 수직은 북극과 남극의 작은 <b>모자</b>, 수평은 적도를 감는 <b>띠</b>입니다. 모자는 한 점 둘레라서 넓이가 $\\delta^2$ 에 비례하고, 띠는 원 하나 둘레라서 $\\delta$ 에 비례합니다." },
    { t: "아르키메데스의 띠", v: 1, act: "iso", h: `반지름 $R$ 인 구를 두 평행 평면으로 자른 띠의 넓이는 $2\\pi R h$ 로, 두 평면 사이의 거리 $h$ 에만 달려 있습니다(아르키메데스). 그래서 방향이 구 위에 고르게 퍼지면 높이 성분 $\\cos\\theta$ 는 $[-1,1]$ 에서 고르게 퍼지고, 수평 확률 $P_H$ 와 수직 확률 $P_V$ 는<div class='eq'>$P_H=\\sin\\delta,\\qquad P_V=1-\\cos\\delta$</div><div class='eq'>$\\dfrac{P_H}{P_V}=\\cot\\dfrac{\\delta}{2}\\approx\\dfrac{2}{\\delta}$</div>입니다. $\\delta=10°$ 이면 약 $11.4$ 배, $\\delta=1°$ 이면 약 $115$ 배입니다. 수평과 수직의 허용 각을 따로 $\\delta_H$, $\\delta_V$ 로 두면<div class='eq'>$\\dfrac{P_H}{P_V}=\\dfrac{\\sin\\delta_H}{1-\\cos\\delta_V}$</div>입니다.` },
    { t: "평면 안에서라면", v: 0, act: "planar", h: "막대가 화면과 나란한 한 평면 안에서만 돈다면 방향은 원 위의 점입니다. 수평과 수직이 모두 원 위의 두 점 둘레의 호이므로 $P_H=P_V=2\\delta/\\pi$ 로 같습니다. ‘반반’ 이라는 직관은 이 2차원 그림에서 온 것입니다." },
    { t: "던지는 법이 바꾼다", v: 0, act: "flip", h: `공중에서는 중력이 무게중심에 작용하므로 무게중심에 대한 토크가 없고, 각운동량 $\\vec L$ 이 보존됩니다. 가는 막대의 축은 $\\vec L$ 에 수직인 평면 안에서 돕니다. 손목으로 휙 던져 $\\vec L$ 이 거의 수평이면 막대는 연직면 안에서 공중제비를 돌고, 비율은 $\\delta=10°$ 에서 약 $2.6$ 배로 줄어듭니다. ‘11 배’ 는 방향이 구 위에 고르게 퍼진다는 <b>가정</b>에서 나온 값입니다.` },
  ],
  init(g) {
    const rodGeo = new THREE.CylinderGeometry(0.035, 0.035, LEN, 14); rodGeo.translate(0, 0, 0);
    const tipGeo = new THREE.SphereGeometry(0.05, 12, 8);
    for (let i = 0; i < N; i++) {
      const m = new THREE.MeshStandardMaterial({ color: C_O.clone(), roughness: 0.4, metalness: 0.1, emissive: C_O.clone(), emissiveIntensity: 0.15 });
      const o = new THREE.Group(), body = new THREE.Mesh(rodGeo, m), t1 = new THREE.Mesh(tipGeo, m), t2 = new THREE.Mesh(tipGeo, m);
      t1.position.y = LEN / 2; t2.position.y = -LEN / 2; o.add(body, t1, t2); body.castShadow = true; g.add(o);
      const r = { o, m, p: V3(0, 0, 0), v: V3(0, 0, 0), e1: null, e2: null, ph: 0, w: 0, wait: 0 }; toss(r, Math.random() * 1.6); rods.push(r);
    }
    globe = new THREE.Group(); globe.position.copy(G); g.add(globe);
    globe.add(new THREE.Mesh(new THREE.SphereGeometry(R, 64, 32), new THREE.MeshStandardMaterial({ color: 0x223050, transparent: true, opacity: 0.55, roughness: 0.6, depthWrite: false })));
    const zm = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
    band = new THREE.Mesh(new THREE.BufferGeometry(), zm(0x5fd0ff)); caps = [new THREE.Mesh(new THREE.BufferGeometry(), zm(0xffa040)), new THREE.Mesh(new THREE.BufferGeometry(), zm(0xffa040))]; globe.add(band, ...caps); zones();
    const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.7 * R, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })); globe.add(ax);
    const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3)); dg.setAttribute("color", new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3)); dg.setDrawRange(0, 0);
    dots = new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.045, vertexColors: true })); dots.frustumCulled = false; globe.add(dots);

    sel = ui.select("던지는 방식", Object.entries(MODES), mode, (v) => { mode = v; reset(); });
    // 허용 오차: 슬라이더는 둘을 함께, 입력 칸은 하나씩 정한다. 기록 칸이 0.05° 이므로 0.05° 단위로 맞춘다
    sld = ui.slider("허용 각 <i>δ</i> (수평 = 수직)", 0.5, 30, 0.5, dH, (x) => (dH === dV ? `${x.toFixed(1)}°` : "따로 지정됨"), (x) => setTol(x, x)); [...ui.root.querySelectorAll("input[type=range]")].pop().setAttribute("aria-label", "허용 각 (수평 = 수직)");
    inH = ui.text("수평 허용 각 <i>δ</i><sub>H</sub> (°)", fmtD(dH), 6, (t) => t.trim() && setTol(+t, dV)); aria("수평 허용 각 (도)");
    inV = ui.text("수직 허용 각 <i>δ</i><sub>V</sub> (°)", fmtD(dV), 6, (t) => t.trim() && setTol(dH, +t)); aria("수직 허용 각 (도)");
    st.tol = ui.stat("적용된 허용 각");
    ui.note("허용 각은 0.05° 단위로 맞춰지며, 두 구역이 겹치지 않도록 <i>δ</i><sub>H</sub> + <i>δ</i><sub>V</sub> ≤ 90° 이어야 합니다.");
    ui.button("멈춤", (b) => { paused = !paused; b.classList.toggle("on", paused); b.textContent = paused ? "다시 던지기" : "멈춤"; });
    ui.button("10만 번 더 던지기", () => batch(100000), true);
    ui.button("기록 지우기", () => reset());
    ui.br(); ui.button("📄 유도 문서 (PDF)", () => open("docs/rod_toss.pdf", "_blank", "noopener"));
    st.n = ui.stat("관측 수"); st.h = ui.stat("수평 비율 <i>P</i><sub>H</sub>"); st.v = ui.stat("수직 비율 <i>P</i><sub>V</sub>"); st.r = ui.stat("수평 ÷ 수직 (실험)"); st.t = ui.stat("수평 ÷ 수직 (이론)");
    cv = ui.note("<canvas width='560' height='230' style='width:100%;height:auto;display:block'></canvas>고도각 분포: 막대는 실험, 흰 선은 이론. 수평 쪽이 높고 수직 쪽으로 갈수록 낮아집니다(3차원에서 밀도 ∝ cos α).").firstChild;
    ui.note("화면에서 짧아 보이는 막대도 카메라 쪽을 향해 누워 있으면 수평입니다. 판정은 화면이 아니라 3차원 방향으로 합니다. 날아가는 막대의 관측은 프레임마다 이어져 서로 상관되므로 관측 수만큼 정밀하지는 않습니다. ‘10만 번 더 던지기’ 는 서로 독립인 던지기입니다.");
  },
  step(s) { if (!s || !s.act || s.act === mode) return; mode = s.act; sel.set(mode); reset(); },
  frame(dt) {
    if (!paused) {
      for (const r of rods) {
        if (r.wait > 0) { r.wait -= dt; r.o.visible = false; continue; }
        r.o.visible = true; r.v.y -= GRAV * dt; r.p.addScaledVector(r.v, dt); r.ph += r.w * dt;
        if (r.p.y < 0.35 && r.v.y < 0) { toss(r, Math.random() * 0.4); continue; }
        axisAt(r, tmp); r.o.position.copy(r.p); r.o.quaternion.copy(q.setFromUnitVectors(Y, tmp));
        if (r.p.y > 0.6) record(tmp.y);
      }
      for (let k = 0; k < 3; k++) { const r = rods[(Math.random() * N) | 0]; if (r.o.visible && r.p.y > 0.6) addDot(axisAt(r, tmp)); }
    }
    for (const r of rods) { const c = kind(axisAt(r, tmp).y); r.m.color.lerp(c, 0.35); r.m.emissive.lerp(c, 0.35); r.m.emissiveIntensity = c === C_O ? 0.05 : 0.8; }
    globe.rotation.y += dt * 0.15;
    const [h, v] = counts(), th = cdf(dH * D) / (1 - cdf(Math.PI / 2 - dV * D));
    st.n(nObs.toLocaleString()); st.tol(`수평 ${fmtD(dH)}°, 수직 ${fmtD(dV)}°`); st.h(nObs ? (h / nObs).toFixed(4) : "–"); st.v(nObs ? (v / nObs).toFixed(4) : "–");
    st.r(v ? `${(h / v).toFixed(2)} 배` : h ? "∞" : "–"); st.t(`${th.toFixed(2)} 배`);
    if ((drawT += dt) > 0.4) { drawT = 0; draw(); }
  },
};
