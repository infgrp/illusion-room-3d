// 뵈셰의 의자: 가까이 놓인 의자 다리와 멀리 놓인 커다란 좌석이 한 자리에서는 하나의 의자로 이어진다. 좌석 위의 사람은 인형만 해 보인다.
// 눈 E 를 중심으로 m 배 닮음 변환한 점 E + m(P − E) 는 P 와 같은 시선 위에 있으므로 화면의 같은 자리에 보이고, 크기만 m 배다
import { THREE, V3, ui } from "./core.js";
const M = 4, D0 = 3.2, YB = 0.40, YS = 0.45, YT = 0.95;                 // 배율, 눈과 의자 사이 거리, 좌석 밑 · 좌석 위 · 등받이 꼭대기(겉보기 의자)
const EY = YB * M / (M - 1);                                            // 멀리 놓은 좌석의 밑면이 바닥(y = 0)에 닿는 눈높이
const E = V3(0, EY, D0), TG = V3(0, 1.0, 0), SIZE = E.distanceTo(TG), EL = Math.asin((EY - TG.y) / SIZE) * 180 / Math.PI;
const far = (p) => E.clone().add(p.clone().sub(E).multiplyScalar(M));
let tiny, walkT = 0, farG, tint = false;
// 겉보기 좌표의 상자 [x0,x1]×[y0,y1]×[z0,z1] 을 (멀리 옮길지 정해) 만든다
function box(g, a, b, mat, isFar) {
  const p0 = isFar ? far(V3(...a)) : V3(...a), p1 = isFar ? far(V3(...b)) : V3(...b), s = p1.clone().sub(p0);
  const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z)), mat); m.position.copy(p0).add(p1).multiplyScalar(0.5); g.add(m); return m;
}
function person(h, shirt, pants, skin = 0xf2c7a0) {
  const g = new THREE.Group(), mt = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }), cap = (r, l, m) => new THREE.Mesh(new THREE.CapsuleGeometry(r * h, l * h, 6, 12), m);
  const P = mt(pants), S = mt(shirt), K = mt(skin), legs = [];
  for (const s of [-1, 1]) { const hip = new THREE.Group(); hip.position.set(s * 0.055 * h, 0.5 * h, 0); const l = cap(0.045, 0.38, P); l.position.y = -0.23 * h; hip.add(l); g.add(hip); legs.push(hip); }
  const body = cap(0.11, 0.2, S); body.position.y = 0.68 * h; body.scale.z = 0.6; g.add(body);
  for (const s of [-1, 1]) { const a = cap(0.035, 0.27, S); a.position.set(s * 0.15 * h, 0.66 * h, 0); a.rotation.z = s * 0.12; g.add(a); }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.075 * h, 24, 16), K); head.position.y = 0.91 * h; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.078 * h, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mt(0x3a2a20)); hair.position.y = 0.92 * h; g.add(hair);
  g.userData.legs = legs; return g;
}
export default {
  id: "chair", name: "뵈셰의 의자", icon: "🪑", color: "#ffa07a", short: "의자 위에 인형만 한 사람이 서 있다", how: "옆으로 돌아가 의자의 정체를 봐요", tint: 0x804030, noStage: true, beams: 0,
  cam: { persp: true, size: SIZE, fov: 48, hfov: 60, target: TG.toArray(), elMin: -12 }, stay: 5, travel: 5,
  views: [{ n: "보는 자리", az: 0, el: EL }, { n: "옆에서", az: 72, el: 14, k: 4.6, c: [0, 1.0, -4.2], secret: true }, { n: "뒤에서 비스듬히", az: 150, el: 22, k: 4.4, c: [0, 1.0, -4.2], secret: true }],
  steps: [
    { t: "인형만 한 사람", v: 0, h: "보통 크기의 의자 위에 <b>손바닥만 한 사람</b>이 서서 걸어 다닙니다. 옆에 선 사람과 견주면 더 이상합니다." },
    { t: "옆에서 보면", v: 1, h: "의자는 둘로 나뉘어 있습니다. 가까이 있는 것은 <b>다리 네 개</b>뿐이고, 좌석과 등받이는 <b>멀리</b> 놓인 커다란 판입니다. 그 위의 사람은 옆 사람과 키가 같습니다." },
    { t: "눈을 중심으로 한 닮음", v: 0, h: `눈 $E$ 에서 점 $P$ 를 지나는 시선 위의 점<div class='eq'>$P'=E+m\\,(P-E)$</div>은 화면의 같은 자리에 보이고, 물체는 $m$ 배 커집니다. 좌석과 등받이를 $m=${M}$ 배로 옮겼으니, 그 위에 선 키 $h$ 인 사람은 $h/${M}$ 로 보입니다. 좌석 밑면의 높이 $y_b$ 가 바닥에 닿으려면 $y_E+m(y_b-y_E)=0$, 곧 눈높이가 $y_E=\\dfrac{m\\,y_b}{m-1}$ 이어야 합니다.` },
    { t: "거리를 지우는 무대", v: 0, h: "바닥과 벽은 무늬 없는 한 가지 색입니다. 바닥에 눈금이 있으면 거리가 드러나 착시가 깨지기 때문입니다. 프랑스의 장 뵈셰가 1963년에 만든 착시로, 영국의 심리학자 리처드 와이즈먼은 2016년에 천 한 장과 마분지 의자로 들고 다니는 판을 만들었습니다." },
  ],
  init(g) {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x2c5f8a, roughness: 0.95, envMapIntensity: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.position.z = -12; g.add(floor);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 20), floor.material); wall.position.set(0, 10, -16); g.add(wall);
    const wood = new THREE.MeshStandardMaterial({ color: 0xc8843e, roughness: 0.6 }), wood2 = new THREE.MeshStandardMaterial({ color: 0xb06f2e, roughness: 0.6 });
    const X = 0.22, Z = 0.21, L = 0.035;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const cx = sx * (X - L / 2), cz = sz * (Z - L / 2); box(g, [cx - L / 2, 0, cz - L / 2], [cx + L / 2, YB, cz + L / 2], wood2, false); }
    farG = new THREE.Group(); g.add(farG);
    box(farG, [-X, YB, -Z], [X, YS, Z], wood, true);                     // 좌석
    box(farG, [-X, YS, -Z], [X, YT, -Z + 0.035], wood2, true);           // 등받이
    for (const k of [-0.6, 0, 0.6]) box(farG, [k * X - 0.02, YS + 0.12, -Z + 0.035], [k * X + 0.02, YT - 0.06, -Z + 0.05], wood, true);
    // 멀리 놓인 좌석 위에 선 사람(진짜 키 1.7)과 의자 옆에 선 사람
    tiny = person(1.7, 0xff5f8f, 0x2b3a6a); tiny.position.copy(far(V3(0, YS, 0.05))); g.add(tiny);
    const big = person(1.7, 0x5cc8ff, 0x34405a); big.position.set(-0.72, 0, -0.02); big.rotation.y = 0.35; g.add(big);
    const redM = new THREE.MeshStandardMaterial({ color: 0xff5050, roughness: 0.6 }); farG.traverse((o) => { if (o.isMesh) o.userData.m = o.material; });
    ui.button("멀리 있는 부분 칠하기", (b) => { tint = !tint; b.classList.toggle("on", tint); farG.traverse((o) => { if (o.isMesh) o.material = tint ? redM : o.userData.m; }); });
    ui.note(`좌석과 등받이는 눈에서 ${M} 배 먼 곳에 ${M} 배 크게 놓았습니다. 눈높이 ${EY.toFixed(2)} m.`);
  },
  frame(dt) {
    walkT += dt; const x = Math.sin(walkT * 0.45) * 0.75, dir = Math.cos(walkT * 0.45);
    tiny.position.x = x; tiny.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    tiny.userData.legs.forEach((l, i) => { l.rotation.x = Math.sin(walkT * 5 + i * Math.PI) * 0.4; });
  },
};
