// 앞뒤가 다른 기둥들: 앞에서는 원기둥, 돌아가서 보면 정육각기둥. 스기하라의 변신 입체를 거울 없이 반대편에서 본다
import { THREE, glossy, clearGroup, ui, D2R, smooth } from "./core.js";
import { S, solid, flip } from "./sugihara.js";
const EL = 40, TAN = Math.tan(EL * D2R), R = 0.62, HT = 0.85;
// 앞줄 셋, 뒷줄 둘. 위에서 보면 엇갈려 서로를 덜 가린다
const SPOT = [[-1.55, 0.85], [0, 0.85], [1.55, 0.85], [-0.78, -0.85], [0.78, -0.85]];
const COL = [0x3c6fe0, 0xe0508c, 0x2fb889, 0xf0a030, 0x8a5ce0];
const rimM = new THREE.MeshStandardMaterial({ color: 0xffe3a0, emissive: 0xffb640, emissiveIntensity: 0.45, roughness: 0.4 });
const walls = COL.map((c) => glossy(c, { roughness: 0.42, iridescence: 0.15, clearcoat: 0.4 }));
let spin, items = [], a = "circle", b = "hex", api, turn = null, ang = 0;
function build() {
  // 뒤에서 보면 화면의 왼쪽·오른쪽이 바뀐다(x → −x). 그래서 뒤에서 보일 모양의 그래프를 좌우로 뒤집어 넣는다
  const F = [S[a][1], S[a][2]], B = [flip(S[b][1]), flip(S[b][2])];
  items.forEach((g, i) => { clearGroup(g); solid(g, F, B, { R, HT, TAN, wall: walls[i], rim: rimM, r: 0.022 }); });
  api.relabel(0, `앞: ${S[a][0]}`); api.relabel(1, `뒤: ${S[b][0]}`);
}
export default {
  id: "hex", name: "앞뒤가 다른 기둥", icon: "⬡", color: "#ffb36b", short: "앞에서는 원기둥, 돌아가 보면 정육각기둥", how: "돌려 보거나 반대편으로 돌아가 봐요", tint: 0xb06020,
  cam: { size: 2.25, w: 5.4, target: [0, -0.35, 0] }, floorY: -1.55, beams: 0.4, stay: 4.5, travel: 4.5,
  views: [{ n: "앞: 원기둥", az: 0, el: EL }, { n: "뒤: 정육각기둥", az: 180, el: EL }, { n: "옆에서", az: 90, el: 16, secret: true }, { n: "위에서", az: 30, el: 82, secret: true }],
  steps: [
    { t: "원기둥 다섯 개", v: 0, h: "앞에서 보면 동그란 원기둥 다섯 개가 서 있습니다. 이제 <b>반대편</b>으로 돌아가 보세요(조절판의 👁 뒤 버튼). 또는 <b>180° 돌리기</b>로 받침을 반 바퀴 돌려 보세요." },
    { t: "육각기둥으로 변신", v: 1, h: "반대편에서 보면 모두 <b>정육각기둥</b>입니다. 물체는 그대로인데, 보는 방향만 바뀌었을 뿐입니다." },
    { t: "옆에서 보면", v: 2, h: "옆에서 보면 윗테두리가 평평하지 않고 <b>위아래로 물결</b>칩니다. 기둥의 윗면은 평평하다고 믿는 우리 뇌가, 물결치는 테두리를 앞에서는 원으로, 뒤에서는 육각형으로 읽어 냅니다." },
    { t: "두 식을 함께 풀기", v: 0, h: `$\\alpha=${EL}°$ 위에서 내려다보면 점 $(x,y,z)$ 의 화면 높이는 앞에서 $y\\cos\\alpha-z\\sin\\alpha$ 입니다. 뒤에서는 $z$ 의 부호와 함께 좌우도 바뀌어, 화면의 가로 위치 $x$ 에 보이는 점은 실제로는 $-x$ 에 있는 점이고 높이는 $y\\cos\\alpha+z\\sin\\alpha$ 입니다. 앞에서 원의 높이 $a(x)$, 뒤에서 육각형의 높이 $b(-x)$ 를 원하면<div class='eq'>$y=\\dfrac{a(x)+b(-x)}{2\\cos\\alpha},\\qquad z=\\dfrac{b(-x)-a(x)}{2\\sin\\alpha}$</div>` },
    { t: "폭만 같으면", v: 3, h: "$x$ 마다 미지수 둘, 식 둘이라 답이 하나씩 있습니다. 그래서 가로 폭이 같은 두 모양이면 무엇이든 한 물체에 담을 수 있습니다. 원과 꼭짓점이 양옆을 향한 정육각형은 폭이 같습니다. 조절판에서 다른 짝도 골라 보세요." },
  ],
  init(g, ap) {
    api = ap; spin = new THREE.Group(); g.add(spin);
    items = SPOT.map(([x, z]) => { const o = new THREE.Group(); o.position.set(x, 0, z); spin.add(o); return o; });
    const opt = Object.entries(S).map(([k, v]) => [k, v[0]]);
    ui.select("앞에서 본 모양", opt, a, (v) => { a = v; build(); ap.goTo(0); });
    ui.select("뒤에서 본 모양", opt, b, (v) => { b = v; build(); ap.goTo(1); });
    ui.button("🔄 180° 돌리기", () => { if (!turn) turn = { f: ang, t: 0 }; }, true); build();
  },
  frame(dt) {
    if (turn) { turn.t += dt / 2.6; ang = turn.f + Math.PI * smooth(0, 1, turn.t); if (turn.t >= 1) { ang = (turn.f + Math.PI) % (Math.PI * 2); turn = null; } }
    spin.rotation.y = ang;
  },
};
