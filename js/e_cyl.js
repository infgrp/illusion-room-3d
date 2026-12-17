// 원기둥 거울 아나모포시스: 바닥에 일그러지게 그린 그림이 원기둥 거울 속에서 바른 그림이 된다(17세기 유럽, 니세롱 1663 등).
// 바닥 그림은 눈 자리 E 에서 거꾸로 계산한다: 바닥 점 F 마다 E 와 F 를 잇는 반사점 Q 를 원기둥 위에서 찾고, 눈이 Q 를 볼 때 화면의 자리에 놓일 그림의 색을 칠한다
import { THREE, V3, ui, D2R, dirOf, canvasTex } from "./core.js";
const RC = 0.45, HC = 1.5, RF = 2.7, EL = 36, SIZE = 6.6, TG = V3(0, 0.75, 0), N = 640;
const E = TG.clone().addScaledVector(dirOf(0, EL), SIZE);
const eye = new THREE.PerspectiveCamera(30, 1, 0.1, 50); eye.position.copy(E); eye.lookAt(TG); eye.updateMatrixWorld(); eye.updateProjectionMatrix();
let floorMat, cylU, word = "수학", mode = "face", box;
// 원기둥이 눈에 보이는 범위(화면 좌표). 그림을 이 네모에 맞춘다
function frame() {
  let x0 = 1, x1 = -1, y0 = 1, y1 = -1; const tE = Math.atan2(E.z, E.x), aE = Math.acos(RC / Math.hypot(E.x, E.z));
  for (let i = 0; i <= 64; i++) for (const y of [0, HC]) { const t = tE - aE + 2 * aE * i / 64, p = V3(RC * Math.cos(t), y, RC * Math.sin(t)).project(eye); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const mx = (x1 - x0) * 0.1, my = (y1 - y0) * 0.04; return { x0: x0 + mx, x1: x1 - mx, y0: y0 + my, y1: y1 - my };
}
const PIC = {
  face: (g, w, h) => { const r = w * 0.42, cy = h * 0.5; g.fillStyle = "#ffcf3a"; g.beginPath(); g.arc(w / 2, cy, r, 0, 7); g.fill(); g.lineWidth = w * 0.035; g.strokeStyle = "#5a3a10"; g.stroke(); g.fillStyle = "#3a2510"; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(w / 2 + s * r * 0.36, cy - r * 0.22, r * 0.1, r * 0.16, 0, 0, 7); g.fill(); } g.beginPath(); g.arc(w / 2, cy + r * 0.05, r * 0.55, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); g.fillStyle = "#ff8fa8"; for (const s of [-1, 1]) { g.beginPath(); g.arc(w / 2 + s * r * 0.62, cy + r * 0.2, r * 0.12, 0, 7); g.fill(); } },
  heart: (g, w, h) => { const s = w / 400, cx = w / 2, cy = h / 2 - 150 * s; g.save(); g.translate(cx - 200 * s, cy); g.scale(s, s); g.fillStyle = "#ff3f78"; g.beginPath(); g.moveTo(200, 300); g.bezierCurveTo(30, 190, 60, 40, 145, 40); g.bezierCurveTo(178, 40, 194, 64, 200, 90); g.bezierCurveTo(206, 64, 222, 40, 255, 40); g.bezierCurveTo(340, 40, 370, 190, 200, 300); g.fill(); g.restore(); },
  word: (g, w, h) => { const ch = [...word].slice(0, 4), n = Math.max(1, ch.length), fs = Math.min(w * 0.8, h * 0.86 / n); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#ff4f8b"); gr.addColorStop(1, "#2f7fe0"); g.fillStyle = gr; g.font = `900 ${fs}px "Noto Sans KR", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; ch.forEach((c, i) => g.fillText(c, w / 2, h / 2 + (i - (n - 1) / 2) * fs * 1.02)); },
};
function bake() {
  box = frame(); const PW = 300, PH = Math.round(PW * (box.y1 - box.y0) / (box.x1 - box.x0));
  const pc = document.createElement("canvas"); pc.width = PW; pc.height = PH; const pg = pc.getContext("2d", { willReadFrequently: true });
  pg.fillStyle = "#fbf7ec"; pg.fillRect(0, 0, PW, PH); pg.strokeStyle = "#b9c7e6"; pg.lineWidth = 2; const st = PW / 6;
  for (let x = st / 2; x < PW; x += st) { pg.beginPath(); pg.moveTo(x, 0); pg.lineTo(x, PH); pg.stroke(); } for (let y = PH / 2 % st; y < PH; y += st) { pg.beginPath(); pg.moveTo(0, y); pg.lineTo(PW, y); pg.stroke(); }
  pg.lineWidth = 6; pg.strokeStyle = "#6a7fb8"; pg.strokeRect(3, 3, PW - 6, PH - 6); PIC[mode](pg, PW, PH);
  const pd = pg.getImageData(0, 0, PW, PH).data, img = new ImageData(N, N), o = img.data, q = V3(0, 0, 0);
  const Ex = E.x, Ez = E.z, tE = Math.atan2(Ez, Ex), aE = Math.acos(RC / Math.hypot(Ex, Ez));
  const g = (t, Fx, Fz) => {                                            // 반사 조건: 법선과 두 방향이 이루는 각이 같고 반대쪽
    const c = Math.cos(t), s = Math.sin(t), Qx = RC * c, Qz = RC * s; let ax = Ex - Qx, az = Ez - Qz, bx = Fx - Qx, bz = Fz - Qz; const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    return (c * az - s * ax) / la + (c * bz - s * bx) / lb;
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = (j * N + i) * 4, Fx = ((i + 0.5) / N * 2 - 1) * RF, Fz = ((j + 0.5) / N * 2 - 1) * RF, rF = Math.hypot(Fx, Fz);
    o[k] = 236; o[k + 1] = 228; o[k + 2] = 210; o[k + 3] = 255; if (rF <= RC * 1.001 || rF > RF) continue;
    let d = Math.atan2(Fz, Fx) - tE; d = Math.atan2(Math.sin(d), Math.cos(d)); const aF = Math.acos(RC / rF), lo0 = Math.max(-aE, d - aF), hi0 = Math.min(aE, d + aF);
    if (lo0 >= hi0) continue; let lo = tE + lo0 + 1e-9, hi = tE + hi0 - 1e-9, glo = g(lo, Fx, Fz); if (glo * g(hi, Fx, Fz) > 0) continue;
    for (let it = 0; it < 34; it++) { const m = (lo + hi) / 2, gm = g(m, Fx, Fz); if (gm * glo > 0) { lo = m; glo = gm; } else hi = m; }
    const t = (lo + hi) / 2, Qx = RC * Math.cos(t), Qz = RC * Math.sin(t), d1 = Math.hypot(Ex - Qx, Ez - Qz), d2 = Math.hypot(Fx - Qx, Fz - Qz), Qy = E.y * d2 / (d1 + d2);   // 높이는 수평 거리에 비례해 줄어든다
    if (Qy < 0 || Qy > HC) continue;
    q.set(Qx, Qy, Qz).project(eye); const u = (q.x - box.x0) / (box.x1 - box.x0), v = (q.y - box.y0) / (box.y1 - box.y0);
    if (u < 0 || u > 1 || v < 0 || v > 1) continue;
    const pk = (Math.min(PH - 1, Math.floor((1 - v) * PH)) * PW + Math.min(PW - 1, Math.floor(u * PW))) * 4; o[k] = pd[pk]; o[k + 1] = pd[pk + 1]; o[k + 2] = pd[pk + 2];
  }
  floorMat.map?.dispose(); floorMat.map = canvasTex(N, N, (c) => c.putImageData(img, 0, 0)); floorMat.needsUpdate = true; cylU.uTex.value = floorMat.map;
}
export default {
  id: "cyl", name: "원기둥 거울 그림", icon: "🥫", color: "#ffd56b", short: "바닥의 일그러진 그림이 거울 기둥 속에서 바로 선다", how: "그림을 고르고 딱 맞는 자리를 찾아봐요", tint: 0x806020,
  cam: { persp: true, size: SIZE, fov: 46, hfov: 58, target: TG.toArray(), elMin: 2 }, floorY: 0, beams: 0.3, stay: 4.5, travel: 4.5,
  views: [{ n: "딱 맞는 자리", az: 0, el: EL }, { n: "바닥 그림", az: 0, el: 88, secret: true, k: 1.1 }, { n: "옆에서", az: 75, el: 22, secret: true }],
  steps: [
    { t: "거울 속의 그림", v: 0, h: "바닥에는 알아볼 수 없게 휘어진 무늬뿐인데, 가운데 <b>원기둥 거울</b>에는 반듯한 그림이 비칩니다. 바둑판 눈금까지 곧게 펴져 보입니다." },
    { t: "바닥을 내려다보면", v: 1, h: "위에서 보면 그림은 거울을 둘러싼 <b>부채꼴</b>로 늘어나 있습니다. 거울에 비친 그림의 위쪽이 바닥에서는 바깥쪽, 아래쪽이 거울 가까이에 있습니다." },
    { t: "반사의 법칙으로 거꾸로", v: 0, h: "바닥의 점 $F$ 마다 원기둥 위의 반사점 $Q$ 를 찾습니다. 원기둥의 법선은 수평이므로 위에서 본 평면에서 <b>입사각 = 반사각</b>이 되는 $Q$ 를 원 위에서 찾고(이분법), 높이는 수평 거리에 비례해<div class='eq'>$y_Q=y_E\\,\\dfrac{|QF|}{|EQ|+|QF|}$</div>입니다. 눈이 $Q$ 를 보는 화면 자리의 그림 색을 $F$ 에 칠하면 됩니다." },
    { t: "옛날의 비밀 그림", v: 2, h: "17세기 유럽에서는 이런 그림으로 몰래 초상화나 풍자를 숨겼습니다. 프랑스의 수도사 장프랑수아 니세롱이 1663년에 원기둥 거울 그림을 그리는 방법을 기하학으로 설명했습니다. 이 원기둥 거울은 반사를 실제로 계산해 그립니다. 자리를 옮기면 그림이 어떻게 무너지는지 보세요." },
  ],
  init(g) {
    floorMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const fl = new THREE.Mesh(new THREE.CircleGeometry(RF, 128), floorMat); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.004; g.add(fl);
    cylU = { uTex: { value: null }, uRF: { value: RF } };
    const cm = new THREE.ShaderMaterial({
      uniforms: cylU,
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform sampler2D uTex; uniform float uRF; varying vec3 vW;
        void main(){
          vec3 V = normalize(vW - cameraPosition), n = normalize(vec3(vW.x, 0.0, vW.z)), r = reflect(V, n), c;
          if (r.y < -1e-4) { vec3 F = vW - r * (vW.y / r.y); c = length(F.xz) < uRF ? texture2D(uTex, vec2(F.x / uRF * 0.5 + 0.5, -F.z / uRF * 0.5 + 0.5)).rgb : vec3(0.05, 0.06, 0.13); }
          else c = mix(vec3(0.10, 0.08, 0.22), vec3(0.02, 0.02, 0.07), clamp(r.y * 2.0, 0.0, 1.0));
          c = c * 0.93 + vec3(1.0, 0.95, 0.85) * pow(max(dot(r, normalize(vec3(-0.4, 0.8, 0.45))), 0.0), 90.0) * 0.8;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(RC, RC, HC, 128, 1, true), cm); cyl.position.y = HC / 2; g.add(cyl);
    const cap = new THREE.Mesh(new THREE.CircleGeometry(RC, 64), new THREE.MeshStandardMaterial({ color: 0x9aa0b8, metalness: 0.8, roughness: 0.3 })); cap.rotation.x = -Math.PI / 2; cap.position.y = HC; g.add(cap);
    const sel = ui.select("그림", [["face", "웃는 얼굴"], ["heart", "하트"], ["word", "내가 쓴 글"]], mode, (v) => { mode = v; bake(); });
    ui.text("내가 쓴 글 (네 글자까지, 세로로)", word, 4, (v) => { word = v || "♥"; mode = "word"; sel.set(mode); bake(); });
    bake();
  },
};
