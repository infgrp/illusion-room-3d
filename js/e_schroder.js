// 3D 슈뢰더 계단: 스기하라 고키치, 2020 올해의 착시 1위. 계단은 바닥과 나란한 ‘평평한 그림’ 한 장이고, 진짜 입체는 옆벽과 기둥뿐이다.
// 수평인 판을 수직축으로 반 바퀴 돌리면 화면의 그림은 정확히 반 바퀴(점대칭) 돈다. 계단 꺾은선은 반 바퀴 돌려도 계단 꺾은선이고,
// 옆벽은 늘 아래로 늘어지므로 두 번 모두 ‘위에서 본 계단’으로 읽힌다. 그런데 꼭대기의 고깔은 맨 아래로 간다.
// (스기하라의 실제 치수 도면은 읽지 못했다. 위의 원리만 가지고 새로 짠 구성이다)
import { THREE, V3, ui, D2R, smooth, glossy } from "./core.js";
import { Reflector } from "three/addons/objects/Reflector.js";
const EL = 40, s = Math.sin(EL * D2R), Y0 = 1.25, NS = 6, A = 0.42, R = 0.3, W = [-0.5, 0.42], D = 0.3, ZM = 2.25;
// 화면 그림 좌표 (u, v) → 높이 Y0 인 수평판 위의 점. 높이각 α 에서 보면 v 는 −z sinα 로 보인다
const plan = (u, v, y = Y0) => V3(u, y, -v / s);
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
// 가까운 쪽 계단 꺾은선 Z0: 챔 R 올라가고 디딤 A 나아가기를 NS 번. 띠의 한가운데가 원점이 되게 놓는다
const Z0 = (() => { const p = [[-(NS * A) / 2 - W[0] / 2, -(NS * R) / 2 - W[1] / 2]]; for (let i = 0; i < NS; i++) { const [x, y] = p[p.length - 1]; p.push([x, y + R], [x + A, y + R]); } return p; })();
const Z1 = Z0.map((p) => add(p, W));                                    // 먼 쪽 꺾은선
let spin, mirror, turn = null, ang = 0, mirOn = false, stepMir = false;
function sheet() {
  const pos = [], col = [], tread = new THREE.Color(0xf3e6c4), riser = new THREE.Color(0xb98a5a);
  const quad = (P, c, y) => { const Q = P.map(([u, v]) => plan(u, v, y)); for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(Q[i].x, Q[i].y, Q[i].z); col.push(c.r, c.g, c.b); } };
  for (let i = 0; i < Z0.length - 1; i++) quad([Z0[i], Z0[i + 1], Z1[i + 1], Z1[i]], Z0[i][1] === Z0[i + 1][1] ? tread : riser, Y0);
  // 그림의 선: 화면에서 굵기가 같은 띠로 그려 판 위로 옮긴다
  const ink = new THREE.Color(0x3a2414), seg = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), e = 0.012, nx = -dy / L * e, ny = dx / L * e, ex = dx / L * e, ey = dy / L * e;
    quad([[p[0] - ex + nx, p[1] - ey + ny], [q[0] + ex + nx, q[1] + ey + ny], [q[0] + ex - nx, q[1] + ey - ny], [p[0] - ex - nx, p[1] - ey - ny]], ink, Y0 + 0.003); };
  for (let i = 0; i < Z0.length - 1; i++) { seg(Z0[i], Z0[i + 1]); seg(Z1[i], Z1[i + 1]); }
  for (let i = 0; i < Z0.length; i++) seg(Z0[i], Z1[i]);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.0 }));
}
// 옆벽: 그림의 테두리 꺾은선 아래로 깊이 D 만큼 곧게 늘어진 진짜 벽
function wall(Z, mat) {
  const pos = []; for (let i = 0; i < Z.length - 1; i++) { const a = plan(...Z[i]), b = plan(...Z[i + 1]), a2 = a.clone().setY(Y0 - D), b2 = b.clone().setY(Y0 - D); for (const p of [a, b, b2, a, b2, a2]) pos.push(p.x, p.y, p.z); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, mat);
}
export default {
  id: "schroder", name: "3D 슈뢰더 계단", icon: "🪜", color: "#ff8a5c", short: "반 바퀴 돌리면 꼭대기가 맨 아래로", how: "돌려 보고, 거울을 세워 봐요", tint: 0x803020,
  cam: { size: 2.0, w: 4.4, target: [0, 0.75, 0] }, floorY: 0, beams: 0.3, stay: 4.5, travel: 4.5,
  views: [{ n: "앞에서", az: 0, el: EL }, { n: "뒤에서", az: 180, el: EL }, { n: "옆에서", az: 90, el: 12, secret: true }, { n: "거울과 함께", az: 0, el: EL, c: [0, 2.13, -1.2], zoom: 0.62, secret: true, skip: true }],
  steps: [
    { t: "꼭대기의 고깔", v: 0, h: "위에서 내려다본 계단입니다. 빨간 고깔은 <b>맨 꼭대기 계단</b>에 놓여 있습니다." },
    { t: "반 바퀴 돌리면", v: 1, h: "반대편에서 보아도(또는 <b>180° 돌리기</b>) 여전히 위에서 내려다본 계단입니다. 그런데 고깔은 <b>맨 아래 계단</b>에 있습니다. 진짜 계단이라면 돌려도 고깔은 꼭대기에 있어야 합니다." },
    { t: "계단은 평평한 그림", v: 2, h: "옆에서 보면 계단은 바닥과 나란한 <b>평평한 판 한 장</b>에 그린 그림입니다. 진짜 입체는 그림의 테두리 아래로 늘어진 <b>옆벽</b>과 판을 받치는 기둥뿐입니다." },
    { t: "반 바퀴 = 점대칭", v: 0, h: `높이각 $\\alpha$ 에서 볼 때 높이 $y_0$ 인 수평판의 점 $(x,\\,y_0,\\,z)$ 는 앞에서 $(x,\\ y_0\\cos\\alpha-z\\sin\\alpha)$, 뒤에서 $(-x,\\ y_0\\cos\\alpha+z\\sin\\alpha)$ 에 보입니다. 곧 그림은 화면에서<div class='eq'>$(u,v)\\ \\mapsto\\ (-u,\\ 2y_0\\cos\\alpha-v)$</div>로 정확히 반 바퀴 돕니다. 계단 꺾은선은 반 바퀴 돌려도 계단 꺾은선이고 옆벽은 늘 아래로 늘어지므로, 뇌는 두 번 모두 위에서 본 계단으로 읽습니다. 다만 꼭대기와 바닥이 서로 바뀝니다.` },
    { t: "거울로 한꺼번에", v: 3, act: "mirror", h: "뒤에 거울을 세우면 두 해석을 <b>한꺼번에</b> 볼 수 있습니다. 앞의 계단에서는 고깔이 꼭대기에, 거울 속 계단에서는 맨 아래에 있습니다. 1858년 하인리히 슈뢰더의 그림은 ‘위에서 본 계단’과 ‘아래에서 본 계단’ 두 가지로 읽히는데, 스기하라는 진짜 벽과 기둥을 달아 두 해석이 모두 ‘위에서 본 계단’이 되게 하였고 이 작품으로 2020년 올해의 착시 대회에서 1등을 했습니다." },
  ],
  init(g) {
    spin = new THREE.Group(); g.add(spin); spin.add(sheet());
    const wm = new THREE.MeshStandardMaterial({ color: 0x8a5634, roughness: 0.7, side: THREE.DoubleSide }); spin.add(wall(Z0, wm), wall(Z1, wm));
    const cm = new THREE.MeshStandardMaterial({ color: 0x6b6f86, roughness: 0.5 });
    for (const k of [1, 5, 9]) { const [u, v] = add(Z0[k], [W[0] / 2, W[1] / 2]), p = plan(u, v), c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, Y0, 12), cm); c.position.set(p.x, Y0 / 2, p.z); spin.add(c); }
    // 고깔: 맨 위 디딤판(마지막 선분)의 한가운데
    const n = Z0.length, top = add([(Z0[n - 2][0] + Z0[n - 1][0]) / 2, Z0[n - 1][1]], [W[0] / 2, W[1] / 2]), cp = plan(...top);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 32), glossy(0xff3b3b, { iridescence: 0 })); cone.position.set(cp.x, Y0 + 0.12, cp.z); spin.add(cone);
    mirror = new THREE.Group(); g.add(mirror);
    const mr = new Reflector(new THREE.PlaneGeometry(7, 5.6), { textureWidth: 2048, textureHeight: 1640, multisample: 4, color: 0xb9c4dc }); mr.position.set(0, 2.8, -ZM); mirror.add(mr);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 5.8), new THREE.MeshStandardMaterial({ color: 0x2a2440, roughness: 0.8 })); back.rotation.y = Math.PI; back.position.set(0, 2.8, -ZM - 0.05); mirror.add(back);
    ui.button("🔄 180° 돌리기", () => { if (!turn) turn = { f: ang, t: 0 }; }, true);
    ui.button("🪞 거울 세우기", (b) => { mirOn = !mirOn; b.classList.toggle("on", mirOn); });
    ui.note("거울을 세운 뒤에는 🔍 거울과 함께 버튼으로 물러나 보세요.");
  },
  step(s) { stepMir = s?.act === "mirror"; },
  frame(dt) {
    if (turn) { turn.t += dt / 2.6; ang = turn.f + Math.PI * smooth(0, 1, turn.t); if (turn.t >= 1) { ang = (turn.f + Math.PI) % (Math.PI * 2); turn = null; } }
    spin.rotation.y = ang; mirror.visible = mirOn || stepMir;
  },
};
