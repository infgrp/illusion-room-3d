// 앞뒤가 다른 기둥들: 앞에서는 맞닿은 원기둥 일곱, 돌아가서 보면 빈틈없는 벌집 정육각기둥 일곱. 스기하라의 변신 입체를 거울 없이 반대편에서 본다
import { THREE, glossy, clearGroup, ui, D2R, smooth } from "./core.js";
import { S, solid, flip } from "./sugihara.js";
const EL = 40, TAN = Math.tan(EL * D2R), R = 0.62, HT = 0.85, Q3 = Math.sqrt(3);
// 꼭짓점이 위아래인 정육각형(변 사이 거리 2)의 벌집 격자 = 지름 2 인 원을 빽빽이 쌓은 격자: 가로 간격 2, 줄 간격 √3, 줄마다 1 씩 어긋남.
// 가운데 하나와 둘레 여섯. 단위는 R, 위에서 본 평면의 (x, 먼 쪽 +)
const SPOT = [[0, 0], [-2, 0], [2, 0], [-1, Q3], [1, Q3], [-1, -Q3], [1, -Q3]];
const COL = [0xf0a030, 0x3c6fe0, 0xe0508c, 0x2fb889, 0x8a5ce0, 0x24a8d8, 0xd8563a];
const rimM = new THREE.MeshStandardMaterial({ color: 0xffe3a0, emissive: 0xffb640, emissiveIntensity: 0.45, roughness: 0.4 });
const walls = COL.map((c) => glossy(c, { roughness: 0.42, iridescence: 0.15, clearcoat: 0.4 }));
const PAIR = [["circle", "hexv"], ["hexv", "circle"]];
let spin, items = [], a = "circle", b = "hexv", api, turn = null, ang = 0;
function build() {
  // 뒤에서 보면 화면의 왼쪽·오른쪽이 바뀐다(x → −x). 그래서 뒤에서 보일 모양의 그래프를 좌우로 뒤집어 넣는다
  const F = [S[a][1], S[a][2]], B = [flip(S[b][1]), flip(S[b][2])];
  // 원은 육각형의 변 가운데에서 이웃과 꼭 맞닿아 두 벽이 한 줄에서 겹친다. 겹친 면이 깜빡이지 않게 0.6% 줄인다(테두리 굵기보다 작은 틈)
  items.forEach((g, i) => { clearGroup(g); solid(g, F, B, { R: R * 0.994, HT, TAN, wall: walls[i], rim: rimM, r: 0.02 }); });
  api.relabel(0, `앞: ${S[a][0]}`); api.relabel(1, `뒤: ${S[b][0]}`);
}
export default {
  id: "hex", name: "앞뒤가 다른 기둥", icon: "⬡", color: "#ffb36b", short: "앞에서는 맞닿은 원기둥, 돌아가 보면 벌집 육각기둥", how: "돌려 보거나 반대편으로 돌아가 봐요", tint: 0xb06020,
  cam: { size: 2.3, w: 5.2, target: [0, -0.3, 0] }, floorY: -1.55, beams: 0.4, stay: 4.5, travel: 4.5,
  views: [{ n: "앞: 원기둥", az: 0, el: EL }, { n: "뒤: 벌집 정육각기둥", az: 180, el: EL }, { n: "옆에서", az: 90, el: 16, secret: true }, { n: "위에서", az: 30, el: 82, secret: true }],
  steps: [
    { t: "맞닿은 원기둥 일곱", v: 0, h: "앞에서 보면 동그란 원기둥 일곱 개가 서로 맞닿아 서 있습니다. 이제 <b>반대편</b>으로 돌아가 보세요(조절판의 👁 뒤 버튼). 또는 <b>180° 돌리기</b>로 받침을 반 바퀴 돌려 보세요." },
    { t: "벌집으로 변신", v: 1, h: "반대편에서 보면 모두 <b>정육각기둥</b>이고, 빈틈없이 맞물려 벌집이 됩니다. 물체는 그대로인데 보는 방향만 바뀌었습니다." },
    { t: "옆에서 보면", v: 2, h: "옆에서 보면 윗테두리가 평평하지 않고 <b>위아래로 물결</b>칩니다. 기둥의 윗면은 평평하다고 믿는 우리 뇌가, 물결치는 테두리를 앞에서는 원으로, 뒤에서는 육각형으로 읽어 냅니다." },
    { t: "두 식을 함께 풀기", v: 0, h: `$\\alpha=${EL}°$ 위에서 내려다보면 점 $(x,y,z)$ 의 화면 높이는 앞에서 $y\\cos\\alpha-z\\sin\\alpha$ 입니다. 뒤에서는 $z$ 의 부호와 함께 좌우도 바뀌어, 화면의 가로 위치 $x$ 에 보이는 점은 실제로는 $-x$ 에 있는 점이고 높이는 $y\\cos\\alpha+z\\sin\\alpha$ 입니다. 앞에서 원의 높이 $a(x)$, 뒤에서 육각형의 높이 $b(-x)$ 를 원하면<div class='eq'>$y=\\dfrac{a(x)+b(-x)}{2\\cos\\alpha},\\qquad z=\\dfrac{b(-x)-a(x)}{2\\sin\\alpha}$</div>` },
    { t: "원은 육각형의 내접원", v: 3, h: "$x$ 마다 미지수 둘, 식 둘이라 가로 폭이 같은 두 모양은 한 물체에 담을 수 있습니다. 꼭짓점이 위아래로 선 정육각형의 폭은 내접원의 지름과 같습니다. 게다가 지름 $2$ 인 원을 빽빽이 쌓은 격자(가로 간격 $2$, 줄 간격 $\\sqrt3$)는 그 육각형의 벌집 격자와 똑같습니다. 그래서 같은 자리에서 원은 서로 한 점에서 맞닿고, 육각형은 변을 맞대고 빈틈없이 맞물립니다." },
  ],
  init(g, ap) {
    api = ap; spin = new THREE.Group(); g.add(spin);
    items = SPOT.map(([x, p]) => { const o = new THREE.Group(); o.position.set(x * R, 0, -p * R); spin.add(o); return o; });
    ui.select("짝 고르기", PAIR.map((q, i) => [i, `${S[q[0]][0]}  ↔  ${S[q[1]][0]}`]), 0, (i) => { [a, b] = PAIR[i]; build(); ap.goTo(0); });
    ui.button("🔄 180° 돌리기", () => { if (!turn) turn = { f: ang, t: 0 }; }, true); build();
  },
  frame(dt) {
    if (turn) { turn.t += dt / 2.6; ang = turn.f + Math.PI * smooth(0, 1, turn.t); if (turn.t >= 1) { ang = (turn.f + Math.PI) % (Math.PI * 2); turn = null; } }
    spin.rotation.y = ang;
  },
};
