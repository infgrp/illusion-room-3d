// 빛이 뒤집는 볼록과 오목: 판에 진짜 볼록(왼쪽)과 오목(오른쪽)을 새기고, 빛 하나로만 비춘다(그림자 없음, 램버트 음영)
// 정사영에서 높이 h 를 −h 로, 빛의 판 방향 성분 (l_x, l_y) 를 (−l_x, −l_y) 로 함께 바꾸면 밝기가 모든 점에서 똑같다
import { THREE, V3, D2R, ui } from "./core.js";
import { stlButton } from "./stl.js";
const W = 4.8, H = 3.2, Y0 = 2.2, NC = 6, NR = 4, SP = 0.72, RB = 0.3, A = 0.16, TILT = 58;   // TILT: 빛과 판의 법선이 이루는 각
const U = { uL: { value: V3(0, 1, 0) }, uAmb: { value: 0.12 } };
let thT = 0, th = 0, spin = false, rzT = 0, panel, lamp, lampOn = true, sl;
// 혹 하나: 매끈한 종 모양 A(1 − r²/R²)², 왼쪽 세 줄은 +, 오른쪽 세 줄은 −
function height(x, y) {
  let h = 0;
  for (let i = 0; i < NC; i++) for (let j = 0; j < NR; j++) {
    const cx = (i - (NC - 1) / 2) * SP, cy = (j - (NR - 1) / 2) * SP, r2 = ((x - cx) ** 2 + (y - cy) ** 2) / (RB * RB);
    if (r2 < 1) h += (i < NC / 2 ? 1 : -1) * A * (1 - r2) ** 2;
  }
  return h;
}
const mat = new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: `varying vec3 vN; void main(){ vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform vec3 uL; uniform float uAmb; varying vec3 vN;
    void main(){ float d = max(dot(normalize(vN), uL), 0.0); vec3 c = vec3(0.93, 0.86, 0.76) * (uAmb + (1.0 - uAmb) * d);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const lightDir = (deg) => { const s = Math.sin(TILT * D2R), c = Math.cos(TILT * D2R); return V3(s * Math.sin(deg * D2R), s * Math.cos(deg * D2R), c); };
// 출력용: 판을 눕혀(부조가 위) 윗면 격자 · 평평한 밑면 · 네 옆면으로 닫는다. 가장 깊은 구멍 밑에도 0.12 (3 mm) 가 남는다
export function printable() {
  const NX = 240, NY = 160, B = A + 0.12, list = [], P = (i, j, top) => { const x = -W / 2 + (W * i) / NX, v = -H / 2 + (H * j) / NY; return [x, top ? B + height(x, v) : 0, -v]; };
  const quad = (a, b, c, d) => list.push(...a, ...c, ...b, ...a, ...d, ...c);   // z = −v 로 손잡이가 바뀌므로 거꾸로 감는다
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
    quad(P(i, j, 1), P(i, j + 1, 1), P(i + 1, j + 1, 1), P(i + 1, j, 1));          // 윗면(바깥이 +y)
    quad(P(i, j, 0), P(i + 1, j, 0), P(i + 1, j + 1, 0), P(i, j + 1, 0));          // 밑면(바깥이 −y)
  }
  for (let i = 0; i < NX; i++) { quad(P(i, 0, 0), P(i, 0, 1), P(i + 1, 0, 1), P(i + 1, 0, 0)); quad(P(i, NY, 0), P(i + 1, NY, 0), P(i + 1, NY, 1), P(i, NY, 1)); }
  for (let j = 0; j < NY; j++) { quad(P(0, j, 0), P(0, j + 1, 0), P(0, j + 1, 1), P(0, j, 1)); quad(P(NX, j, 0), P(NX, j, 1), P(NX, j + 1, 1), P(NX, j + 1, 0)); }
  return { file: "bump-or-dent-relief", list, mm: 25 };
}
export default {
  id: "crater", name: "볼록일까 오목일까", icon: "🌗", color: "#f3d9a8", short: "빛의 방향만 바꿨는데 혹이 구멍이 된다", how: "빛을 아래로 돌려 보세요", tint: 0x6a5030,
  cam: { size: 2.6, w: 6.8, target: [0, Y0, 0] }, floorY: 0, beams: 0, stay: 5, travel: 4,
  views: [{ n: "정면", az: 0, el: 0 }, { n: "비스듬히 옆에서", az: 68, el: 12, zoom: 0.8, secret: true }, { n: "아래에서", az: 10, el: -38, secret: true }],
  steps: [
    { t: "혹과 구멍", v: 0, act: "up", h: "판에 둥근 모양 스물네 개가 있습니다. 빛은 <b>위에서</b> 비춥니다. 왼쪽 열두 개는 튀어나온 혹, 오른쪽 열두 개는 파인 구멍으로 보입니다." },
    { t: "빛을 아래로", v: 0, act: "down", h: "판은 그대로 두고 빛만 <b>아래로</b> 돌립니다. 혹이던 것이 구멍으로, 구멍이던 것이 혹으로 바뀌어 보입니다. 오른쪽 위 슬라이더로 직접 돌려 보세요." },
    { t: "판을 돌려도", v: 0, act: "turn", h: "이번에는 빛을 다시 위로 두고 <b>판을 180° 돌립니다</b>. 판이 돌면서 왼쪽 혹들은 오른쪽으로 옮겨 가는데, 그때부터는 구멍처럼 보입니다. 휴대폰 화면의 사진을 거꾸로 들어도 똑같은 일이 일어납니다." },
    { t: "옆에서 보면", v: 1, act: "down", h: "비스듬히 보면 정답이 보입니다. 처음부터 <b>왼쪽은 혹, 오른쪽은 구멍</b>이었습니다. 빛이 아래에 있을 때 앞에서 본 모습이 틀린 것입니다." },
    { t: "왜 뒤집힐까?", v: 0, act: "down", h: `판의 높이를 $h(x,y)$, 빛의 방향을 $\\ell=(\\ell_x,\\ell_y,\\ell_z)$ 라 하면 그림자가 없는 무광택 면의 밝기는<div class='eq'>$I\\propto\\dfrac{-h_x\\ell_x-h_y\\ell_y+\\ell_z}{\\sqrt{1+h_x^2+h_y^2}}$</div>입니다. $h\\to-h$ 와 $(\\ell_x,\\ell_y)\\to(-\\ell_x,-\\ell_y)$ 를 함께 하면 이 값이 <b>모든 점에서 그대로</b>입니다. 그러므로 음영만으로는 ‘아래에서 비춘 혹’과 ‘위에서 비춘 구멍’을 가를 수 없고, 뇌는 빛이 위에서 온다고 가정해 고릅니다(라마찬드란, 1988).` },
  ],
  init(g) {
    const geo = new THREE.PlaneGeometry(W, H, 240, 160), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, height(p.getX(i), p.getY(i)));
    geo.computeVertexNormals(); panel = new THREE.Mesh(geo, mat); panel.position.set(0, Y0, 0); g.add(panel);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, H + 0.3, 0.2), new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: 0.7 })); frame.position.set(0, Y0, -0.3); g.add(frame);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.25, Y0 - H / 2, 0.25), frame.material); stand.position.set(0, (Y0 - H / 2) / 2, -0.35); g.add(stand);
    lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff2b0 })); g.add(lamp);
    sl = ui.slider("빛의 방향", 0, 360, 1, 0, (x) => (x < 45 || x > 315 ? `${x}° (위)` : x > 135 && x < 225 ? `${x}° (아래)` : `${x}°`), (x) => { spin = false; thT = x; });
    ui.button("🔄 빛 한 바퀴", (b) => { spin = !spin; b.classList.toggle("on", spin); });
    ui.button("판 180° 돌리기", () => { rzT = rzT ? 0 : Math.PI; });
    ui.button("등불 숨기기", (b) => { lampOn = !lampOn; b.classList.toggle("on", !lampOn); });
    stlButton(printable, "120 × 80 mm 판을 눕혀서 출력합니다(혹 높이·구멍 깊이 4 mm). 흰색이나 회색 재료로 뽑아, 어두운 곳에서 손전등 하나를 위에서 비춘 뒤 아래에서 비춰 보세요. 판을 180° 돌려도 됩니다.");
    ui.note("음영만 남기려고 그림자는 그리지 않았습니다. 등불을 숨기면 효과가 더 강해집니다.");
  },
  step(s) {
    if (!s) return; spin = false;
    if (s.act === "up") { thT = 0; rzT = 0; } else if (s.act === "down") { thT = 180; rzT = 0; } else if (s.act === "turn") { thT = 0; rzT = Math.PI; }
    sl?.set(thT);
  },
  frame(dt) {
    if (spin) { thT = (thT + dt * 30) % 360; th = thT; sl.set(Math.round(thT)); }
    else { let d = ((thT - th + 540) % 360) - 180; th += d * (1 - Math.exp(-dt * 2.5)); }
    panel.rotation.z += (rzT - panel.rotation.z) * (1 - Math.exp(-dt * 1.8));
    const L = lightDir(th); U.uL.value.copy(L); const s = Math.sin(TILT * D2R); lamp.position.set((L.x / s) * 2.85, Y0 + (L.y / s) * 1.95, 1.2);   // 등불은 빛이 오는 쪽을 알려 주는 표지: 판 둘레의 타원 위에 둔다 lamp.visible = lampOn;
  },
};
