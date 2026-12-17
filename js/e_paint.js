// 한 점에서만 완성되는 그림: 눈 자리에서 그림을 방에 비춰, 빛이 닿은 곳에 그대로 칠한다
import { THREE, V3, ui, canvasTex, renderer } from "./core.js";
const E = V3(0, 2.3, 9), FOV = 32, eye = new THREE.PerspectiveCamera(FOV, 1, 1, 40); eye.position.copy(E); eye.updateMatrixWorld();
const U = { uPV: { value: new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse) }, uTex: { value: null }, uD: { value: null }, uE: { value: E }, uOn: { value: 0 } };
const draw = {
  ring: (g) => { const c = ["#ff4f8b", "#ffc23d", "#36c5f0", "#ff4f8b", "#ffc23d"]; [490, 400, 310, 220, 130].forEach((r, i) => { g.strokeStyle = c[i]; g.lineWidth = 50; g.beginPath(); g.arc(512, 512, r - 10, 0, 7); g.stroke(); }); g.fillStyle = "#fff"; g.beginPath(); g.arc(512, 512, 55, 0, 7); g.fill(); },
  word: (g, t) => { const gr = g.createLinearGradient(0, 200, 1024, 820); gr.addColorStop(0, "#ffd24a"); gr.addColorStop(0.5, "#ff5f9e"); gr.addColorStop(1, "#58b8ff"); g.fillStyle = gr; const n = [...t].length; let s = n > 2 ? 900 / n : 470; g.font = `900 ${s}px "Noto Sans KR", sans-serif`; const w = g.measureText(t).width; if (w > 980) { s *= 980 / w; g.font = `900 ${s}px "Noto Sans KR", sans-serif`; } g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, 512, 530); g.lineWidth = 26; g.strokeStyle = gr; g.beginPath(); g.arc(512, 512, 490, 0, 7); g.stroke(); },
  star: (g) => { for (const [r, c] of [[495, "#ffc23d"], [330, "#ff4f8b"], [180, "#36c5f0"]]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; g.lineTo(512 + q * Math.cos(a), 512 + q * Math.sin(a)); } g.fill(); } },
};
let G, word = "착시", mode = "ring", rays, baked = false, rayOn = false, stepRay = false;
function paint() { U.uTex.value?.dispose(); U.uTex.value = canvasTex(1024, 1024, (g) => draw[mode](g, word)); U.uTex.value.generateMipmaps = true; }
function mat(c) {
  const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, envMapIntensity: 0.3 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW, vWN;").replace("#include <project_vertex>", "#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = mat3(modelMatrix) * objectNormal;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW, vWN; uniform mat4 uPV; uniform sampler2D uTex, uD; uniform vec3 uE; uniform float uOn;").replace("#include <color_fragment>", `#include <color_fragment>
      vec4 pq = uPV * vec4(vW, 1.0); vec3 pp = pq.xyz / pq.w * 0.5 + 0.5; vec4 pt = texture2D(uTex, pp.xy); float pk = pt.a * uOn;
      if (pq.w < 0.0 || pp.x < 0.0 || pp.x > 1.0 || pp.y < 0.0 || pp.y > 1.0 || dot(vWN, uE - vW) < 0.0 || texture2D(uD, pp.xy).r < pp.z - 0.0012) pk = 0.0;
      diffuseColor.rgb = mix(diffuseColor.rgb, pt.rgb, pk);`).replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += pt.rgb * pk * 0.55;");
  }; return m;
}
function bake() {                                                       // 눈에서 가장 먼저 닿는 깊이를 재어 가려진 곳은 칠하지 않는다
  const rt = new THREE.WebGLRenderTarget(2048, 2048); rt.depthTexture = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType); const vis = rays.visible; rays.visible = false; U.uD.value = null; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(G, eye); renderer.setRenderTarget(null); rays.visible = vis; U.uD.value = rt.depthTexture; U.uOn.value = 1; baked = true;
}
export default {
  id: "paint", name: "한 점에서만 보이는 그림", icon: "🎯", color: "#c9a0ff", short: "흩어진 물감 조각이 한 점에서 그림으로", how: "그림이 완성되는 자리를 찾아보세요", tint: 0x5030a0,
  cam: { persp: true, size: 9, fov: 37, hfov: 48, target: [0, 2.3, 0], elMin: -8 }, noStage: true, beams: 0.5, stay: 3.5, travel: 5, first: 1,
  views: [{ n: "완성되는 자리", az: 0, el: 0 }, { n: "흩어진 조각", az: 42, el: 20, secret: true, k: 1.15 }, { n: "반대쪽", az: -55, el: 34, secret: true, k: 1.25 }],
  steps: [
    { t: "조각난 그림", v: 1, h: "기둥과 벽, 바닥에 물감 조각이 아무렇게나 흩어져 있습니다. <b>완성되는 자리</b>로 가면 모든 조각이 갑자기 한 장의 그림이 됩니다." },
    { t: "눈에서 쏜 빛", v: 2, act: "ray", h: "눈의 자리에 프로젝터를 놓고 그림을 비춘 뒤 <b>빛이 닿은 곳을 그대로 칠하면</b> 됩니다. 노란 선이 눈에서 그림 테두리를 지나 방에 닿는 빛입니다." },
    { t: "닮음과 중심 사영", v: 1, h: "눈을 원점으로 놓으면 점 $(x,y,z)$ 는 화면의<div class='eq'>$\\left(\\dfrac{x}{z},\\ \\dfrac{y}{z}\\right)$</div>에 보입니다. 한 직선 위의 점은 이 값이 모두 같으므로, 가까운 기둥의 작은 조각과 먼 벽의 큰 조각이 <b>이어져</b> 보입니다." },
    { t: "거리의 착시 그림", v: 0, h: "스위스 화가 펠리체 바리니의 작품과 길바닥의 입체 그림, 축구장 골대 옆의 납작한 광고판이 모두 이 원리입니다. 자리를 조금만 벗어나도 그림이 깨집니다." },
  ],
  init(g) {
    G = g; const wall = mat(0x4c5080), pil = mat(0x7a7fae), fl = mat(0x33375c), pl = (w, h, m, p, ry, rx = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(...p); o.rotation.set(rx, ry, 0); o.receiveShadow = true; g.add(o); };
    pl(12, 6, wall, [0, 3, -5], 0); pl(9, 6, wall, [-6, 3, -0.5], Math.PI / 2); pl(9, 6, wall, [6, 3, -0.5], -Math.PI / 2); pl(12, 9, fl, [0, 0, -0.5], 0, -Math.PI / 2);
    for (const [x, z, w, h, d, r] of [[-2.1, 1.6, 0.7, 4.6, 0.7, 0.3], [1.3, 2.6, 0.55, 3.3, 0.55, -0.4], [2.7, -0.6, 1.1, 5.2, 1.1, 0.5], [-0.5, -1.6, 1.3, 2.4, 1.3, 0.7], [-3.6, -2.4, 1.2, 5.4, 1.2, 0.2], [0.9, -3.4, 0.8, 6, 0.8, 0.3]]) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pil); o.position.set(x, h / 2, z); o.rotation.y = r; o.castShadow = o.receiveShadow = true; g.add(o); }
    rays = new THREE.Group(); g.add(rays); const eb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 16), new THREE.MeshBasicMaterial({ color: 0xff6b6b })); eb.position.copy(E); rays.add(eb); const rc = new THREE.Raycaster(), hits = g.children.filter((o) => o.isMesh), P = [], Q = []; g.updateMatrixWorld(true);
    for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; rc.setFromCamera(new THREE.Vector2(Math.cos(a) * 0.94, Math.sin(a) * 0.94), eye); const h = rc.intersectObjects(hits, false)[0]; if (h) { P.push(E, h.point); Q.push(h.point); } }
    rays.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.55 })));
    const sel = ui.select("그림", [["ring", "과녁 동심원"], ["star", "별"], ["word", "내가 쓴 글"]], mode, (v) => { mode = v; paint(); }); ui.text("내가 쓴 글", word, 6, (v) => { word = v || "♥"; mode = "word"; sel.set(mode); paint(); }); ui.button("눈에서 쏜 빛", (b) => { rayOn = !rayOn; b.classList.toggle("on", rayOn); }); paint();
  },
  step(s) { stepRay = s?.act === "ray"; },
  frame(dt, t, rig) { if (!baked) bake(); rays.visible = (rayOn || stepRay) && (rig.k > 1.05 || Math.abs(rig.az) > 8); },
};
