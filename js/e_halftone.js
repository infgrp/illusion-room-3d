// 흩어진 구슬 그림: 구슬 수천 개를 앞뒤로 흩어 매달았는데, 한 점에서 보면 망점(하프톤) 그림 한 장이 된다. 마이클 머피의 ‘지각 예술’과 같은 원리
// 그림판 위의 망점 Q 를 눈 E 에서 뻗은 직선 위로 옮긴다: P = E + t (Q − E). 반지름도 t 배로 키우면 E 에서 보는 겉보기 크기가 그대로다
import { THREE, V3, ui } from "./core.js";
const E = V3(0, 2.0, 9), GX = 2.3, GY = 1.65, SP = 0.072, T0 = 0.5, T1 = 1.65;
let mesh, sl, dots = [], spread = 1, spreadT = 1, pic = "planet";
const M = new THREE.Matrix4(), Q = V3(0, 0, 0), S = V3(1, 1, 1), I = new THREE.Quaternion();
// 그림: 밝기 0~1 을 돌려주는 함수(그림판 좌표 u, v ∈ [−1, 1])
const PICS = {
  planet: ["고리 행성", (g, w, h) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
    const ring = (front) => { g.save(); g.translate(w / 2, h / 2); g.rotate(-0.32); g.scale(1, 0.26); g.lineWidth = 34; g.strokeStyle = "#d8c08a"; g.beginPath(); g.arc(0, 0, w * 0.4, front ? 0 : Math.PI, front ? Math.PI : 2 * Math.PI); g.stroke(); g.restore(); };
    ring(false); const gr = g.createRadialGradient(w * 0.42, h * 0.36, 10, w / 2, h / 2, h * 0.33); gr.addColorStop(0, "#fff"); gr.addColorStop(0.7, "#9a8a70"); gr.addColorStop(1, "#2a2418");
    g.fillStyle = gr; g.beginPath(); g.arc(w / 2, h / 2, h * 0.31, 0, 7); g.fill(); ring(true);
    g.fillStyle = "#fff"; for (const [x, y, r] of [[0.1, 0.15, 5], [0.88, 0.2, 4], [0.8, 0.85, 6], [0.15, 0.8, 3], [0.6, 0.08, 3]]) { g.beginPath(); g.arc(x * w, y * h, r, 0, 7); g.fill(); }
  }],
  heart: ["하트", (g, w, h) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, w, h); const gr = g.createRadialGradient(w * 0.4, h * 0.38, 5, w / 2, h / 2, h * 0.5); gr.addColorStop(0, "#fff"); gr.addColorStop(1, "#333"); g.fillStyle = gr;
    g.save(); g.translate(w / 2, h * 0.52); g.scale(h / 300, h / 300); g.beginPath(); g.moveTo(0, 120); g.bezierCurveTo(-170, 10, -120, -130, 0, -60); g.bezierCurveTo(120, -130, 170, 10, 0, 120); g.fill(); g.restore();
  }],
  word: ["글자 ‘착시’", (g, w, h) => { g.fillStyle = "#000"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.font = `900 ${h * 0.62}px "Noto Sans KR", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("착시", w / 2, h * 0.54); }],
};
function build(group) {
  const cv = document.createElement("canvas"), W = 460, H = 330; cv.width = W; cv.height = H; const g = cv.getContext("2d"); PICS[pic][1](g, W, H); const d = g.getImageData(0, 0, W, H).data;
  const at = (u, v) => { const x = Math.min(W - 1, Math.max(0, Math.round((u / GX * 0.5 + 0.5) * (W - 1)))), y = Math.min(H - 1, Math.max(0, Math.round((0.5 - v / GY * 0.5) * (H - 1)))); return d[(y * W + x) * 4] / 255; };
  dots = []; let k = 1;
  const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);
  for (let j = 0, v = -GY; v <= GY; j++, v += SP * 0.866) for (let u = -GX + (j % 2) * SP / 2; u <= GX; u += SP) {
    const b = at(u, v); if (b < 0.06) continue;
    let t = T0 + (T1 - T0) * rnd(); if (v < 0) t = Math.min(t, (E.y - 0.15) / -v);          // 바닥 밑으로 내려가지 않게 t 를 줄인다
    dots.push({ q: V3(u, E.y + v, 0), r: SP * 0.52 * Math.sqrt(b), t });    // 망점의 넓이 ∝ 밝기
  }
  if (mesh) { group.remove(mesh); mesh.geometry.dispose(); }
  mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb84a, emissiveIntensity: 0.55, roughness: 0.4, metalness: 0.3 }), dots.length);
  group.add(mesh); place();
}
function place() {
  dots.forEach((o, i) => { const t = 1 + spread * (o.t - 1); Q.copy(o.q).sub(E).multiplyScalar(t).add(E); S.setScalar(o.r * t); M.compose(Q, I, S); mesh.setMatrixAt(i, M); });
  mesh.instanceMatrix.needsUpdate = true;
}
export default {
  id: "halftone", name: "흩어진 구슬 그림", icon: "🫧", color: "#ffd27a", short: "허공에 흩어진 구슬이 한 점에서만 그림이 된다", how: "옆으로 돌아가 구슬이 어디 있는지 보세요", tint: 0x705020,
  cam: { persp: true, size: E.z, fov: 30, hfov: 58, target: [0, E.y, 0], elMin: -10 }, floorY: 0, beams: 0.15, stay: 4, travel: 5,
  views: [{ n: "딱 맞는 자리", az: 0, el: 0 }, { n: "조금 옆으로", az: 14, el: 4, secret: true }, { n: "옆에서", az: 78, el: 14, k: 1.5, secret: true }, { n: "위에서", az: 30, el: 62, k: 1.5, secret: true }],
  steps: [
    { t: "허공의 그림", v: 0, act: "far", h: "허공에 그림 한 장이 떠 있습니다. 가까이 보면 크기가 다른 <b>구슬</b>로 찍은 망점 그림입니다. 이제 화면을 조금만 옆으로 끌어 보세요." },
    { t: "흩어지는 그림", v: 1, act: "far", h: "조금만 비켜서도 그림이 <b>부서집니다</b>. 구슬들은 같은 판 위에 있지 않습니다." },
    { t: "사실은 깊은 구름", v: 2, act: "far", h: "옆에서 보면 구슬들이 그림 폭의 두 배가 넘는 깊이로 <b>앞뒤로 흩어져</b> 있습니다. 눈에 가까운 구슬은 작고, 먼 구슬은 큽니다." },
    { t: "직선 위로 옮기기", v: 0, act: "flat", h: `그림판의 망점 $Q$ 를 눈 $E$ 에서 뻗은 직선 위로 옮깁니다.<div class='eq'>$P=E+t\\,(Q-E),\\qquad r'=t\\,r$</div>거리가 $t$ 배가 되면 반지름도 $t$ 배로 키우므로 $E$ 에서 본 겉보기 크기 $r'/(t\\,d)=r/d$ 가 그대로입니다. 슬라이더를 $0$ 으로 두면 모두 그림판 위로 돌아옵니다.` },
    { t: "한 점의 특권", v: 3, act: "far", h: "직선 하나에 구슬 하나이므로, 구슬마다 $t$ 를 아무렇게나 골라도 $E$ 에서는 같은 그림입니다. 미국 조각가 마이클 머피는 이렇게 매단 구슬과 물건으로 한 자리에서만 보이는 그림을 만듭니다." },
  ],
  init(g) {
    build(g);
    ui.select("그림", Object.entries(PICS).map(([k, [n]]) => [k, n]), pic, (v) => { pic = v; build(g); });
    sl = ui.slider("앞뒤로 흩은 정도", 0, 1, 0.01, spread, (x) => `${Math.round(x * 100)} %`, (x) => { spreadT = x; });
    ui.note("0 % 이면 모든 구슬이 그림판 한 장 위에 있습니다. 어느 값이든 ‘딱 맞는 자리’의 그림은 똑같습니다.");
  },
  step(s) { if (!s) return; spreadT = s.act === "flat" ? 0 : 1; sl?.set(spreadT); },
  frame(dt) { if (Math.abs(spreadT - spread) > 1e-4) { spread += (spreadT - spread) * (1 - Math.exp(-dt * 2.2)); if (Math.abs(spreadT - spread) < 1e-3) spread = spreadT; place(); } },
};
