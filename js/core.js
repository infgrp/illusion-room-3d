// 공용 틀: 렌더러 · 하늘 · 무대 조명 · 카메라(돌리 줌) · 글자 윤곽 · 조절판
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { Brush, Evaluator, INTERSECTION } from "three-bvh-csg";
export { THREE };

export const D2R = Math.PI / 180, V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const canvas = document.getElementById("c");
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const QS = new URLSearchParams(location.search);
// 4K 를 목표로 하되, 느린 기기에서는 스스로 낮춘다
let pr = QS.has("pr") ? +QS.get("pr") : Math.min(2.5, Math.max(devicePixelRatio || 1, innerWidth > 900 ? 3840 / innerWidth : 1));
export function resize() { renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); motes.material.uniforms.uPR.value = pr; }
let slow = 0, seen = 0;
export const restSpeed = () => { seen = 0; slow = 0; };
export function watchSpeed(dt) {
  if (QS.has("pr") || document.hidden || ++seen < 40 || dt > 0.2) return;   // 전시를 새로 만들 때의 한 번 멈칫은 세지 않는다
  slow = slow * 0.95 + dt * 0.05;
  if (slow > 1 / 38 && pr > 1) { pr = Math.max(1, pr * 0.75); resize(); seen = 0; slow = 0; }
}
export const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

// ── 하늘: 남보라 밤 · 오로라 · 별. 화면을 꽉 채운 판에 카메라 방향으로 그린다(망원에서도 하늘이 그대로) ──
const skyMat = new THREE.ShaderMaterial({
  uniforms: { uR: { value: V3(1, 0, 0) }, uU: { value: V3(0, 1, 0) }, uF: { value: V3(0, 0, -1) }, uT: { value: 0 }, uA: { value: 1.6 }, uTint: { value: new THREE.Color(0.35, 0.18, 0.55) }, uPow: { value: 1 } },
  depthTest: false, depthWrite: false,
  vertexShader: `varying vec2 q; void main(){ q = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
  fragmentShader: `uniform vec3 uR, uU, uF, uTint; uniform float uT, uA, uPow; varying vec2 q;
    float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.,0.)), f.x), mix(h21(i + vec2(0.,1.)), h21(i + vec2(1.,1.)), f.x), f.y); }
    void main(){
      vec3 d = normalize(uF + uR * q.x * uA * 0.5 + uU * q.y * 0.5); float h = d.y, az = atan(d.z, d.x);
      vec3 c = mix(vec3(0.030, 0.034, 0.105), vec3(0.004, 0.006, 0.022), smoothstep(0.0, 0.6, abs(h)));
      c += (vec3(0.10, 0.05, 0.16) + uTint * 0.10) * exp(-abs(h + 0.03) * 6.0);
      float band = 0.0;
      for (int i = 0; i < 3; i++) { float fi = float(i);
        float y0 = 0.20 + 0.11 * fi + 0.05 * sin(az * (2.0 + fi) + uT * 0.07 * (1.0 + fi)), w = 0.04 + 0.03 * n2(vec2(sin(az) * 3.0 + fi * 7.0, uT * 0.05));
        float cur = n2(vec2(sin(az) * 14.0 + fi * 13.0, cos(az) * 14.0 + uT * 0.2)) * 0.75 + 0.25;
        band += exp(-pow((h - y0) / w, 2.0)) * cur * (0.8 - 0.2 * fi); }
      c += mix(vec3(0.03, 0.30, 0.26), uTint, smoothstep(0.18, 0.42, h)) * band * 0.42;
      vec2 sp = vec2(az * 90.0, h * 170.0), cell = floor(sp); float st = h21(cell); vec2 o = vec2(h21(cell + 3.1), h21(cell + 7.7)) * 0.6 + 0.2;
      c += vec3(0.8, 0.88, 1.0) * step(0.965, st) * smoothstep(0.13, 0.0, length(fract(sp) - o)) * (0.6 + 0.4 * sin(uT * 2.0 + st * 600.0)) * smoothstep(1.0, 0.75, abs(h));
      gl_FragColor = vec4(c * uPow, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
export const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMat); sky.frustumCulled = false; sky.renderOrder = -1000; scene.add(sky);
sky.onBeforeRender = (r, s, c) => { const e = c.matrixWorld.elements, u = skyMat.uniforms; u.uR.value.set(e[0], e[1], e[2]); u.uU.value.set(e[4], e[5], e[6]); u.uF.value.set(-e[8], -e[9], -e[10]); u.uA.value = innerWidth / innerHeight; skyMat.uniformsNeedUpdate = true; };

// ── 무대: 가장자리로 사라지는 빛나는 모눈 바닥 ──
const floorMat = new THREE.MeshStandardMaterial({ color: 0x141833, roughness: 0.55, metalness: 0.1, envMapIntensity: 0.15, transparent: true });
floorMat.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vF;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvF = position.xy;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vF;").replace("#include <emissivemap_fragment>", `
    vec2 gf = abs(fract(vF - 0.5) - 0.5), gw = fwidth(vF) * 1.1 + 0.006; float gl = max(1.0 - smoothstep(0.0, gw.x, gf.x), 1.0 - smoothstep(0.0, gw.y, gf.y)) / (1.0 + 12.0 * max(gw.x, gw.y));
    float fr = length(vF); totalEmissiveRadiance += vec3(0.10, 0.16, 0.42) * gl * 0.8 + vec3(0.05, 0.035, 0.11) * exp(-fr * fr * 0.02); diffuseColor.a *= 1.0 - smoothstep(9.0, 22.0, fr);`);
};
export const stage = new THREE.Group(); scene.add(stage);
const floor = new THREE.Mesh(new THREE.CircleGeometry(22, 96), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; stage.add(floor);

// ── 떠다니는 빛 알갱이 ──
const motes = (() => {
  const n = 700, p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 44; p[i * 3 + 1] = Math.random() * 16; p[i * 3 + 2] = (Math.random() - 0.5) * 44; s[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("seed", new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uPR: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float seed; uniform float uT, uPR; varying float vA, vS; void main(){ vec3 p = position; p.y = mod(p.y + uT * (0.08 + seed * 0.2), 16.0); p.x += sin(uT * 0.25 + seed * 40.0) * 0.6;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); vS = seed; gl_PointSize = (1.6 + 3.2 * seed * seed) * uPR; vA = (0.5 + 0.5 * sin(uT * (0.8 + seed * 2.0) + seed * 50.0)) * smoothstep(0.0, 2.0, p.y) * smoothstep(16.0, 12.0, p.y); }`,
    fragmentShader: `varying float vA, vS; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(mix(vec3(0.45, 0.75, 1.0), vec3(1.0, 0.75, 0.9), vS) * smoothstep(0.5, 0.0, r) * vA * 0.45, 1.0); }`,
  });
  const o = new THREE.Points(g, m); o.frustumCulled = false; stage.add(o); return o;
})();

// ── 조명: 따뜻한 주광 · 차가운 테두리광 · 춤추는 색조명 세 줄기 ──
const hemi = new THREE.HemisphereLight(0xa9b6ff, 0x1a1d3c, 0.7); scene.add(hemi);
const key = new THREE.DirectionalLight(0xffe9cf, 2.0); key.position.set(-4, 13, 8); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 40 }); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; key.shadow.radius = 4; scene.add(key);
const rimA = new THREE.DirectionalLight(0x7fd8ff, 1.3), rimB = new THREE.DirectionalLight(0xc38bff, 1.1); rimA.position.set(8, 5, -9); rimB.position.set(-9, 4, -7); scene.add(rimA, rimB);
const beams = [0xff5fa8, 0x4fb4ff, 0xffb640].map((c, i) => {
  const l = new THREE.SpotLight(c, 0, 0, 0.24, 0.6, 0); l.position.set((i - 1) * 7, 12, -5 + (i % 2) * 2.5); scene.add(l, l.target);
  const H = 17, g = new THREE.ConeGeometry(H * Math.tan(0.2), H, 48, 1, true); g.translate(0, -H / 2, 0);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(c) }, uP: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `varying float h; varying vec3 n, v; void main(){ h = -position.y / ${H}.0; vec4 w = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; v = -w.xyz; gl_Position = projectionMatrix * w; }`,
    fragmentShader: `uniform vec3 uC; uniform float uP; varying float h; varying vec3 n, v; void main(){ float e = pow(abs(dot(normalize(n), normalize(v))), 2.2); gl_FragColor = vec4(uC * e * pow(max(0.0, 1.0 - h), 1.5) * uP, 1.0); }`,
  }));
  m.position.copy(l.position); scene.add(m); return { l, m };
});
export const show = { power: 1, beams: 1, solo: 0, flash: 0, tint: new THREE.Color(0.35, 0.18, 0.55), center: V3(0, 0, 0) };   // 전시마다 조명 세기. solo = 1 이면 전시가 제 조명(해)만 쓰도록 주광과 테두리광을 끈다
const DOWN = V3(0, -1, 0), tmp = V3(0, 0, 0);
export function lights(dt, t) {
  show.flash = Math.max(0, show.flash - dt * 0.9); const f = show.flash * show.flash, P = show.power;
  const Q = 1 - show.solo; hemi.intensity = 0.7 * P * (0.3 + 0.7 * Q); key.intensity = 2.0 * P * (1 + f * 0.35) * Q; key.castShadow = Q > 0; rimA.intensity = 1.3 * P * Q; rimB.intensity = 1.1 * P * Q; renderer.toneMappingExposure = 0.06 + 0.98 * P;
  beams.forEach(({ l, m }, i) => {
    const k = 1 - smooth(0, 1, show.flash), a = t * (0.35 + i * 0.07) + i * 2.1;
    l.target.position.set(show.center.x + Math.sin(a) * 4.5 * k, show.center.y, show.center.z + Math.cos(a * 1.3) * 2.2 * k);
    l.intensity = (2.6 + 5 * f) * P * show.beams; m.material.uniforms.uP.value = (0.26 + 0.4 * f) * P * show.beams; m.visible = show.beams > 0.01;
    m.quaternion.setFromUnitVectors(DOWN, tmp.copy(l.target.position).sub(l.position).normalize());
  });
  skyMat.uniforms.uT.value = t; skyMat.uniforms.uTint.value.lerp(show.tint, 1 - Math.exp(-dt * 2)); skyMat.uniforms.uPow.value = 0.25 + 0.75 * P; motes.material.uniforms.uT.value = t;
}

export function canvasTex(w, h, draw) { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; draw(cv.getContext("2d"), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// ── 딱 맞는 순간 터지는 빛가루 ──
const SP = 420, spP = new Float32Array(SP * 3), spC = new Float32Array(SP * 3), spV = Array.from({ length: SP }, () => V3(0, 0, 0)); let spL = 0;
const spG = new THREE.BufferGeometry(); spG.setAttribute("position", new THREE.BufferAttribute(spP, 3)); spG.setAttribute("color", new THREE.BufferAttribute(spC, 3));
const sparks = new THREE.Points(spG, new THREE.PointsMaterial({ size: 5, sizeAttenuation: false, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  map: canvasTex(32, 32, (g) => { const q = g.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, "#fff"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 32, 32); }) }));
sparks.frustumCulled = false; sparks.visible = false; scene.add(sparks);
const PAL = ["#ffc94a", "#ff70b0", "#7cc4ff", "#66e09a", "#c9a0ff"].map((x) => new THREE.Color(x));
export function burst(c, r) {
  spL = 1.7; sparks.visible = true; sparks.material.size = 5 * pr; show.flash = 1;
  for (let i = 0; i < SP; i++) {
    const d = V3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    d.clone().multiplyScalar(r * (0.8 + Math.random() * 0.4)).add(c).toArray(spP, i * 3); spV[i].copy(d).multiplyScalar(r * (0.2 + Math.random() * 0.7)); PAL[i % 5].toArray(spC, i * 3);
  }
  spG.attributes.color.needsUpdate = true;
}
export function sparkle(dt) {
  if (spL <= 0) { sparks.visible = false; return; }
  spL -= dt; sparks.material.opacity = clamp(spL / 1.2);
  for (let i = 0; i < SP; i++) { const v = spV[i]; v.multiplyScalar(1 - dt * 1.1); v.y -= dt * 0.8; spP[i * 3] += v.x * dt; spP[i * 3 + 1] += v.y * dt; spP[i * 3 + 2] += v.z * dt; }
  spG.attributes.position.needsUpdate = true;
}

// ── 카메라: 방위각 az, 높이각 el. 딱 맞는 방향에 가까울수록 멀리 물러나며 확대해(돌리 줌) 원근이 사라진다 ──
export const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
export const rig = { persp: false, az: 0, el: 0, size: 5, w: 12, zoom: 1, k: 1, fov: 46, hfov: 62, wide: 1, target: V3(0, 0, 0), elMin: -5, shift: [0, 0], lens: 0 };
export const dirOf = (az, el) => V3(Math.cos(el * D2R) * Math.sin(az * D2R), Math.sin(el * D2R), Math.cos(el * D2R) * Math.cos(az * D2R));
export function applyRig() {
  const W = innerWidth, H = innerHeight, c = camera, d = dirOf(rig.az, rig.el), uW = Math.max(220, W - Math.abs(rig.shift[0]) * 2), uH = Math.max(200, H - Math.abs(rig.shift[1]) * 2);
  let dist, half;                                                       // half = tan(세로 화각 / 2)
  if (rig.persp) { half = Math.max(Math.tan(rig.fov * D2R / 2) * H / uH, Math.tan(rig.hfov * D2R / 2) * H / uW) / rig.zoom; dist = rig.size * rig.k; }
  else { const h = Math.max(rig.size * H / uH, rig.w / 2 * H / uW) / rig.zoom, f = 0.1 * Math.pow(420, rig.wide); half = Math.tan(f * D2R / 2); dist = h / half; }   // 0.1° ↔ 42°
  rig.lens = 2 * Math.atan(half) / D2R;
  c.position.copy(rig.target).addScaledVector(d, dist); c.near = Math.max(0.1, dist - 45); c.far = dist + 60; c.aspect = W / H; c.fov = rig.lens;
  c.up.set(-Math.sin(rig.el * D2R) * Math.sin(rig.az * D2R), Math.cos(rig.el * D2R), -Math.sin(rig.el * D2R) * Math.cos(rig.az * D2R));
  c.lookAt(rig.target); c.setViewOffset(W, H, rig.shift[0], rig.shift[1], W, H); c.updateMatrixWorld();
}

// ── 글자 윤곽: 화면 글꼴을 크게 그려 등고선(마칭 스퀘어)으로 따 온다. 한글도 ♥ 도 된다. 높이 1, 가운데가 원점 ──
const FONT = '"Noto Sans KR", "Malgun Gothic", sans-serif';
function simplify(p, e) {
  const keep = new Uint8Array(p.length), h = p.length >> 1;
  const go = (a, b) => {
    let m = 0, k = -1; const [x1, y1] = p[a], [x2, y2] = p[b], L = Math.hypot(x2 - x1, y2 - y1) || 1e-9;
    for (let i = a + 1; i < b; i++) { const q = Math.abs((x2 - x1) * (y1 - p[i][1]) - (x1 - p[i][0]) * (y2 - y1)) / L; if (q > m) { m = q; k = i; } }
    if (m > e) { keep[k] = 1; go(a, k); go(k, b); }
  };
  keep[0] = keep[h] = keep[p.length - 1] = 1; go(0, h); go(h, p.length - 1); return p.filter((_, i) => keep[i]);
}
const inside = (x, y, l) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i].y > y) !== (l[j].y > y) && x < (l[j].x - l[i].x) * (y - l[i].y) / (l[j].y - l[i].y) + l[i].x) c = !c; return c; };
const cache = new Map();
export function glyph(ch, square = false) {
  const id = ch + square; if (cache.has(id)) return cache.get(id);
  const N = 400, cv = document.createElement("canvas"); cv.width = cv.height = N; const g = cv.getContext("2d", { willReadFrequently: true });
  if ("♥❤♡".includes(ch)) { g.moveTo(200, 300); g.bezierCurveTo(50, 200, 85, 100, 145, 100); g.bezierCurveTo(178, 100, 194, 124, 200, 148); g.bezierCurveTo(206, 124, 222, 100, 255, 100); g.bezierCurveTo(315, 100, 350, 200, 200, 300); g.fill(); }
  else { g.font = `900 220px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(ch, N / 2, N / 2); }
  const d = g.getImageData(0, 0, N, N).data, A = (x, y) => d[(y * N + x) * 4 + 3] - 127.5, next = new Map(), pt = new Map();
  const cross = (x, y, v) => { const k = (y * N + x) * 2 + v; if (!pt.has(k)) { const a = A(x, y), b = v ? A(x, y + 1) : A(x + 1, y), t = a / (a - b); pt.set(k, v ? [x, y + t] : [x + t, y]); } return k; };
  // 칸마다 네 귀퉁이(왼위 1, 오위 2, 오아래 4, 왼아래 8)의 안팎으로 선분을 정한다. 안쪽이 늘 같은 편
  const SEG = { 1: "LT", 2: "TR", 4: "RB", 8: "BL", 3: "LR", 6: "TB", 12: "RL", 9: "BT", 14: "TL", 13: "RT", 11: "BR", 7: "LB", 5: "LTRB", 10: "TRBL" };
  for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) {
    const s = SEG[(A(x, y) > 0) + 2 * (A(x + 1, y) > 0) + 4 * (A(x + 1, y + 1) > 0) + 8 * (A(x, y + 1) > 0)]; if (!s) continue;
    const e = (c) => (c === "T" ? cross(x, y, 0) : c === "B" ? cross(x, y + 1, 0) : c === "L" ? cross(x, y, 1) : cross(x + 1, y, 1)); for (let i = 0; i < s.length; i += 2) next.set(e(s[i]), e(s[i + 1]));
  }
  const loops = [];
  while (next.size) { const p = []; let k = next.keys().next().value; while (next.has(k)) { p.push(pt.get(k)); const n = next.get(k); next.delete(k); k = n; } if (p.length > 8) { p.push(p[0]); const q = simplify(p, 0.3); q.pop(); if (q.length > 2) loops.push(q); } }
  if (!loops.length) { cache.set(id, null); return null; }
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const l of loops) for (const [x, y] of l) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const h = y1 - y0, w = square ? 1 : Math.min(1.25, (x1 - x0) / h), P = loops.map((l) => l.map(([x, y]) => new THREE.Vector2(((x - x0) / (x1 - x0) - 0.5) * w, 0.5 - (y - y0) / h)));
  const ar = P.map((l) => THREE.ShapeUtils.area(l)), big = ar.reduce((m, a) => (Math.abs(a) > Math.abs(m) ? a : m), 0), outs = [];
  P.forEach((l, i) => { if (ar[i] * big > 0) outs.push({ s: new THREE.Shape(l), l, a: Math.abs(ar[i]) }); });
  P.forEach((l, i) => { if (ar[i] * big <= 0) { const o = outs.filter((q) => inside(l[0].x, l[0].y, q.l)).sort((a, b) => a.a - b.a)[0]; if (o) o.s.holes.push(new THREE.Path(l)); } });
  const out = { w, shapes: outs.map((o) => o.s), at: (x, y) => P.reduce((c, l) => c !== inside(x, y, l), false) }; cache.set(id, out); return out;
}
// 글자를 길게 뽑은 기둥, 그리고 기둥끼리의 교집합
const ev = new Evaluator(); ev.attributes = ["position", "normal"]; ev.useGroups = true;
export function pillar(g, len, sx, sy, m, mat) {
  const e = toCreasedNormals(new THREE.ExtrudeGeometry(g.shapes, { depth: len, bevelEnabled: false }), 0.5); e.translate(0, 0, -len / 2); e.scale(sx, sy, 1); e.applyMatrix4(m); e.clearGroups();
  const b = new Brush(e, mat); b.updateMatrixWorld(); return b;
}
export function meet(a, b) { const r = ev.evaluate(a, b, INTERSECTION); r.updateMatrixWorld(); return r; }
export const glossy = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, metalness: 0.12, clearcoat: 0.8, clearcoatRoughness: 0.2, envMapIntensity: 0.55, iridescence: 0.35, iridescenceIOR: 1.3, side: THREE.DoubleSide, ...o });
// 딱 맞는 방향에 가까울수록 면의 명암을 지워 글자 색을 고르게 한다
export const calm = (mats, w) => { for (const m of mats) { m.emissive.copy(m.color); m.emissiveIntensity = 0.62 * (1 - w); m.envMapIntensity = 0.1 + 0.45 * w; m.clearcoat = 0.8 * w; } };
export const glass = (o = {}) => new THREE.MeshPhysicalMaterial({ color: 0xbfd0ff, transparent: true, opacity: 0.13, roughness: 0.08, clearcoat: 1, envMapIntensity: 1.2, side: THREE.DoubleSide, depthWrite: false, ...o });
export function clearGroup(g) { g.traverse((o) => o.geometry?.dispose?.()); g.clear(); }

// ── 조절판 ──
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
let btnRow = null;
export const ui = {
  root: null,
  head(t) { btnRow = null; ui.root.appendChild(el("h2", "", t)); },
  slider(label, min, max, step, val, fmt, fn) {
    btnRow = null; const r = el("div", "row"), lb = el("label", "", `<span>${label}</span><b></b>`), inp = el("input");
    Object.assign(inp, { type: "range", min, max, step, value: val }); inp.setAttribute("aria-label", label); r.append(lb, inp); ui.root.appendChild(r);
    const sh = () => { lb.lastChild.textContent = fmt(+inp.value); }; inp.addEventListener("input", () => { sh(); fn(+inp.value); }); sh();
    return { get: () => +inp.value, set(v) { inp.value = v; sh(); } };
  },
  select(label, opts, val, fn) {
    btnRow = null; const r = el("div", "row"), s = el("select"); s.setAttribute("aria-label", label); r.appendChild(el("label", "", `<span>${label}</span>`));
    for (const [v, t] of opts) { const o = el("option", "", t); o.value = v; s.appendChild(o); }
    s.value = val; s.addEventListener("change", () => fn(s.value)); r.appendChild(s); ui.root.appendChild(r); return { get: () => s.value, set(v) { s.value = v; } };
  },
  text(label, val, max, fn) {
    btnRow = null; const r = el("div", "row"), s = el("input"); s.type = "text"; s.maxLength = max; s.value = val; s.setAttribute("aria-label", label);
    r.appendChild(el("label", "", `<span>${label}</span>`)); r.appendChild(s); ui.root.appendChild(r);
    let comp = false, t = 0; const go = () => { clearTimeout(t); t = setTimeout(() => fn(s.value), 450); };
    s.addEventListener("compositionstart", () => { comp = true; }); s.addEventListener("compositionend", () => { comp = false; go(); }); s.addEventListener("input", () => { if (!comp) go(); });
    return { get: () => s.value, set(v) { s.value = v; } };
  },
  button(label, fn, pri = false) {
    if (!btnRow) { btnRow = el("div", "btns"); ui.root.appendChild(btnRow); }
    const b = el("button", "b" + (pri ? " pri" : ""), label); b.addEventListener("click", () => fn(b)); btnRow.appendChild(b); return b;
  },
  br() { btnRow = null; },
  stat(label) { btnRow = null; const s = el("div", "stat", `<span>${label}</span><b>–</b>`); ui.root.appendChild(s); return (t) => { s.lastChild.textContent = t; }; },
  note(html) { btnRow = null; const n = el("p", "note", html); ui.root.appendChild(n); return n; },
};
