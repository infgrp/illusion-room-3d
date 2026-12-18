// 복도 속의 두 공: 화면에서 크기가 똑같은 두 공 가운데 복도 깊숙한 공이 훨씬 커 보인다(머리·보야치·커스턴, 2006)
// 보이는 각 θ 가 같아도, 뇌는 멀다고 판단한 공에 더 큰 크기 S = θ·D 를 준다(크기-거리 불변)
import { THREE, V3, ui, canvasTex } from "./core.js";
const C = V3(0, 1.4, 2.2), Z0 = 3, Z1 = -30, HW = 2, HT = 3.2, RN = 0.42, PN = [-0.85, -1.2], PF = [0.85, -19];
let corridor, near, far, rings, same = true, rF = RN, rT = RN, ringOn = false, stepRing = false, stat;
const tex = (rx, ry, draw) => { const t = canvasTex(256, 256, draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; };
const brick = (g, w, h) => { g.fillStyle = "#8a4a32"; g.fillRect(0, 0, w, h); g.fillStyle = "#c9b8a0"; for (let r = 0; r < 8; r++) { g.fillRect(0, r * 32, w, 4); for (let c = 0; c < 4; c++) g.fillRect(((r % 2) * 32 + c * 64) % w, r * 32, 4, 32); } };
const tiles = (g, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? "#3a3550" : "#d8d2c0"; g.fillRect(i * 64, j * 64, 64, 64); } };
// 화면에서 반지름이 같은 각 α 로 보이게, 바닥에 놓인 먼 공의 반지름을 고정점 반복으로 구한다
function matchR() {
  const a = Math.asin(RN / V3(PN[0], RN, PN[1]).distanceTo(C)); let r = RN;
  for (let i = 0; i < 40; i++) r = Math.sin(a) * V3(PF[0], r, PF[1]).distanceTo(C);
  return r;
}
function ball(r) { const t = canvasTex(256, 128, (g, w, h) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? "#1d1d2b" : "#f4f1ea"; g.fillRect(i * 32, j * 32, 32, 32); } }); return new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })); }
function ring(P, r) {                                     // 눈에서 1 만큼 떨어진 곳, 공을 향한 시선 위에 놓은 고리: 화면에서 공의 테두리와 겹친다
  const d = P.clone().sub(C), L = d.length(), a = Math.asin(r / L), m = new THREE.Mesh(new THREE.TorusGeometry(Math.tan(a), 0.004, 8, 96), new THREE.MeshBasicMaterial({ color: 0x7cf0ff, depthTest: false, transparent: true }));
  m.position.copy(C).addScaledVector(d.normalize(), 1); m.lookAt(C); m.renderOrder = 10; return m;
}
export default {
  id: "corridor", name: "복도 속의 두 공", icon: "🎱", color: "#f0b070", short: "화면에서 똑같은 두 공, 먼 공이 훨씬 커 보인다", how: "어느 공이 더 커 보이나요?", tint: 0x6a4020, noStage: true,
  cam: { persp: true, size: 12.2, fov: 40, hfov: 62, target: [0, 1.4, -10], elMin: -10 }, floorY: 0, beams: 0, stay: 5, travel: 5,
  views: [{ n: "복도 입구", az: 0, el: 0 }, { n: "위에서", az: 0, el: 78, k: 2.4, secret: true }, { n: "비스듬히 위", az: 35, el: 40, k: 2.2, secret: true }],
  steps: [
    { t: "어느 공이 클까?", v: 0, act: "match", h: "복도 앞쪽과 안쪽에 같은 무늬의 공이 하나씩 있습니다. 어느 공이 더 커 보이나요? 대부분 <b>안쪽 공</b>이 훨씬 크다고 답합니다." },
    { t: "화면에서 재 보면", v: 0, act: "ring", h: "두 공에 <b>똑같은 크기</b>의 하늘색 고리를 씌웠습니다. 화면 위에서 두 공은 크기가 같습니다. 눈에 맺히는 크기도 같습니다." },
    { t: "사실은 몇 배일까", v: 1, act: "match", h: "위에서 보면 안쪽 공은 앞쪽 공보다 훨씬 멀고, 그만큼 <b>진짜로 큽니다</b>. 화면에서 같은 크기가 되도록 크기를 거리에 맞춰 키웠기 때문입니다." },
    { t: "크기 = 각 × 거리", v: 0, act: "match", h: `공이 눈에서 $D$ 만큼 떨어져 반지름 $r$ 이면 보이는 반각은 $\\alpha=\\arcsin(r/D)$ 입니다. 두 공의 $\\alpha$ 가 같으니 눈에 맺힌 그림은 같습니다. 그런데 뇌는 복도의 선과 벽돌에서 거리를 읽고 <div class='eq'>$r=D\\sin\\alpha$</div>로 크기를 거꾸로 계산합니다. 안쪽 공을 더 멀다고 보니 더 크다고 느끼는 것입니다.` },
    { t: "같은 진짜 크기라면", v: 0, act: "real", h: "이번에는 두 공을 <b>진짜로 같은 크기</b>로 바꿨습니다. 안쪽 공은 작아 보이지만, 우리는 ‘멀리 있는 같은 공’으로 자연스럽게 받아들입니다. 이것이 평소의 크기 항등성입니다. 머리·보야치·커스턴(2006)은 화면 크기가 같은 두 공을 볼 때, 안쪽 공이 일차 시각 피질에서도 약 20 % 더 넓은 영역을 차지함을 fMRI 로 보였습니다." },
  ],
  init(g) {
    corridor = new THREE.Group(); g.add(corridor); const L = Z0 - Z1, zc = (Z0 + Z1) / 2;
    const plane = (w, h, t, pos, rot) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })); m.position.set(...pos); m.rotation.set(...rot); corridor.add(m); };
    plane(2 * HW, L, tex(2, 16, tiles), [0, 0, zc], [-Math.PI / 2, 0, 0]);
    plane(2 * HW, L, tex(2, 16, (gg, w, h) => { gg.fillStyle = "#4a4458"; gg.fillRect(0, 0, w, h); gg.fillStyle = "#fff6c8"; gg.fillRect(w / 2 - 10, 20, 20, 90); }), [0, HT, zc], [Math.PI / 2, 0, 0]);
    plane(L, HT, tex(16, 2, brick), [-HW, HT / 2, zc], [0, Math.PI / 2, 0]);
    plane(L, HT, tex(16, 2, brick), [HW, HT / 2, zc], [0, -Math.PI / 2, 0]);
    plane(2 * HW, HT, tex(2, 2, brick), [0, HT / 2, Z1], [0, 0, 0]);
    const lamp = new THREE.PointLight(0xfff0d0, 30, 0, 1.6); lamp.position.set(0, HT - 0.3, -8); corridor.add(lamp);
    near = ball(); far = ball(); g.add(near, far); near.position.set(PN[0], RN, PN[1]); near.scale.setScalar(RN);
    rT = rF = matchR(); rings = new THREE.Group(); g.add(rings);
    ui.button("화면에서 재기", (b) => { ringOn = !ringOn; b.classList.toggle("on", ringOn); });
    ui.button("복도 지우기", (b) => { corridor.visible = !corridor.visible; b.classList.toggle("on", !corridor.visible); });
    ui.button("진짜 크기 같게", (b) => { same = !same; b.classList.toggle("on", !same); rT = same ? matchR() : RN; });
    stat = ui.stat("안쪽 공 ÷ 앞쪽 공 (진짜 크기)");
    ui.note("복도를 지우면 두 공은 비슷해 보입니다. 거리를 알려 주는 단서가 사라졌기 때문입니다.");
  },
  step(s) { if (!s) return; stepRing = s.act === "ring"; same = s.act !== "real"; rT = same ? matchR() : RN; corridor.visible = true; },
  frame(dt) {
    rF += (rT - rF) * (1 - Math.exp(-dt * 3)); far.position.set(PF[0], rF, PF[1]); far.scale.setScalar(rF);
    stat(`${(rF / RN).toFixed(2)} 배`);
    const on = ringOn || stepRing; rings.visible = on;
    if (on) { rings.children.forEach((c) => c.geometry.dispose()); rings.clear(); rings.add(ring(near.position, RN), ring(far.position, rF)); }
  },
};
