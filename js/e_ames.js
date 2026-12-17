// 에임스의 방: 네모난 방의 모든 점을 눈에서 뻗은 직선을 따라 밀거나 당긴 방. 눈 자리에서는 똑같이 네모로 보인다
import { THREE, V3, ui, smooth, glossy } from "./core.js";
const E = V3(0, 1.5, 5), X = 3, Y = 3, Z0 = 2.6, Z1 = -3; let skew = 1;
const k = (dx) => 1 / (1 + skew * (0.2 + 0.26 * dx)), warp = (x, y, z) => { const q = k(x - E.x); return [E.x + (x - E.x) * q, E.y + (y - E.y) * q, E.z + (z - E.z) * q]; };
const faces = []; let room, men = [], swap = 0, swapTo = 0, auto = true, at = 0, ratio, plan, lineG;
function tile(P, _, col) { faces.push({ P, col }); }
function quads() {                                                      // 겉보기 네모 방의 무늬 칸들
  const nx = 6, nz = 6, ny = 4, L = (a, b, t) => a + (b - a) * t;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = L(-X, X, i / nx), b = L(-X, X, (i + 1) / nx), c = L(Z0, Z1, j / nz), d = L(Z0, Z1, (j + 1) / nz), s = 1 - 0.35 * (1 - j / nz); tile([[a, 0, c], [b, 0, c], [b, 0, d], [a, 0, d]], 0, (i + j) % 2 ? [0.93 * s, 0.83 * s, 0.66 * s] : [0.36 * s, 0.17 * s, 0.2 * s]); tile([[a, Y, d], [b, Y, d], [b, Y, c], [a, Y, c]], 0, [0.5, 0.48, 0.62]); }
  const wall = (f, base, n) => { for (let i = 0; i < n; i++) for (let j = 0; j < ny; j++) { const u0 = i / n, u1 = (i + 1) / n, v0 = j / ny, v1 = (j + 1) / ny, s = (i % 2 ? 1 : 0.9) * (j === 0 ? 0.62 : 1); tile([f(u0, v0), f(u1, v0), f(u1, v1), f(u0, v1)], 0, base.map((q) => q * s)); } };
  wall((u, v) => [L(-X, X, u), v * Y, Z1], [0.36, 0.62, 0.72], 12); wall((u, v) => [-X, v * Y, L(Z0, Z1, u)], [0.27, 0.48, 0.6], 10); wall((u, v) => [X, v * Y, L(Z1, Z0, u)], [0.27, 0.48, 0.6], 10);
  for (const sx of [-1, 1]) { const w = (a, b, c, d, col, e) => tile([[a, c, Z1 + e], [b, c, Z1 + e], [b, d, Z1 + e], [a, d, Z1 + e]], 0, col); w(sx * 1.5 - 0.62, sx * 1.5 + 0.62, 1.12, 2.5, [0.95, 0.9, 0.8], 0.02); for (const i of [-1, 1]) for (const j of [0, 1]) w(sx * 1.5 + i * 0.28 - 0.25, sx * 1.5 + i * 0.28 + 0.25, 1.2 + j * 0.63, 1.78 + j * 0.63, [0.16, 0.26, 0.62], 0.03); }
}
function build() {
  const p = [], c = []; for (const { P, col } of faces) { const q = P.map((v) => warp(...v)); p.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]); for (let i = 0; i < 6; i++) c.push(...col); }
  room.geometry.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); room.geometry = g;
  const e = []; const seg = (a, b) => e.push(...warp(...a), ...warp(...b)); for (const y of [0, Y]) { seg([-X, y, Z0], [X, y, Z0]); seg([-X, y, Z1], [X, y, Z1]); for (const x of [-X, X]) seg([x, y, Z0], [x, y, Z1]); } for (const x of [-X, X]) for (const z of [Z0, Z1]) seg([x, 0, z], [x, Y, z]);
  lineG.geometry.dispose(); lineG.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(e, 3)); ratio?.(`${(k(-2) / k(2)).toFixed(2)} 배`);
}
function person(shirt, pants, hair) {
  const g = new THREE.Group(), add = (ge, m, x, y, z) => { const o = new THREE.Mesh(ge, m); o.position.set(x, y, z); g.add(o); return o; }, skin = glossy(0xf2bd94, { iridescence: 0, clearcoat: 0.1, roughness: 0.6 }), s = glossy(shirt, { iridescence: 0, roughness: 0.6 }), q = glossy(pants, { iridescence: 0, roughness: 0.7 }), h = glossy(hair, { iridescence: 0 }), ink = new THREE.MeshBasicMaterial({ color: 0x1a1420 });
  add(new THREE.CapsuleGeometry(0.15, 0.28, 8, 20), s, 0, 0.62, 0); const legs = [-1, 1].map((i) => add(new THREE.CapsuleGeometry(0.065, 0.26, 6, 12).translate(0, -0.15, 0), q, i * 0.08, 0.4, 0)), arms = [-1, 1].map((i) => { const a = add(new THREE.CapsuleGeometry(0.045, 0.28, 6, 12).translate(0, -0.15, 0), s, i * 0.19, 0.8, 0); a.rotation.z = i * 0.25; return a; });
  add(new THREE.SphereGeometry(0.15, 28, 20), skin, 0, 1.05, 0); const hr = add(new THREE.SphereGeometry(0.16, 28, 14, 0, 7, 0, 1.45), h, 0, 1.07, -0.015); hr.rotation.x = -0.3; for (const i of [-1, 1]) add(new THREE.SphereGeometry(0.018, 10, 8), ink, i * 0.055, 1.06, 0.142); const mo = add(new THREE.TorusGeometry(0.04, 0.008, 6, 14, Math.PI), ink, 0, 1.0, 0.142); mo.rotation.z = Math.PI;
  g.userData = { legs, arms }; return g;
}
export default {
  id: "ames", name: "에임스의 방", icon: "🏠", color: "#8fe3c0", short: "걸어가면 거인이 되고 난쟁이가 되는 방", how: "두 사람의 자리를 바꿔 보세요", tint: 0x206050,
  cam: { persp: true, size: 6, fov: 40, hfov: 56, target: [0, 1.5, -1], elMin: -3 }, noStage: true, infoTop: true, beams: 0, stay: 7, travel: 4.5,
  views: [{ n: "엿보는 구멍", az: 0, el: 0 }, { n: "방의 정체", az: 24, el: 48, secret: true, k: 3.3, c: [-4.6, -0.4, -4.2] }, { n: "옆에서", az: 62, el: 20, secret: true, k: 3.1, c: [-1.6, 2.2, -1.4] }],
  steps: [
    { t: "키가 변하는 방", v: 0, h: "두 사람은 <b>키가 똑같습니다</b>. 그런데 오른쪽 구석에 서면 거인, 왼쪽 구석에 서면 난쟁이가 됩니다. 1946년 애덜버트 에임스가 만든 방입니다." },
    { t: "비뚤어진 방", v: 1, h: "위에서 보면 방이 <b>심하게 찌그러져</b> 있습니다. 왼쪽 구석은 멀리, 오른쪽 구석은 가까이 있습니다. 네모난 창문도 바닥 무늬도 모두 사다리꼴입니다." },
    { t: "눈에서 뻗은 직선", v: 1, h: "눈의 위치를 $E$ 라 할 때, 네모난 방의 점 $P$ 를 같은 <b>시선 위</b>의 점으로 옮깁니다.<div class='eq'>$P'=E+k\\,(P-E),\\quad k=\\dfrac{1}{c_0+c_1x}$</div>이렇게 하면 직선은 직선으로 옮겨져 $E$ 에서는 벽이 여전히 반듯해 보입니다." },
    { t: "멀수록 작게", v: 0, h: "보이는 크기는 거리에 반비례합니다. 왼쪽 구석이 오른쪽보다 몇 배 멀면 같은 키도 그만큼 작아 보입니다. 뇌는 ‘방은 네모’라고 굳게 믿어 <b>사람의 키가 변했다</b>고 판단합니다. 조절판에서 찌그러진 정도를 0 으로 해 보세요." },
  ],
  init(g) {
    quads(); room = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.FrontSide })); g.add(room); lineG = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffd98a })); g.add(lineG);
    men = [person(0xff5f7e, 0x2c3566, 0x3a2418), person(0xffc23d, 0x27506a, 0x15121c)]; men.forEach((m) => g.add(m));
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 16), new THREE.MeshBasicMaterial({ color: 0xff6b6b })); eye.position.copy(E); g.add(eye); this.eye = eye;
    ui.button("🚶 자리 바꾸기", () => { auto = false; swapTo = 1 - swapTo; }, true);
    ui.slider("찌그러진 정도", 0, 1, 0.01, 1, (v) => `${Math.round(v * 100)} %`, (v) => { skew = v; build(); }); ratio = ui.stat("두 구석까지 거리의 비"); build();
  },
  enter() { auto = true; at = 0; },
  frame(dt, t, rig) {
    if (auto && (at += dt) > 6) { at = 0; swapTo = 1 - swapTo; } const d = swapTo - swap, go = Math.abs(d) > 1e-3; swap += Math.sign(d) * Math.min(Math.abs(d), dt / 3.2); const s = smooth(0, 1, swap); this.eye.visible = rig.k > 1.1;
    men.forEach((m, i) => { const x = (i ? 1 : -1) * (2 - 4 * s), z = i ? -2.3 : -1.7, [a, b, c] = warp(x, 0, z); m.position.set(a, b, c); m.rotation.y = go ? (i ? -1 : 1) * Math.sign(d) * 1.3 * Math.min(1, 6 * s, 6 * (1 - s)) : 0; const w = go ? Math.sin(t * 9) * 0.6 : 0; m.userData.legs.forEach((l, j) => { l.rotation.x = j ? w : -w; }); m.userData.arms.forEach((l, j) => { l.rotation.x = j ? -w : w; }); });
  },
};
