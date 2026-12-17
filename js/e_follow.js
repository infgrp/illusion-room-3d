// 나를 따라보는 고양이: 사실은 움푹 파인 상자 귀퉁이. 볼록하다고 믿는 순간 나를 따라 고개를 돌린다
import { THREE, V3, ui, canvasTex, smooth } from "./core.js";
const S = 3.1, r3 = Math.sqrt(3), q = Math.sqrt(2 / 3);
const dir2 = (deg) => V3(Math.cos(deg * Math.PI / 180) * q, Math.sin(deg * Math.PI / 180) * q, 0);      // 화면에 보이는 세 모서리: 아래 · 왼위 · 오른위
let mesh = [], depth = 1, to = 1, stat;
// 겉보기에는 볼록한 상자: 왼쪽 얼굴 · 오른쪽 얼굴 · 정수리. u 는 왼→오른, v 는 아래→위
function faceTex(side) {
  return canvasTex(512, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 512), [a, b] = side < 0 ? ["#ffb259", "#f08a2c"] : ["#e88a30", "#c96a1c"]; gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    if (side > 0) { g.translate(512, 0); g.scale(-1, 1); }                // 안쪽 모서리(코)가 늘 x = 512
    g.fillStyle = "#fff6e6"; g.beginPath(); g.ellipse(512, 392, 190, 128, 0, 0, 7); g.fill();
    g.fillStyle = "#7c3d10"; for (const y of [250, 305, 360]) { g.beginPath(); g.moveTo(0, y - 13); g.lineTo(105, y); g.lineTo(0, y + 13); g.fill(); }
    g.fillStyle = "#fffdf5"; g.beginPath(); g.ellipse(290, 215, 92, 100, 0, 0, 7); g.fill(); g.fillStyle = "#2fae72"; g.beginPath(); g.ellipse(304, 219, 70, 80, 0, 0, 7); g.fill(); g.fillStyle = "#10131c"; g.beginPath(); g.ellipse(312, 221, 36, 66, 0, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(side > 0 ? 326 : 294, 186, 18, 0, 7); g.fill();
    g.fillStyle = "#ff7a92"; g.beginPath(); g.moveTo(512, 300); g.lineTo(446, 300); g.quadraticCurveTo(452, 342, 512, 358); g.fill(); g.strokeStyle = "#5a2c10"; g.lineWidth = 10; g.lineCap = "round"; g.beginPath(); g.moveTo(512, 355); g.lineTo(512, 395); g.quadraticCurveTo(450, 440, 396, 396); g.stroke();
    g.lineWidth = 5; for (const i of [-1, 0, 1]) { g.beginPath(); g.moveTo(395, 365 + i * 16); g.lineTo(190, 372 + i * 42); g.stroke(); }
  });
}
const topTex = () => canvasTex(512, 512, (g) => {                       // 정수리: (0,0) 귀퉁이가 이마 한가운데
  g.fillStyle = "#ffcb85"; g.fillRect(0, 0, 512, 512); g.fillStyle = "#7c3d10"; for (const i of [-1, 0, 1]) { g.save(); g.translate(0, 512); g.rotate(-Math.PI / 4 + i * 0.3); g.beginPath(); g.moveTo(60, -17); g.lineTo(330 - Math.abs(i) * 70, 0); g.lineTo(60, 17); g.fill(); g.restore(); }
  for (const s of [0, 1]) { g.save(); if (s) { g.translate(0, 512); g.rotate(-Math.PI / 2); g.scale(-1, 1); g.translate(0, -512); g.translate(0, 0); } g.fillStyle = "#e0812a"; g.beginPath(); g.moveTo(330, 500); g.lineTo(500, 330); g.lineTo(505, 505); g.fill(); g.fillStyle = "#ff9fb0"; g.beginPath(); g.moveTo(390, 488); g.lineTo(488, 390); g.lineTo(490, 490); g.fill(); g.restore(); }
});
function shape() {                                                      // depth +1 = 움푹(모서리가 나를 향해 나온다), −1 = 볼록
  const z = depth / r3, e = [dir2(-90), dir2(150), dir2(30)].map((v) => v.clone().setZ(z)), [dn, lf, rt] = e, O = V3(0, 0, 0), sh = V3(0, 0, -z * 1.5);
  const set = (m, bl, br, tr, tl) => { const N = 1, p = [bl, br, tr, bl, tr, tl].flatMap((v) => v.clone().add(sh).multiplyScalar(S).toArray()); m.geometry.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); m.geometry.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); };
  set(mesh[0], lf.clone().add(dn), dn, O, lf); set(mesh[1], dn, rt.clone().add(dn), rt, O); set(mesh[2], O, rt, lf.clone().add(rt), lf);
}
export default {
  id: "follow", name: "나를 따라보는 고양이", icon: "🐱", color: "#ffb35c", short: "어디로 가도 고개를 돌려 나를 본다", how: "좌우로 천천히 끌어 보세요", tint: 0x804010, noBadge: true, wide: 0.35,
  cam: { size: 4.0, w: 8, target: [0, 0, 0], elMin: -40 }, floorY: -5.2, beams: 0.5, stay: 0.2, travel: 3.4,
  views: [{ n: "왼쪽으로", az: -34, el: 8 }, { n: "오른쪽으로", az: 34, el: 8 }, { n: "정체 보기", az: 76, el: 30, secret: true, skip: true }], start: 0,
  steps: [
    { t: "고개를 돌리는 고양이", v: 0, auto: true, h: "화면을 좌우로 천천히 끌어 보세요. 상자 고양이가 <b>나를 따라 고개를 돌리는 것</b>처럼 보입니다. 고양이는 조금도 움직이지 않습니다." },
    { t: "사실은 움푹하다", v: 2, h: "옆에서 보면 볼록한 상자가 아니라 <b>방구석처럼 움푹 파인</b> 귀퉁이입니다. 코가 가장 먼 곳에 있습니다." },
    { t: "거꾸로 된 깊이", v: 0, auto: true, h: "평행하게 보면 화면에는 $(x,y)$ 만 남고 깊이 $z$ 는 사라집니다. 그래서 $z$ 와 $-z$ 인 두 물체는 <b>똑같이</b> 보입니다. 시선을 $\\theta$ 만큼 돌리면 화면의 가로 위치는<div class='eq'>$x\\cos\\theta-z\\sin\\theta$</div>이고, $z$ 를 반대로 믿으면 $\\theta$ 도 반대로 느껴져 물체가 나를 따라 도는 듯합니다." },
    { t: "얼굴은 볼록해야 해", v: 0, auto: true, act: "flip", h: "뇌는 평생 볼록한 얼굴만 보았기에 움푹한 얼굴도 볼록하게 고쳐 봅니다. 지금은 <b>진짜 볼록한 상자</b>입니다. 이번에는 따라보지 않고 평범하게 옆모습이 보입니다." },
  ],
  init(g) {
    const t = [faceTex(-1), faceTex(1), topTex()]; mesh = t.map((m) => { const o = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: m, side: THREE.DoubleSide })); o.frustumCulled = false; g.add(o); return o; }); shape();
    this.flip = ui.button("진짜 볼록한 상자로", (b) => { to = -to; }, false); stat = ui.stat("지금 상자는"); ui.note("한쪽 눈을 감고 보면 효과가 더 강해집니다.");
  },
  step(s) { to = s?.act === "flip" ? -1 : 1; },
  frame(dt) { if (Math.abs(to - depth) > 1e-3) { depth += Math.sign(to - depth) * Math.min(Math.abs(to - depth), dt * 1.6); shape(); } stat(to > 0 ? "움푹하다" : "볼록하다"); this.flip.textContent = to > 0 ? "진짜 볼록한 상자로" : "움푹한 상자로"; },
};
