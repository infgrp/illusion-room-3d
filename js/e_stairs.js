// 끝없는 계단: 한 바퀴 돌면 (3,3,3) 만큼 올라가는 열린 계단. (1,1,1) 방향에서는 처음과 끝이 겹친다
import { THREE, V3, ui, glossy } from "./core.js";
import { paintFaces, faceMat } from "./e_penrose.js";
import { addGeo, boxGeo, stlButton } from "./stl.js";
const EL = Math.atan(Math.SQRT1_2) * 180 / Math.PI, K = 3, M = 12, SC = 0.82, TH = 0.5, cells = [];
{ let x = 0, z = 0; for (const [dx, dz, n] of [[1, 0, 5], [0, 1, 4], [-1, 0, 2], [0, -1, 1]]) for (let i = 0; i < n; i++) { cells.push([x, z]); x += dx; z += dz; } }
const pos = (i) => (i >= M ? V3(K, K, K) : V3(cells[i][0], i * K / M, cells[i][1]));          // 윗면 가운데. 12번째 = 겹쳐 보이는 0번째
let balls = [], speed = 1.6, dir = 1, steps = [], gap, gapOn = false, stepGap = false;
// 출력용: 칸 기둥마다 옆으로 0.01 씩 늘려 이웃과 겹치게 한다
export function printable() {
  const list = [], E = 0.01; cells.forEach(([x, z], i) => addGeo(list, boxGeo([x - 0.5 - E, -TH, z - 0.5 - E], [x + 0.5 + E, i * K / M, z + 0.5 + E])));
  return { file: "endless-stairs", list, mm: 12 };
}
export default {
  id: "stairs", name: "끝없는 계단", icon: "♾️", color: "#ffd166", short: "올라가도 올라가도 제자리", how: "공은 쉬지 않고 계단을 오릅니다", tint: 0x604010,
  cam: { size: 3.3, w: 7, target: [0, -0.2, 0], elMin: -5 }, floorY: -3.2, beams: 0.12, stay: 6, travel: 4.5,
  views: [{ n: "끝없는 자리", az: 45, el: EL }, { n: "진짜 모습", az: -8, el: 18, secret: true, zoom: 0.85 }, { n: "위에서", az: 45, el: 84, secret: true }],
  steps: [
    { t: "영원히 오르는 공", v: 0, h: "공은 한 칸씩 계속 <b>올라가기만</b> 하는데 한 바퀴 뒤에는 처음 자리입니다. 화가 에셔의 판화 〈올라가기와 내려가기〉로 유명한 펜로즈 계단입니다." },
    { t: "사실은 열린 계단", v: 1, act: "gap", h: "옆에서 보면 마지막 칸과 첫 칸 사이가 <b>뚝 끊겨</b> 있고 높이도 다릅니다. 공은 마지막 칸에서 첫 칸으로 순간 이동합니다." },
    { t: "오른 만큼 물러난다", v: 0, h: "계단 12칸은 칸마다 $\\frac14$ 씩, 모두 $3$ 만큼 올라갑니다. 그동안 옆으로도 $(3,3)$ 만큼 어긋나게 놓아 처음과 끝의 차이가<div class='eq'>$(3,3,3)\\parallel(1,1,1)$</div>이 되게 했습니다. 이 방향에서는 차이가 0 으로 보입니다." },
    { t: "마주 보는 변의 길이", v: 2, h: "위에서 보면 마주 보는 변의 칸 수가 $5$ 와 $2$, $4$ 와 $1$ 로 <b>3칸씩 다릅니다</b>. 이 어긋남이 높이를 몰래 지워 줍니다." },
  ],
  init(g) {
    const r = new THREE.Group(); r.scale.setScalar(SC); r.position.set(-2.5 * SC, -1 * SC, -2 * SC); g.add(r); const m = faceMat(), cols = [0x8f6bff, 0xffe0a3, 0x3f74e0].map((c) => new THREE.Color(c));
    cells.forEach(([x, z], i) => { const b = new THREE.Mesh(paintFaces(new THREE.BoxGeometry(1, TH + i * K / M, 1), cols), m); b.position.set(x, (i * K / M - TH) / 2, z); r.add(b); steps.push(b); });
    const bm = [0xff4f9a, 0x35d0a0, 0xff8a2a].map((c) => glossy(c, { iridescence: 0 })); for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.24, 32, 24), bm[i]); r.add(b); balls.push({ b, s: i * 4 }); }
    gap = new THREE.Line(new THREE.BufferGeometry().setFromPoints([pos(0), pos(M)]), new THREE.LineDashedMaterial({ color: 0xff6b6b, dashSize: 0.28, gapSize: 0.16 })); gap.computeLineDistances(); r.add(gap);
    stlButton(printable, "한 칸 12 mm 의 계단입니다(공은 빼고). 출력한 뒤 한쪽 눈을 감고 세 면이 똑같이 보이는 방향에서 멀리 보세요.");
    ui.slider("공의 빠르기", 0, 4, 0.1, speed, (v) => `${v.toFixed(1)} 칸/초`, (v) => { speed = v; }); ui.button("⬇ 끝없이 내려가기", (b) => { dir = -dir; b.textContent = dir > 0 ? "⬇ 끝없이 내려가기" : "⬆ 끝없이 올라가기"; }); ui.button("틈 표시", (b) => { gapOn = !gapOn; b.classList.toggle("on", gapOn); });
  },
  step(s) { stepGap = s?.act === "gap"; },
  frame(dt) {
    gap.visible = gapOn || stepGap;
    for (const o of balls) { o.s = (o.s + dt * speed * dir + M) % M; const i = Math.floor(o.s), f = o.s - i, a = pos(i), b = pos(i + 1); o.b.position.copy(a).lerp(b, f); o.b.position.y = a.y + (b.y - a.y) * f + 0.24 + 0.62 * 4 * f * (1 - f) * 0.8; }
  },
};
