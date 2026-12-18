// 튀어나온 골목(반전 원근): 벽에서 ‘튀어나온’ 사각뿔대에 벽 ‘속으로 들어간’ 골목을 칠했다. 패트릭 휴스의 리버스펙티브(1964~)와 같은 원리.
// 칠하는 법: 눈 E 에서 들어간 골목(가상 장면)을 찍은 사진을, 같은 E 에서 튀어나온 판에 비춘다. 두 모양은 E 에서 뻗은 직선마다 꼭짓점이 겹치게 짰다
import { THREE, V3, ui, renderer, canvasTex } from "./core.js";
const E = V3(0, 1.6, 8), T = 2.4, BW = 1.0, BH = 1.2, DZ = 0.9, CY = 1.6, CX = [-2.6, 0, 2.6], WX = 4.3, WY = 3.4;
const DP = T * (E.z - DZ) - E.z;                                        // 골목의 깊이: 앞면 꼭짓점을 E 에서 T 배로 늘린 자리
const eye = new THREE.PerspectiveCamera(30, 2.4, 0.5, 60); eye.position.copy(E); eye.lookAt(0, E.y, 0); eye.updateMatrixWorld(); eye.updateProjectionMatrix();
const U = { uTex: { value: null }, uPV: { value: new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse) }, uPaint: { value: 1 }, uE: { value: E } };
let baked = false, vScene, rt;
// 골목 그림들: 바닥(길), 옆벽(건물), 하늘, 끝(먼 풍경). 색조 hue 를 골목마다 바꾼다
const road = (hue) => canvasTex(256, 1024, (g, w, h) => {
  g.fillStyle = "#4a4d5a"; g.fillRect(0, 0, w, h); g.fillStyle = `hsl(${hue},25%,72%)`; g.fillRect(0, 0, 46, h); g.fillRect(w - 46, 0, 46, h);
  g.strokeStyle = "rgba(0,0,0,.25)"; for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(46, y); g.moveTo(w - 46, y); g.lineTo(w, y); g.stroke(); }
  g.fillStyle = "#ffe27a"; for (let y = 10; y < h; y += 90) g.fillRect(w / 2 - 6, y, 12, 50);
});
const houses = (hue, seed) => canvasTex(1024, 256, (g, w, h) => {
  let x = 0, k = seed; const rnd = () => ((k = (k * 9301 + 49297) % 233280) / 233280);
  while (x < w) {
    const bw = 90 + rnd() * 110, top = 20 + rnd() * 70; g.fillStyle = `hsl(${hue + rnd() * 60 - 30},${45 + rnd() * 25}%,${48 + rnd() * 22}%)`; g.fillRect(x, top, bw, h - top);
    g.fillStyle = "rgba(255,240,190,.9)"; for (let wy = top + 18; wy < h - 40; wy += 38) for (let wx = x + 12; wx < x + bw - 22; wx += 30) g.fillRect(wx, wy, 16, 22);
    g.fillStyle = "#3a2a24"; g.fillRect(x + bw / 2 - 12, h - 44, 24, 44); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(x + bw - 4, top, 4, h - top); x += bw;
  }
  g.fillStyle = `hsl(${hue},50%,85%)`; g.globalCompositeOperation = "destination-over"; g.fillRect(0, 0, w, h);
});
const sky = (hue) => canvasTex(256, 1024, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, `hsl(${hue + 180},70%,78%)`); gr.addColorStop(1, `hsl(${hue + 200},60%,58%)`); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(255,255,255,.8)"; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(40 + (i * 97) % 180, 60 + i * 110, 50, 22, 0, 0, 7); g.fill(); } });
const far = (hue) => canvasTex(512, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, `hsl(${hue + 200},70%,70%)`); gr.addColorStop(0.62, `hsl(${hue + 20},90%,78%)`); gr.addColorStop(1, `hsl(${hue},40%,40%)`); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "#fff4c0"; g.beginPath(); g.arc(w / 2, h * 0.6, 60, 0, 7); g.fill(); g.fillStyle = `hsl(${hue + 120},30%,35%)`; g.beginPath(); g.moveTo(0, h * 0.7); for (let x = 0; x <= w; x += 32) g.lineTo(x, h * 0.66 + 26 * Math.sin(x * 0.03 + hue)); g.lineTo(w, h); g.lineTo(0, h); g.fill();
});
const facade = () => { const t = canvasTex(2048, 810, (g, w, h) => { g.fillStyle = "#c9b79a"; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(90,60,40,.35)"; g.lineWidth = 3; for (let y = 0, r = 0; y < h; y += 28, r++) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (r % 2) * 40; x < w; x += 80) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 28); g.stroke(); } } g.fillStyle = "#7a5a40"; g.fillRect(0, 0, w, 40); }); t.repeat.set(1 / (2 * WX), 1 / WY); t.offset.set(0.5, 0); return t; };
const wallShape = () => { const s = new THREE.Shape([[-WX, 0], [WX, 0], [WX, WY], [-WX, WY]].map(([x, y]) => new THREE.Vector2(x, y))); for (const cx of CX) s.holes.push(new THREE.Path([[cx - BW, CY - BH], [cx - BW, CY + BH], [cx + BW, CY + BH], [cx + BW, CY - BH]].map(([x, y]) => new THREE.Vector2(x, y)))); return new THREE.ShapeGeometry(s); };
function virtualScene() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x101428); const m = (t) => new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide });
  sc.add(new THREE.Mesh(wallShape(), m(facade())));
  CX.forEach((cx, i) => {
    const hue = [20, 200, 320][i], P = (w, h, mat, pos, rot, sx = 1) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); o.position.set(...pos); o.rotation.set(...rot); o.scale.x = sx; sc.add(o); };
    P(2 * BW, DP, m(road(hue)), [cx, CY - BH, -DP / 2], [-Math.PI / 2, 0, 0]);
    P(2 * BW, DP, m(sky(hue)), [cx, CY + BH, -DP / 2], [Math.PI / 2, 0, 0]);
    P(DP, 2 * BH, m(houses(hue, 7 + i * 13)), [cx - BW, CY, -DP / 2], [0, Math.PI / 2, 0]);
    P(DP, 2 * BH, m(houses(hue + 40, 91 + i * 7)), [cx + BW, CY, -DP / 2], [0, -Math.PI / 2, 0], -1);
    P(2 * BW, 2 * BH, m(far(hue)), [cx, CY, -DP], [0, 0, 0]);
  });
  return sc;
}
// 튀어나온 사각뿔대: 밑면은 벽의 구멍, 앞면은 E 에서 골목 끝을 본 직선과 z = DZ 의 교점들
function frustum(cx) {
  const fx = E.x + (cx - E.x) / T, fy = E.y + (CY - E.y) / T, fw = BW / T, fh = BH / T;
  const b = [[cx - BW, CY - BH, 0], [cx + BW, CY - BH, 0], [cx + BW, CY + BH, 0], [cx - BW, CY + BH, 0]], f = [[fx - fw, fy - fh, DZ], [fx + fw, fy - fh, DZ], [fx + fw, fy + fh, DZ], [fx - fw, fy + fh, DZ]], pos = [];
  const q = (a, c, d, e) => pos.push(...a, ...c, ...d, ...a, ...d, ...e);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; q(b[i], b[j], f[j], f[i]); } q(f[0], f[1], f[2], f[3]);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
const projMat = new THREE.ShaderMaterial({
  uniforms: U, side: THREE.DoubleSide,
  vertexShader: `varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform sampler2D uTex; uniform mat4 uPV; uniform float uPaint; uniform vec3 uE; varying vec3 vW, vN;
    void main(){
      vec4 q = uPV * vec4(vW, 1.0); vec2 uv = q.xy / q.w * 0.5 + 0.5; vec3 p = texture2D(uTex, uv).rgb; float seen = step(0.0, dot(vN, uE - vW));      // E 에서 보이지 않는 면에는 칠하지 않는다
      float l = 0.55 + 0.45 * max(dot(normalize(vN), normalize(vec3(-0.45, 0.7, 0.55))), 0.0);
      vec3 c = mix(vec3(0.82) * l, p * (0.9 + 0.1 * l), uPaint * seen);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
export default {
  id: "reverse", name: "튀어나온 골목", icon: "🏘️", color: "#ffb38a", short: "벽 속으로 난 골목이 사실은 튀어나와 있다", how: "좌우로 천천히 끌며 골목을 따라가 봐요", tint: 0x804830,
  cam: { persp: true, size: E.z, fov: 30, hfov: 58, target: [0, E.y, 0], elMin: -10 }, floorY: 0, beams: 0.2, stay: 4, travel: 5,
  views: [{ n: "딱 맞는 자리", az: 0, el: 0 }, { n: "왼쪽으로 조금", az: -16, el: 3, secret: true }, { n: "오른쪽으로 조금", az: 16, el: 3, secret: true }, { n: "옆에서", az: 68, el: 16, k: 1.7, secret: true }],
  steps: [
    { t: "벽에 난 세 골목", v: 0, h: "벽에 세 골목이 깊숙이 나 있습니다. 화면을 <b>좌우로 천천히</b> 끌어 보세요. 골목이 나를 따라 고개를 돌리듯 움직입니다." },
    { t: "따라오는 골목", v: 1, h: "옆으로 비켜서면 골목의 끝이 <b>나를 따라</b> 돌아갑니다. 진짜 골목이라면 끝이 반대쪽으로 숨어야 합니다." },
    { t: "사실은 튀어나와 있다", v: 3, h: "옆에서 보면 골목은 벽 속으로 들어간 것이 아니라 벽에서 <b>튀어나온 사각뿔대</b>입니다. 가장 멀어 보이던 골목 끝이 사실은 가장 가깝습니다." },
    { t: "한 직선 위의 두 꼭짓점", v: 0, h: `눈 $E$ 에서 뻗은 직선 위의 점은 모두 한 점으로 보입니다. 사각뿔대 앞면의 꼭짓점 $P$ 를<div class='eq'>$Q=E+t\\,(P-E),\\qquad t=${T}$</div>로 옮기면 벽 뒤 $${DP.toFixed(1)}$ 깊이의 골목 끝이 됩니다. 앞면의 크기를 입구의 $1/t$ 로 잡으면 골목 벽은 서로 나란합니다. 이 골목을 $E$ 에서 찍은 사진을 사각뿔대에 비춰 칠하면, $E$ 에서는 둘을 구별할 수 없습니다.` },
    { t: "깊이가 뒤집히면 움직임도", v: 2, h: "뇌는 골목 끝이 멀다고 믿습니다. 내가 움직이면 가까운 것이 크게 움직이는데, 실제로 가장 가까운 앞면이 크게 움직이니 ‘먼 끝이 나를 따라온다’고 느낍니다. 영국 화가 패트릭 휴스가 1964년부터 만든 ‘리버스펙티브’가 이 원리입니다. 한쪽 눈을 감으면 더 강해집니다." },
  ],
  init(g) {
    vScene = virtualScene(); rt = new THREE.WebGLRenderTarget(3072, 1280, { samples: 4 }); U.uTex.value = rt.texture;
    g.add(new THREE.Mesh(wallShape(), projMat)); for (const cx of CX) g.add(new THREE.Mesh(frustum(cx), projMat));
    const back = new THREE.Mesh(new THREE.BoxGeometry(2 * WX + 0.2, WY + 0.2, 0.2), new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 0.8 })); back.position.set(0, WY / 2, -0.11); g.add(back);
    ui.button("칠 지우기", (b) => { U.uPaint.value = 1 - U.uPaint.value; b.classList.toggle("on", !U.uPaint.value); });
    ui.note("칠을 지우면 하얀 사각뿔대 셋만 남습니다.");
  },
  frame() { if (!baked) { renderer.setRenderTarget(rt); renderer.render(vScene, eye); renderer.setRenderTarget(null); baked = true; } },
};
