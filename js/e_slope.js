// 반중력 비탈: 스기하라 고키치의 ‘자석 비탈’(2010 올해의 착시 1위). 공이 사방에서 가운데 꼭대기로 굴러 올라가는 것처럼 보인다.
// 겉보기 비탈의 모든 점을 시선 방향 v 로 밀어(가운데에 가까울수록 많이) 만든다. 시선 방향으로 민 점은 화면의 같은 자리에 보이므로 그림은 그대로인데,
// 진짜 비탈은 가운데로 내려간다.
import { THREE, V3, ui, D2R, canvasTex, clearGroup } from "./core.js";
import { addObject, boxGeo, addGeo, stlButton } from "./stl.js";
const EL = 40, s = Math.sin(EL * D2R), c = Math.cos(EL * D2R), v = V3(0, s, c);   // v: 물체에서 눈 쪽으로 향하는 시선 방향
const L = 2.2, W = 0.42, TH = 0.08, H0 = 0.6, H1 = 1.4, RIN = W / 2, RB = 0.11, G = 6;
let T = 1.75;   // 가운데 끝을 시선 방향으로 미는 거리. T sinα > H1 − H0 이면 진짜로는 내리막. T ≤ (H1 − TH)/sinα 라야 받침이 바닥 위에 남는다
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]], COL = [0xff6f9f, 0xffc94a, 0x5cc8ff, 0x7be08a];
const MMS = 40;                                                        // 화면 단위 1 = 40 mm
let root, balls = [], wait = 0, info;
const warp = (p, u) => p.clone().addScaledVector(v, -T * u);
// 단위 상자 (a, b, c) ∈ [−½, ½]³ 을 함수 f 로 옮긴 육면체. f 가 일차식이면 면이 평평하다
function hexa(f, mat) {
  const g = new THREE.BoxGeometry(1, 1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const q = f(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, q.x, q.y, q.z); }
  // 방향을 뒤집는 옮김이면(부피의 부호가 음수) 삼각형을 거꾸로 감아 면이 바깥을 보게 한다
  const o = f(-0.5, -0.5, -0.5), ax = f(0.5, -0.5, -0.5).sub(o), ay = f(-0.5, 0.5, -0.5).sub(o), az = f(-0.5, -0.5, 0.5).sub(o);
  if (ax.dot(new THREE.Vector3().crossVectors(ay, az)) < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
const ys = (u) => H0 + (H1 - H0) * u, dist = (u) => L - u * (L - RIN);
// 겉보기 좌표: 비탈 방향 d, 옆 방향 e, 비탈을 따라 간 비율 u(바깥 0 → 가운데 1), 옆 거리 b, 높이 y
const at = (d, u, b, y) => V3(d[0] * dist(u) - d[1] * b, y, d[1] * dist(u) + d[0] * b);
function build() {
  clearGroup(root); balls = [];
  const paper = new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.7 }), postM = new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.7 });
  // 가운데 받침: 모든 점이 u = 1
  root.add(hexa((a, y, b) => warp(V3(a * W, H1 + (y - 0.5) * TH, b * W), 1), paper));
  root.add(hexa((a, y, b) => { const h = (y + 0.5) * (H1 - TH + 0.03); return warp(V3(a * 0.14, h, b * 0.14), Math.min(1, h / (H1 - TH))); }, postM));   // 꼭대기를 받침 속으로 0.03 꽂는다(출력할 때 붙도록)
  DIRS.forEach((d, k) => {
    const rail = new THREE.MeshStandardMaterial({ color: COL[k], roughness: 0.5 });
    root.add(hexa((a, y, b) => { const u = (a + 0.5) * 1.04; return warp(at(d, u, b * W, ys(u) + (y - 0.5) * TH), u); }, paper));   // 가운데 끝을 받침 속으로 조금 늘린다
    for (const sd of [-1, 1]) root.add(hexa((a, y, b) => { const u = a + 0.5; return warp(at(d, u, sd * (W / 2 + 0.02) + b * 0.06, ys(u) - TH + (y + 0.5) * (TH + 0.1)), u); }, rail));
    for (const u0 of [0.04, 0.5]) {                                     // 기둥: 높이에 비례해 밀어 바닥은 그대로, 꼭대기는 비탈에 닿는다
      const top = ys(u0) - TH; root.add(hexa((a, y, b) => { const h = (y + 0.5) * (top + 0.03); return warp(at(d, u0 + a * 0.07, b * 0.12, h), u0 * Math.min(1, h / top)); }, postM));
    }
    // 공: 진짜 비탈 위를 굴러 내려간다
    const R0 = warp(at(d, 0, 0, ys(0)), 0), R1 = warp(at(d, 1, 0, ys(1)), 1), D = R1.clone().sub(R0), e = V3(-d[1], 0, d[0]);
    let n = new THREE.Vector3().crossVectors(D, e).normalize(); if (n.y < 0) n.negate();
    const tex = canvasTex(128, 64, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 128, 64); g.fillStyle = ["#e0306f", "#e09a10", "#1e86d0", "#28a04a"][k]; g.fillRect(0, 0, 128, 22); g.fillRect(0, 42, 128, 22); });
    const m = new THREE.Mesh(new THREE.SphereGeometry(RB, 32, 20), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.25, metalness: 0.1 })); m.castShadow = true; root.add(m);
    const len = D.length(), sin = -D.y / len, uEnd = 1 - (RB + 0.03) / (L - RIN);
    balls.push({ m, R0, D, n, axis: new THREE.Vector3().crossVectors(n, D).normalize(), len, acc: (5 / 7) * G * sin, u0: 0.06, uEnd, x: 0.06 * len, sp: 0 });
  });
  info?.(`가운데 끝의 진짜 높이 ${(H1 - T * s).toFixed(2)} < 바깥 끝 ${H0.toFixed(2)}`);
}
// 출력용: 공을 뺀 모든 판과 기둥에, 바닥에 얇은 받침판을 겹쳐 붙인다
export function printable() {
  const list = addObject([], root, (o) => o.geometry.type !== "SphereGeometry"), lo = [1e9, 1e9], hi = [-1e9, -1e9];
  for (let i = 0; i < list.length; i += 3) { lo[0] = Math.min(lo[0], list[i]); hi[0] = Math.max(hi[0], list[i]); lo[1] = Math.min(lo[1], list[i + 2]); hi[1] = Math.max(hi[1], list[i + 2]); }
  addGeo(list, boxGeo([lo[0] - 0.1, -0.06, lo[1] - 0.1], [hi[0] + 0.1, 0.012, hi[1] + 0.1]));
  return { file: `anti-gravity-slope-T${T.toFixed(2)}`, list, mm: MMS };
}
function reset() { for (const b of balls) { b.x = b.u0 * b.len; b.sp = 0; } wait = 0; }
export default {
  id: "slope", name: "반중력 비탈", icon: "⛰️", color: "#9be07b", short: "공이 사방에서 꼭대기로 굴러 올라간다", how: "공을 굴리고 옆으로 돌아가 봐요", tint: 0x307040,
  cam: { size: 2.9, w: 6.6, target: [0, 0.75, -0.4] }, floorY: 0, beams: 0.4, stay: 5, travel: 4.5,
  views: [{ n: "딱 맞는 자리", az: 0, el: EL }, { n: "옆에서", az: 90, el: 6, secret: true }, { n: "비스듬히", az: 135, el: 24, secret: true }],
  steps: [
    { t: "꼭대기로 굴러 오르는 공", v: 0, h: "네 비탈은 모두 가운데로 갈수록 높아 보입니다. 그런데 공을 놓으면 사방에서 <b>가운데 꼭대기를 향해 굴러 올라갑니다</b>. 자석에 끌려가는 것 같습니다." },
    { t: "옆에서 보면", v: 1, h: "옆에서 보면 비탈은 모두 <b>가운데로 갈수록 낮습니다</b>. 공은 중력을 따라 그저 내리막을 굴러갈 뿐입니다. 가운데 받침은 사실 바닥 가까이 낮게 있습니다." },
    { t: "시선 방향으로 밀기", v: 0, h: `$\\alpha=${EL}°$ 위에서 볼 때 눈을 향하는 방향은 $\\mathbf v=(0,\\sin\\alpha,\\cos\\alpha)$ 이고, 점 $P$ 와 $P-t\\mathbf v$ 는 화면의 같은 자리에 보입니다. 겉보기 비탈에서 가운데 쪽으로 간 비율이 $u$ 인 점을 $t=Tu$ 만큼 밀면 진짜 높이는<div class='eq'>$y_0+(H_1-H_0)u-Tu\\sin\\alpha$</div>입니다. $T\\sin\\alpha>H_1-H_0$ 이면 높이가 $u$ 를 따라 줄어드는 <b>내리막</b>입니다.` },
    { t: "기둥은 곧게 서 있을까", v: 2, h: "기둥도 같은 방법으로 밀었기에 사실은 <b>비스듬히 누워</b> 있습니다. 그러나 정해진 자리에서는 곧게 선 기둥으로 보입니다. 뇌는 기둥이 수직이라고 믿고 그 위의 비탈 기울기를 거꾸로 읽어 냅니다. 스기하라 고키치의 ‘자석 비탈’은 이 원리로 2010년 올해의 착시 대회에서 1등을 했습니다." },
  ],
  init(g) {
    root = new THREE.Group(); g.add(root); build();
    ui.button("⚪ 공 다시 놓기", reset, true);
    ui.slider("밀어 넣는 거리 T", 0, 2.0, 0.05, T, (x) => `${x.toFixed(2)} (경계 ${((H1 - H0) / s).toFixed(2)})`, (x) => { T = x; build(); });
    info = ui.stat("높이 비교"); build();
    stlButton(printable, "공은 빼고 받침판을 붙였습니다. 출력한 뒤 지름 약 9 mm 의 쇠구슬이나 구슬을 굴리세요. 정해진 자리는 위에서 40° 내려다보는 방향입니다. 비탈 끝이 허공에 떠 있으니 서포트를 켜세요.");
    ui.note("T 가 경계보다 작으면 진짜로도 오르막이라 공이 바깥으로 굴러 내려갑니다. 어느 쪽이든 정해진 자리에서 보이는 모양은 똑같습니다.");
  },
  enter() { reset(); },
  frame(dt) {
    let done = true;
    for (const b of balls) {
      b.sp += b.acc * dt; b.x += b.sp * dt; const lo = 0.02 * b.len, hi = b.uEnd * b.len;
      if (b.x > hi) { b.x = hi; b.sp = 0; } else if (b.x < lo) { b.x = lo; b.sp = 0; } else done = false;
      b.m.position.copy(b.R0).addScaledVector(b.D, b.x / b.len).addScaledVector(b.n, RB);
      b.m.quaternion.setFromAxisAngle(b.axis, b.x / RB);
    }
    if (done && (wait += dt) > 1.6) reset();
  },
};
