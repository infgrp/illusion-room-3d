// 에임스 창문: 한쪽으로 계속 도는 사다리꼴 창문이 앞에서 보면 반 바퀴쯤에서 되돌아 흔들리는 것처럼 보인다(에임스, 1951).
// 창문은 ‘비스듬히 놓인 네모 창문을 찍은 사진’ 그 자체다. 네모의 (s, t) 를 사영 변환으로 사다리꼴에 옮겨 창살을 그린다
import { THREE, V3, ui, smooth } from "./core.js";
const A = 1.55, H1 = 1.05, Y0 = 2.0, ASP = 0.72, BAR = 0.045;     // 반폭, 긴 변의 반높이, 가운데 높이, 네모 창문의 세로/가로, 창살 굵기(가로 기준)
let K = 2.1, speed = 45, ang = 0.6, rodOn = false, stepRod = false, cmp = false, cmpT = 0;
let ames, plain, rod, shaft;
// 네모 [0,1]² → 사다리꼴. 왼쪽(s=0)은 긴 변, 오른쪽(s=1)은 길이가 1/k 인 짧은 변
const map = (k) => (s, t) => { const w = 1 + (k - 1) * s; return [(-A + A * (k + 1) * s) / w, (2 * t - 1) * H1 / w]; };
function windowMesh(k) {
  const f = map(k), bars = [], panes = [], q = (arr, s0, s1, t0, t1, z) => { const P = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]].map(([s, t]) => [...f(s, t), z]); arr.push(...P[0], ...P[1], ...P[2], ...P[0], ...P[2], ...P[3]); };
  const bs = BAR, bt = BAR / ASP, cols = [0, 1 / 3, 2 / 3, 1], rows = [0, 0.25, 0.5, 0.75, 1];
  for (const z of [0.012, -0.012]) {
    q(bars, 0, 1, 0, bt, z); q(bars, 0, 1, 1 - bt, 1, z); q(bars, 0, bs, 0, 1, z); q(bars, 1 - bs, 1, 0, 1, z);
    for (const c of cols.slice(1, -1)) q(bars, c - bs / 2, c + bs / 2, 0, 1, z);
    for (const r of rows.slice(1, -1)) q(bars, 0, 1, r - bt / 2, r + bt / 2, z);
    // 에임스는 창살 아래·오른쪽에 그림자를 그려 넣었다: 앞뒤 같은 자리에 칠한다
    for (const c of cols.slice(0, -1)) q(panes, c + (c ? bs / 2 : bs), c + (c ? bs / 2 : bs) + 0.035, 0, 1, z * 0.6);
  }
  const g = (a) => { const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.Float32BufferAttribute(a, 3)); b.computeVertexNormals(); return b; };
  const glassP = []; q(glassP, 0, 1, 0, 1, 0);
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(g(glassP), new THREE.MeshStandardMaterial({ color: 0x2a4f9a, emissive: 0x1a3a80, emissiveIntensity: 0.5, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })));
  grp.add(new THREE.Mesh(g(panes), new THREE.MeshBasicMaterial({ color: 0x14204a, side: THREE.DoubleSide })));
  grp.add(new THREE.Mesh(g(bars), new THREE.MeshStandardMaterial({ color: 0xf4ead2, emissive: 0xf4ead2, emissiveIntensity: 0.55, roughness: 0.8, side: THREE.DoubleSide })));
  return grp;
}
function rebuild() {
  ames.remove(rod);
  for (const o of [ames, plain]) { o.traverse((m) => m.geometry?.dispose()); o.clear(); }
  ames.add(windowMesh(K)); plain.add(windowMesh(1));
  const [x, y] = map(K)(0.78, 0.62); rod.position.set(x, y, 0);                       // 막대: 짧은 변 가까이 창살에 수직으로 꽂는다
  ames.add(rod);
}
export default {
  id: "window", name: "에임스 창문", icon: "🪟", color: "#8fb8ff", short: "계속 도는 창문이 앞에서는 흔들린다", how: "한쪽 눈을 감고 오래 바라봐요", tint: 0x203a80,
  cam: { persp: true, size: 10.5, fov: 26, hfov: 36, target: [0, Y0, 0], elMin: -10 }, floorY: 0, beams: 0.25, stay: 12, travel: 4,
  views: [{ n: "정면", az: 0, el: 2 }, { n: "위에서", az: 0, el: 82, secret: true }, { n: "비스듬히", az: 55, el: 22, secret: true }],
  steps: [
    { t: "흔들리는 창문", v: 0, h: "창문은 쉬지 않고 <b>한 방향으로</b> 돕니다. 그런데 정면에서 한동안 바라보면 반 바퀴쯤 돌다가 되돌아가며 <b>앞뒤로 흔들리는</b> 것처럼 보입니다. 한쪽 눈을 감으면 더 잘 보입니다." },
    { t: "위에서 보면", v: 1, h: "위에서 보면 창문은 그저 한 방향으로 돌고 있을 뿐입니다. 흔들림은 우리 머릿속에서만 일어납니다." },
    { t: "처음부터 사다리꼴", v: 0, h: `이 창문은 네모가 아니라 왼쪽 변이 오른쪽 변의 $k$ 배인 <b>사다리꼴</b>이고, 창살도 원근법대로 그렸습니다. 네모 위의 점 $(s,t)$ 를<div class='eq'>$x=\\dfrac{a\\,(-1+(k+1)s)}{1+(k-1)s},\\qquad y=\\dfrac{(2t-1)h}{1+(k-1)s}$</div>로 옮겼습니다. 거리가 $d$ 인 길이 $h$ 는 화면에서 $h/d$ 로 보이므로, 이 판은 정면에서도 <b>비스듬히 놓인 네모 창문</b>처럼 보입니다.` },
    { t: "긴 변은 늘 가깝다?", v: 0, h: "네모 창문에 익숙한 뇌는 긴 변을 늘 <b>가까운 변</b>으로 읽습니다. 그래서 판이 돌아 긴 변이 멀어질 때에도 가깝다고 믿고, 회전 방향을 거꾸로 읽어 창문이 되돌아가는 것처럼 느낍니다. 옆의 <b>보통 창문과 견주기</b>를 켜 보세요. 네모 창문은 바르게 돕니다." },
    { t: "창살을 뚫는 막대", v: 0, act: "rod", h: "창문에 수직으로 막대를 꽂았습니다. 막대는 바르게 도는 것으로 보이는데 창문은 흔들린다고 느끼므로, 그 순간 막대가 <b>창살을 뚫고 지나가거나 휘는</b> 것처럼 보입니다. 미국의 안과 의사이자 화가 아델버트 에임스 2세가 1951년에 발표한 착시입니다." },
  ],
  init(g) {
    ames = new THREE.Group(); plain = new THREE.Group(); ames.position.y = plain.position.y = Y0; g.add(ames, plain);
    rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 16), new THREE.MeshStandardMaterial({ color: 0xffc94a, emissive: 0xff9a20, emissiveIntensity: 0.35, roughness: 0.4 })); rod.rotation.x = Math.PI / 2;
    shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 12), new THREE.MeshStandardMaterial({ color: 0x8890a8, roughness: 0.5 })); g.add(shaft);
    rebuild();
    ui.slider("도는 빠르기", 10, 120, 1, speed, (x) => `${x}°/초`, (x) => { speed = x; });
    ui.slider("긴 변 : 짧은 변", 1, 3, 0.05, K, (x) => `${x.toFixed(2)} : 1`, (x) => { K = x; rebuild(); });
    ui.button("막대 꽂기", (b) => { rodOn = !rodOn; b.classList.toggle("on", rodOn); });
    ui.button("보통 창문과 견주기", (b) => { cmp = !cmp; b.classList.toggle("on", cmp); });
    ui.note("비율을 1 : 1 로 하면 보통의 네모 창문이 되어 흔들림이 사라집니다.");
  },
  step(s) { stepRod = s?.act === "rod"; },
  frame(dt) {
    ang += speed * Math.PI / 180 * dt; cmpT += ((cmp ? 1 : 0) - cmpT) * (1 - Math.exp(-dt * 3)); const c = smooth(0, 1, cmpT);
    ames.rotation.y = plain.rotation.y = ang; ames.position.x = -2.1 * c; plain.position.x = 2.1 * c; plain.visible = c > 0.01; plain.scale.setScalar(Math.max(0.01, c));
    rod.visible = rodOn || stepRod;
    // 받침대: 창문을 돌리는 축. 축은 창문의 x = 0 을 지난다. 그 아래 끝까지
    const bot = Y0 - H1 * (K + 1) / (2 * K); shaft.scale.y = bot; shaft.position.set(ames.position.x, bot / 2, 0);
  },
};
