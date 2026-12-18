// 펜로즈 삼각형: 막대 셋은 서로 직각이고 끝은 떨어져 있다. (1,1,1) 방향에서만 이어져 보인다
import { THREE, V3, ui } from "./core.js";
import { addGeo, boxGeo, stlButton } from "./stl.js";
const N = 5, SC = 0.78, EL = Math.atan(Math.SQRT1_2) * 180 / Math.PI, FC = [0xff5fa2, 0xffc23d, 0x4a8dff].map((c) => new THREE.Color(c));   // ±x · ±y · ±z 면의 색
export function paintFaces(g, cols = FC) {
  const n = g.attributes.normal, c = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) { const a = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))], k = a.indexOf(Math.max(...a)); cols[k].toArray(c, i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3)); return g;
}
export const faceMat = (o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.35, envMapIntensity: 0.4, ...o });
const box = (a, b) => { const g = new THREE.BoxGeometry(b[0] - a[0], b[1] - a[1], b[2] - a[2]); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g; };
let bars = [], printParts = [], gap, apart = 0, to = 0, gapOn = false, stepGap = false;
export function printable() { const list = []; for (const g of printParts) addGeo(list, g); return { file: "penrose-triangle", list, mm: 10 }; }
export default {
  id: "penrose", name: "펜로즈 삼각형", icon: "🔺", color: "#ff9ac0", short: "있을 수 없는 삼각형을 진짜로 만들기", how: "돌리면 끊어진 곳이 드러나요", tint: 0x702060,
  cam: { size: 3.7, w: 7.6, target: [0, 0, 0], elMin: -5 }, floorY: -3.6, beams: 0.12, stay: 3.4, travel: 4.5,
  views: [{ n: "불가능한 자리", az: 45, el: EL }, { n: "진짜 모습", az: -12, el: 16, secret: true, zoom: 0.8 }, { n: "뒤쪽", az: 150, el: 24, secret: true, zoom: 0.8 }],
  steps: [
    { t: "있을 수 없는 삼각형", v: 0, h: "세 귀퉁이가 모두 직각인 삼각형입니다. 평면에서 삼각형 내각의 합은 $180°$ 이므로 $90°+90°+90°=270°$ 인 삼각형은 없습니다. 그런데 눈앞에 있습니다." },
    { t: "사실은 끊어져 있다", v: 1, act: "gap", h: "옆에서 보면 막대 세 개가 ㄷ자를 비틀어 놓은 모양이고, <b>두 끝은 멀리 떨어져</b> 있습니다. 붉은 점선이 그 틈입니다." },
    { t: "틈이 사라지는 방향", v: 0, h: "막대를 따라가면 $(0,0,0)\\to(n,0,0)\\to(n,n,0)\\to(n,n,n)$ 입니다. 출발점과 도착점을 잇는 벡터는<div class='eq'>$(n,n,n)=n\\,(1,1,1)$</div>이므로 $(1,1,1)$ 방향에서 보면 두 점이 <b>한 점으로 겹칩니다</b>." },
    { t: "거리감을 지우기", v: 0, act: "apart", h: "한쪽 눈이나 사진으로는 거리를 알 수 없습니다. 카메라가 <b>아주 멀리서 확대</b>하면(돌리 줌) 원근도 사라져, 뇌는 ‘겹쳐 보이면 붙어 있다’고 결론 내립니다. 막대를 떼어 놓아도 눈치채기 어렵습니다." },
  ],
  init(g) {
    const r = new THREE.Group(); r.scale.setScalar(SC); r.position.set(-(2 * N / 3 + 0.5) * SC, -(N / 3 + 0.5) * SC, -0.5 * SC); g.add(r); const m = faceMat();
    // 마지막 조각은 z < y 인 쪽만 남긴다: 앞으로 튀어나온 부분이 겹쳐 보일 귀퉁이를 가리지 않게
    const P = [], tri = [[0, 0], [1, 0], [1, 1]];
    const v = (x, [y, z]) => [N + x, N + y, N - 1 + z], quad = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d);
    P.push(...v(1, tri[0]), ...v(1, tri[1]), ...v(1, tri[2]), ...v(0, tri[0]), ...v(0, tri[2]), ...v(0, tri[1])); for (let i = 0; i < 3; i++) { const a = tri[i], b = tri[(i + 1) % 3]; quad(v(0, a), v(0, b), v(1, b), v(1, a)); }
    const w = new THREE.BufferGeometry(); w.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); w.computeVertexNormals();
    const parts = [[box([0, 0, 0], [N + 1, 1, 1]), 0], [box([N, 1, 0], [N + 1, N + 1, 1]), 1], [box([N, N, 1], [N + 1, N + 1, N - 1]), 2], [w, 2]];
    // 출력용: 막대끼리 0.02 씩 파고들게 늘려 하나로 붙는다(슬라이서가 겹친 부분을 합친다)
    const E = 0.02; printParts = [boxGeo([-E, -E, -E], [N + 1 + E, 1 + E, 1 + E]), boxGeo([N - E, 1 - E, -E], [N + 1 + E, N + 1 + E, 1 + E]), boxGeo([N - E, N - E, 1 - E], [N + 1 + E, N + 1 + E, N - 1 + E]), w];
    for (const [ge, i] of parts) { const b = new THREE.Mesh(paintFaces(ge), m); b.material.side = THREE.DoubleSide; r.add(b); bars.push({ b, i }); }
    const a = V3(0.5, 0.5, 0.5), b = V3(N + 0.5, N + 0.5, N + 0.2); gap = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineDashedMaterial({ color: 0xff6b6b, dashSize: 0.28, gapSize: 0.16 })); gap.computeLineDistances(); r.add(gap);
    ui.button("틈 표시", (e) => { gapOn = !gapOn; e.classList.toggle("on", gapOn); }); ui.button("막대 떼어 놓기", (e) => { to = to ? 0 : 1; e.classList.toggle("on", !!to); });
    stlButton(printable, "막대 굵기 10 mm, 한 변 60 mm 입니다. 맨 위 막대가 허공으로 뻗어 있으니 서포트를 켜세요. 출력한 뒤 한쪽 눈을 감고 (1,1,1) 방향, 곧 세 면이 똑같이 보이는 방향에서 멀리 보면 삼각형이 닫힙니다.");
    ui.note("막대를 떼어 놓을 때는 <b>보는 방향 (1,1,1)</b> 으로만 밉니다. 그래서 딱 맞는 자리에서는 아무 일도 없어 보입니다.");
  },
  step(s) { stepGap = s?.act === "gap"; if (s) to = s.act === "apart" ? 1 : 0; },
  frame(dt) { apart += (to - apart) * (1 - Math.exp(-dt * 3)); gap.visible = gapOn || stepGap; for (const { b, i } of bars) b.position.setScalar((i - 1) * 2.2 * apart); },
};
