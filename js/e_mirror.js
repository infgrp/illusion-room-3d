// 거울 속의 반란: 스기하라의 변신 입체. 앞에서 본 모양과 거울에서 본 모양을 동시에 만족하는 테두리 곡선
import { THREE, V3, glossy, clearGroup, ui, D2R, smooth } from "./core.js";
import { Reflector } from "three/addons/objects/Reflector.js";
const EL = 40, TAN = Math.tan(EL * D2R), R = 1.45, HT = 1.35, ZM = 2.5, q3 = Math.sqrt(3) / 2;
const arc = (f, n = 48) => Array.from({ length: n + 1 }, (_, i) => { const x = -Math.cos(i / n * Math.PI); return [x, f(x)]; });
const neg = (p) => p.map(([x, y]) => [x, -y]), flip = (p) => p.map(([x, y]) => [-x, y]).reverse();
const circ = arc((x) => Math.sqrt(Math.max(0, 1 - x * x))), arrow = [[-1, 0.3], [0.1, 0.3], [0.1, 0.8], [1, 0]];
const lobe = arc((x) => 0.25 + 0.65 * Math.sqrt(Math.max(0, 1 - Math.pow((Math.abs(x) - 0.5) / 0.5, 2))), 96), point = arc((x) => 0.25 - 1.2 * Math.pow(1 - Math.abs(x), 0.85), 64);
const under = neg(lobe), ls = under.filter(([x]) => x < -0.14), rs = under.filter(([x]) => x > 0.14);   // 스페이드 아래: 두 볼 + 줄기
const spade = [...ls, [-0.14, ls[ls.length - 1][1]], [-0.14, -1.05], [0.14, -1.05], [0.14, rs[0][1]], ...rs];
const fish = [[-1, 0.6], ...Array.from({ length: 25 }, (_, i) => { const a = i / 24; return [-0.62 + 1.62 * a, 0.08 * (1 - a) + 0.62 * Math.sin(Math.PI * Math.pow(a, 0.85))]; })];
// 위에서 본 모양 = [이름, 위쪽 그래프, 아래쪽 그래프] (가로 −1..1)
const S = {
  right: ["오른쪽 화살표 →", arrow, neg(arrow)], left: ["왼쪽 화살표 ←", flip(arrow), neg(flip(arrow))],
  circle: ["원기둥", circ, neg(circ)], hex: ["정육각기둥", [[-1, 0], [-0.5, q3], [0.5, q3], [1, 0]], [[-1, 0], [-0.5, -q3], [0.5, -q3], [1, 0]]],
  square: ["정사각기둥", [[-1, 0.95], [1, 0.95]], [[-1, -0.95], [1, -0.95]]], diamond: ["마름모기둥", [[-1, 0], [0, 1], [1, 0]], [[-1, 0], [0, -1], [1, 0]]],
  heart: ["하트", lobe, point], spade: ["스페이드", neg(point), spade], tri: ["삼각기둥", [[-1, -0.7], [0, 1], [1, -0.7]], [[-1, -0.7], [1, -0.7]]], fish: ["물고기", fish, neg(fish)],
};
const PRE = [["right", "left"], ["circle", "hex"], ["circle", "square"], ["heart", "spade"], ["square", "diamond"], ["fish", "circle"]];
// 꺾은선의 값. side −1 / +1: 같은 x 에 점이 둘이면 왼쪽 / 오른쪽 극한
function val(p, x, side) {
  const seg = []; for (let i = 1; i < p.length; i++) if (p[i][0] - p[i - 1][0] > 1e-9 && x >= p[i - 1][0] - 1e-6 && x <= p[i][0] + 1e-6) seg.push([p[i - 1], p[i]]);
  const [a, b] = side < 0 ? seg[0] : seg[seg.length - 1]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
}
function chain(P, Q) {                                                  // 앞에서 본 그래프 P, 거울에서 본 그래프 Q → 공간 곡선
  const xs = [...new Set([...P, ...Q].map((p) => Math.round(p[0] * 1e6) / 1e6))].sort((a, b) => a - b), o = [];
  const add = (x, a, b) => { const v = V3(x * R, (a + b) * TAN / 2 * R, (b - a) / 2 * R); if (!o.length || o[o.length - 1].distanceTo(v) > 1e-4) o.push(v); };
  for (const x of xs) { if (x > -1) add(x, val(P, x, -1), val(Q, x, -1)); if (x < 1) add(x, val(P, x, 1), val(Q, x, 1)); } return o;
}
const wallM = glossy(0x3c6fe0, { roughness: 0.42, iridescence: 0.15, clearcoat: 0.4 }), rimM = new THREE.MeshStandardMaterial({ color: 0xffe3a0, emissive: 0xffb640, emissiveIntensity: 0.45, roughness: 0.4 });
let body, spin, a = "right", b = "left", api, sa, sb, turn = null, ang = 0;
function build() {
  clearGroup(body); const U = chain(S[a][1], S[b][2]), L = chain(S[a][2], S[b][1]).reverse(), pts = [...U, ...L].filter((p, i, A) => p.distanceTo(A[(i + 1) % A.length]) > 1e-4), n = pts.length, pos = [], idx = [];
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], k = i * 4; pos.push(p.x, p.y, p.z, q.x, q.y, q.z, q.x, q.y - HT, q.z, p.x, p.y - HT, p.z); idx.push(k, k + 2, k + 1, k, k + 3, k + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); body.add(new THREE.Mesh(g, wallM));
  const r = 0.032, cy = new THREE.InstancedMesh(new THREE.CylinderGeometry(r, r, 1, 8), rimM, n), sp = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 10, 8), rimM, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = V3(0, 1, 0);
  pts.forEach((p, i) => { const e = pts[(i + 1) % n], d = e.clone().sub(p), l = d.length(); cy.setMatrixAt(i, m.compose(p.clone().add(e).multiplyScalar(0.5), q.setFromUnitVectors(Y, d.normalize()), V3(1, l, 1))); sp.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)); });
  cy.frustumCulled = sp.frustumCulled = false; body.add(cy, sp); api.relabel(0, `${S[a][0]} | 거울 ${S[b][0]}`);
}
export default {
  id: "mirror", name: "거울 속의 반란", icon: "🪞", color: "#7cc4ff", short: "→ 가 거울에서는 ←, 원기둥이 거울에서는 육각기둥", how: "앞모습과 거울 모습을 골라 짝지어요", tint: 0x2060c0,
  cam: { size: 4.35, w: 7.2, target: [0, 1.0, -1.3] }, floorY: -1.75, beams: 0.35, stay: 5, travel: 4.5,
  views: [{ n: "딱 맞는 자리", az: 0, el: EL }, { n: "옆에서", az: 62, el: 18, secret: true }, { n: "위에서", az: 20, el: 80, secret: true }],
  steps: [
    { t: "거울이 거짓말을?", v: 0, h: "거울은 정직합니다. 그런데 화살표 짝에서 앞은 → 인 물체가 거울 속에서는 ← 입니다. 조절판의 <b>180° 돌리기</b>를 눌러 보세요. 반 바퀴를 돌려도 다시 → 로 보입니다." },
    { t: "물결치는 테두리", v: 1, h: "옆에서 보면 위 테두리가 평평하지 않고 <b>위아래로 물결</b>칩니다. 우리 뇌는 ‘기둥의 윗면은 평평하다’고 믿기 때문에 엉뚱한 모양을 떠올립니다." },
    { t: "두 식을 함께 풀기", v: 0, h: `$\\alpha=${EL}°$ 위에서 내려다보면 점 $(x,y,z)$ 의 화면 높이는 앞에서는 $y\\cos\\alpha-z\\sin\\alpha$, 거울에서는 $z$ 의 부호가 바뀌어 $y\\cos\\alpha+z\\sin\\alpha$ 입니다. 원하는 두 높이를 $a,\\ b$ 로 놓고 연립하면<div class='eq'>$y=\\dfrac{a+b}{2\\cos\\alpha},\\qquad z=\\dfrac{b-a}{2\\sin\\alpha}$</div>` },
    { t: "그래서 무엇이든", v: 2, h: "미지수 2개에 식 2개라 답이 늘 하나 있습니다. 그래서 <b>폭이 같은</b> 두 모양은 무엇이든 한 물체에 담을 수 있습니다. 수학자 스기하라 고키치가 만든 ‘변신 입체’의 원리입니다." },
  ],
  init(g, ap) {
    api = ap; spin = new THREE.Group(); body = new THREE.Group(); spin.add(body); g.add(spin); const Y0 = 1.05;
    const mir = new Reflector(new THREE.PlaneGeometry(6.4, 5.5), { textureWidth: 2048, textureHeight: 1760, multisample: 4, color: 0xb9c4dc }); mir.position.set(0, Y0, -ZM); g.add(mir);
    const fr = glossy(0xd9a441, { metalness: 0.6 }), bar = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.22), fr); m.position.set(x, y + Y0, -ZM - 0.05); g.add(m); };
    bar(6.72, 0.16, 0, 2.8); bar(6.72, 0.16, 0, -2.72); bar(0.16, 5.6, -3.28, 0.04); bar(0.16, 5.6, 3.28, 0.04);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 5.6), new THREE.MeshStandardMaterial({ color: 0x2a2440, roughness: 0.8 })); back.rotation.y = Math.PI; back.position.set(0, Y0, -ZM - 0.12); g.add(back);
    const opt = Object.entries(S).map(([k, v]) => [k, v[0]]), ch = () => { a = sa.get(); b = sb.get(); build(); ap.goTo(0); };
    ui.select("짝 고르기", PRE.map((p, i) => [i, `${S[p[0]][0]}  ↔  ${S[p[1]][0]}`]), 0, (i) => { [a, b] = PRE[i]; sa.set(a); sb.set(b); build(); ap.goTo(0); });
    sa = ui.select("앞에서 본 모양", opt, a, ch); sb = ui.select("거울에서 본 모양", opt, b, ch);
    ui.button("🔄 180° 돌리기", () => { if (!turn) turn = { f: ang, t: 0 }; }, true); build();
  },
  frame(dt) {
    if (turn) { turn.t += dt / 2.6; ang = turn.f + Math.PI * smooth(0, 1, turn.t); if (turn.t >= 1) { ang = (turn.f + Math.PI) % (Math.PI * 2); turn = null; } }
    spin.rotation.y = ang;
  },
};
