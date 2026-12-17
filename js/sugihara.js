// 스기하라의 변신 입체 공용: 위에서 본 모양 목록, 두 방향의 모양을 함께 만족하는 테두리 곡선, 벽과 테두리 만들기
import { THREE, V3 } from "./core.js";
const q3 = Math.sqrt(3) / 2;
const arc = (f, n = 48) => Array.from({ length: n + 1 }, (_, i) => { const x = -Math.cos(i / n * Math.PI); return [x, f(x)]; });
export const neg = (p) => p.map(([x, y]) => [x, -y]), flip = (p) => p.map(([x, y]) => [-x, y]).reverse();
const circ = arc((x) => Math.sqrt(Math.max(0, 1 - x * x))), arrow = [[-1, 0.3], [0.1, 0.3], [0.1, 0.8], [1, 0]];
const lobe = arc((x) => 0.25 + 0.65 * Math.sqrt(Math.max(0, 1 - Math.pow((Math.abs(x) - 0.5) / 0.5, 2))), 96), point = arc((x) => 0.25 - 1.2 * Math.pow(1 - Math.abs(x), 0.85), 64);
const under = neg(lobe), ls = under.filter(([x]) => x < -0.14), rs = under.filter(([x]) => x > 0.14);   // 스페이드 아래: 두 볼 + 줄기
const spade = [...ls, [-0.14, ls[ls.length - 1][1]], [-0.14, -1.05], [0.14, -1.05], [0.14, rs[0][1]], ...rs];
const fish = [[-1, 0.6], ...Array.from({ length: 25 }, (_, i) => { const a = i / 24; return [-0.62 + 1.62 * a, 0.08 * (1 - a) + 0.62 * Math.sin(Math.PI * Math.pow(a, 0.85))]; })];
// 위에서 본 모양 = [이름, 위쪽 그래프, 아래쪽 그래프] (가로 −1..1). 위쪽 = 보는 사람에게서 먼 쪽
export const S = {
  right: ["오른쪽 화살표 →", arrow, neg(arrow)], left: ["왼쪽 화살표 ←", flip(arrow), neg(flip(arrow))],
  circle: ["원기둥", circ, neg(circ)], hex: ["정육각기둥", [[-1, 0], [-0.5, q3], [0.5, q3], [1, 0]], [[-1, 0], [-0.5, -q3], [0.5, -q3], [1, 0]]],
  hexv: ["벌집 정육각기둥", [[-1, 1 / Math.sqrt(3)], [0, 2 / Math.sqrt(3)], [1, 1 / Math.sqrt(3)]], [[-1, -1 / Math.sqrt(3)], [0, -2 / Math.sqrt(3)], [1, -1 / Math.sqrt(3)]]],   // 꼭짓점이 위아래, 원이 내접원
  square: ["정사각기둥", [[-1, 0.95], [1, 0.95]], [[-1, -0.95], [1, -0.95]]], diamond: ["마름모기둥", [[-1, 0], [0, 1], [1, 0]], [[-1, 0], [0, -1], [1, 0]]],
  heart: ["하트", lobe, point], spade: ["스페이드", neg(point), spade], tri: ["삼각기둥", [[-1, -0.7], [0, 1], [1, -0.7]], [[-1, -0.7], [1, -0.7]]], fish: ["물고기", fish, neg(fish)],
};
// 꺾은선의 값. side −1 / +1: 같은 x 에 점이 둘이면 왼쪽 / 오른쪽 극한
function val(p, x, side) {
  const seg = []; for (let i = 1; i < p.length; i++) if (p[i][0] - p[i - 1][0] > 1e-9 && x >= p[i - 1][0] - 1e-6 && x <= p[i][0] + 1e-6) seg.push([p[i - 1], p[i]]);
  const [a, b] = side < 0 ? seg[0] : seg[seg.length - 1]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
}
// 앞에서 본 높이 그래프 P, 반대 방향(거울 또는 뒤)에서 본 높이 그래프 Q → 공간 곡선.
// 높이각 α 에서 점 (x, y, z) 의 화면 높이는 앞에서 y cosα − z sinα, 반대에서 y cosα + z sinα. 둘을 a sinα, b sinα 로 놓고 푼다
function chain(P, Q, R, TAN) {
  const xs = [...new Set([...P, ...Q].map((p) => Math.round(p[0] * 1e6) / 1e6))].sort((a, b) => a - b), o = [];
  const add = (x, a, b) => { const v = V3(x * R, (a + b) * TAN / 2 * R, (b - a) / 2 * R); if (!o.length || o[o.length - 1].distanceTo(v) > 1e-4) o.push(v); };
  for (const x of xs) { if (x > -1) add(x, val(P, x, -1), val(Q, x, -1)); if (x < 1) add(x, val(P, x, 1), val(Q, x, 1)); } return o;
}
// 앞의 [위, 아래] 그래프 F, 반대편의 [위, 아래] 그래프 B 로 벽과 빛나는 테두리를 만들어 group 에 넣는다.
// 앞에서 먼 쪽(위)은 반대편에서는 가까운 쪽(아래)이므로 F 위 ↔ B 아래, F 아래 ↔ B 위 가 짝이다
export function solid(group, F, B, { R, HT, TAN, wall, rim, r = 0.032 }) {
  const U = chain(F[0], B[1], R, TAN), L = chain(F[1], B[0], R, TAN).reverse(), pts = [...U, ...L].filter((p, i, A) => p.distanceTo(A[(i + 1) % A.length]) > 1e-4), n = pts.length, pos = [], idx = [];
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], k = i * 4; pos.push(p.x, p.y, p.z, q.x, q.y, q.z, q.x, q.y - HT, q.z, p.x, p.y - HT, p.z); idx.push(k, k + 2, k + 1, k, k + 3, k + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  group.add(new THREE.Mesh(g, wall));
  const cy = new THREE.InstancedMesh(new THREE.CylinderGeometry(r, r, 1, 8), rim, n), sp = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 10, 8), rim, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = V3(0, 1, 0);
  pts.forEach((p, i) => { const e = pts[(i + 1) % n], d = e.clone().sub(p), l = d.length(); cy.setMatrixAt(i, m.compose(p.clone().add(e).multiplyScalar(0.5), q.setFromUnitVectors(Y, d.normalize()), V3(1, l, 1))); sp.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)); });
  cy.frustumCulled = sp.frustumCulled = false; group.add(cy, sp); return pts;
}
// 보통의 기둥: 반대편 그래프가 앞 그래프를 뒤집은 것(b = −a)이면 y = 0 이 되어 테두리가 평평하다
export const plain = (F) => [neg(F[1]), neg(F[0])];
