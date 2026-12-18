// 어느 쪽으로 돌까: 세로축으로 도는 점 구름을 정면에서(거의 정사영으로) 보면 도는 방향을 알 수 없다. 월랙·오코넬(1953)의 운동 깊이 효과
// 정사영에서 깊이 z 를 −z 로, 회전각 θ 를 −θ 로 함께 바꾸면 화면 위 x 좌표 x cosθ + z sinθ 가 모든 순간 똑같다
import { THREE, V3, ui, renderer } from "./core.js";
const Y0 = 1.6, R = 1.15, N = 900;
const U = { uSize: { value: 7 }, uCol: { value: 0 }, uDepth: { value: 0 }, uR: { value: R } };
let pts, spin, shape = "cyl", dir = 1, colT = 0, depT = 0, ang = 0, speed = 0.7;
const SHAPES = {
  cyl: ["원기둥 겉면", (k) => { const a = Math.random() * 2 * Math.PI; return [R * Math.cos(a), (Math.random() - 0.5) * 2.3, R * Math.sin(a)]; }],
  ball: ["공 겉면", () => { const z = Math.random() * 2 - 1, a = Math.random() * 2 * Math.PI, s = Math.sqrt(1 - z * z); return [R * s * Math.cos(a), R * z, R * s * Math.sin(a)]; }],
  cube: ["정육면체 모서리", (k) => { const e = k % 12, t = Math.random() * 2 - 1, c = 0.85, ax = Math.floor(e / 4), s1 = e & 1 ? c : -c, s2 = e & 2 ? c : -c; return ax === 0 ? [t * c, s1, s2] : ax === 1 ? [s1, t * c, s2] : [s1, s2, t * c]; }],
};
const mat = new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false,
  vertexShader: `uniform float uSize, uDepth, uR; varying float vZ;
    void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vec4 c = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vZ = (w.z - c.z) / uR;
      gl_PointSize = uSize * (1.0 + uDepth * 0.45 * vZ); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform float uCol; varying float vZ;
    void main(){ if (length(gl_PointCoord - 0.5) > 0.5) discard; vec3 c = mix(vec3(1.0, 0.93, 0.78), vZ > 0.0 ? vec3(1.0, 0.35, 0.3) : vec3(0.3, 0.6, 1.0), uCol); gl_FragColor = vec4(c, 1.0); }`,
});
function build() {
  const p = new Float32Array(N * 3); for (let k = 0; k < N; k++) p.set(SHAPES[shape][1](k), k * 3);
  pts.geometry.dispose(); pts.geometry = new THREE.BufferGeometry(); pts.geometry.setAttribute("position", new THREE.BufferAttribute(p, 3));
}
export default {
  id: "kinetic", name: "어느 쪽으로 돌까", icon: "🌀", color: "#a8d8ff", short: "도는 점 구름의 방향이 저절로 뒤바뀐다", how: "정면에서 한동안 바라보세요", tint: 0x284870,
  cam: { size: 2.0, w: 5.2, target: [0, Y0, 0] }, floorY: 0, beams: 0.2, stay: 6, travel: 4,
  views: [{ n: "정면", az: 0, el: 0 }, { n: "위에서", az: 0, el: 84, secret: true }, { n: "비스듬히", az: 35, el: 28, secret: true }],
  steps: [
    { t: "도는 점 구름", v: 0, act: "plain", h: "점 구름이 세로축을 따라 돌고 있습니다. 앞의 점들은 <b>오른쪽으로</b> 가나요, <b>왼쪽으로</b> 가나요? 한동안 바라보면 저절로 방향이 뒤바뀌기도 합니다." },
    { t: "위에서 보면", v: 1, act: "plain", h: "위에서 보면 진짜 방향이 보입니다. 지금은 <b>위에서 볼 때 시계 반대 방향</b>으로 돕니다. ‘방향 바꾸기’를 누르면 반대로 돕니다." },
    { t: "앞과 뒤에 색칠", v: 0, act: "color", h: "카메라 쪽 절반을 <b>빨강</b>, 먼 쪽 절반을 <b>파랑</b>으로 칠했습니다. 이제 빨간 점이 가는 쪽이 앞면이 가는 쪽이라 방향이 하나로 정해집니다." },
    { t: "왜 모를까?", v: 0, act: "plain", h: `점 $(x,y,z)$ 가 세로축으로 $\\theta$ 만큼 돌면, 정사영 화면 위의 가로 좌표는<div class='eq'>$x'=x\\cos\\theta+z\\sin\\theta$</div>입니다. $z\\to-z$, $\\theta\\to-\\theta$ 를 함께 하면 $x\\cos\\theta+z\\sin\\theta$ 가 모든 순간 그대로이므로, 앞뒤를 뒤집은 물체가 반대로 도는 장면과 <b>화면이 똑같습니다</b>. ‘볼록일까 오목일까’ 방의 $h\\to-h$ 와 같은 뒤집기입니다.` },
    { t: "깊이 단서를 넣으면", v: 0, act: "depth", h: "가까운 점을 조금 크게, 먼 점을 조금 작게 그리면(원근의 단서) 모호함이 사라집니다. 큰 점이 가는 쪽이 앞입니다. 월랙과 오코넬이 1953년에 그림자로 보인 ‘운동 깊이 효과’가 바로 이 장면입니다." },
  ],
  init(g) {
    spin = new THREE.Group(); spin.position.set(0, Y0, 0); g.add(spin); pts = new THREE.Points(new THREE.BufferGeometry(), mat); pts.frustumCulled = false; spin.add(pts); build();
    ui.select("모양", Object.entries(SHAPES).map(([k, [n]]) => [k, n]), shape, (v) => { shape = v; build(); });
    ui.slider("도는 빠르기", 0, 1.5, 0.05, speed, (x) => `${x.toFixed(2)} rad/s`, (x) => { speed = x; });
    ui.button("방향 바꾸기", () => { dir = -dir; });
    ui.button("앞뒤 색칠", (b) => { colT = 1 - colT; b.classList.toggle("on", !!colT); });
    ui.button("깊이 단서", (b) => { depT = 1 - depT; b.classList.toggle("on", !!depT); });
    ui.note("점은 크기와 밝기가 모두 같아, 깊이를 알려 주는 것은 움직임뿐입니다.");
  },
  step(s) { if (!s) return; colT = s.act === "color" ? 1 : 0; depT = s.act === "depth" ? 1 : 0; },
  frame(dt) {
    ang += dir * speed * dt; spin.rotation.y = ang;
    U.uCol.value += (colT - U.uCol.value) * (1 - Math.exp(-dt * 4)); U.uDepth.value += (depT - U.uDepth.value) * (1 - Math.exp(-dt * 3));
    U.uSize.value = 4.2 * renderer.getPixelRatio();
  },
};
