// 디지털 해시계: 두꺼운 판에 가는 통로를 부챗살처럼 뚫어, 햇빛이 지나간 점들이 바닥에 지금 시각을 숫자로 쓴다 (Mojoptix, 2015)
// 통로 하나는 한 시각의 해 방향만 향한다. 폭 w, 판 두께 T 일 때 w/T = tan 5° 로 잡으면 20분(해가 5° 도는 시간) 뒤에는 빛이 완전히 막힌다
import { THREE, V3, D2R, ui, canvasTex } from "./core.js";
const NX = 25, NY = 7, NS = 19, P = 0.13, T = 0.6, Y1 = 1.3, AP = T * Math.tan(5 * D2R) / 2;   // AP: 통로 폭의 절반
const SW = NX * P + 0.5, SD = NY * P + 0.36, T0 = 600, STEP = 20, NOON = 840;                                // 판 크기, 첫 시각 10:00, 20분 간격
const FONT = { 0: "01110 10001 10011 10101 11001 10001 01110", 1: "00100 01100 00100 00100 00100 00100 01110", 2: "01110 10001 00001 00010 00100 01000 11111", 3: "11110 00001 00001 01110 00001 00001 11110", 4: "00010 00110 01010 10010 11111 00010 00010", 5: "11111 10000 11110 00001 00001 10001 01110", 6: "00110 01000 10000 11110 10001 10001 01110", 7: "11111 00001 00010 00100 01000 01000 01000", 8: "01110 10001 10001 01110 10001 10001 01110", 9: "01110 10001 10001 01111 00001 00010 01100" };
const hhmm = (m) => `${Math.floor(m / 60)}:${String(Math.round(m) % 60).padStart(2, "0")}`;
// 시각 k 에 (열 i, 행 j) 점이 켜지는가. 숫자 4개(5×7)와 가운데 쌍점: 열 0–4, 6–10, 12(쌍점), 14–18, 20–24
function lit(k, i, j) {
  const s = hhmm(T0 + k * STEP).padStart(5, "0"), col = [0, 6, -1, 14, 20];
  if (i === 12) return j === 2 || j === 4;
  for (let d = 0; d < 5; d++) { if (d === 2) continue; const c = i - col[d]; if (c >= 0 && c < 5) return (d === 0 && s[0] === "0") ? false : FONT[s[d]].split(" ")[j][c] === "1"; }
  return false;
}
const data = new Uint8Array(NS * NX * NY);
for (let k = 0; k < NS; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) data[(j * NX + i) * NS + k] = lit(k, i, j) ? 255 : 0;
const map = new THREE.DataTexture(data, NS, NX * NY, THREE.RedFormat); map.needsUpdate = true;
const px = (i) => (i - (NX - 1) / 2) * P, pz = (j) => (j - (NY - 1) / 2) * P;   // 행 0(숫자의 윗줄)이 관객에게서 먼 쪽(−z)
const f = (x) => x.toFixed(5);
const U = { uTan: { value: 0 }, uSlot: { value: 0 }, uDay: { value: 1 }, uMap: { value: map } };
// 바닥: 판의 그림자 안에서, 지금 해 방향과 맞는 통로를 지난 빛만 밝다
const ground = new THREE.ShaderMaterial({
  uniforms: U, transparent: true,
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform float uTan, uSlot, uDay; uniform sampler2D uMap; varying vec3 vW;
    float cell(float idx, float k){ if (k < 0.0 || k > ${f(NS - 1)}) return 0.0; return texture2D(uMap, vec2((k + 0.5) / ${f(NS)}, (idx + 0.5) / ${f(NX * NY)})).r; }
    void main(){
      vec2 g = vW.xz; float e = 0.012;
      float a = g.y + ${f(Y1)} * uTan, b = g.y + ${f(Y1 + T)} * uTan, lo = min(a, b), hi = max(a, b);
      float sh = smoothstep(${f(-SD / 2)} - e, ${f(-SD / 2)} + e, hi) * (1.0 - smoothstep(${f(SD / 2)} - e, ${f(SD / 2)} + e, lo)) * (1.0 - smoothstep(${f(SW / 2)} - e, ${f(SW / 2)} + e, abs(g.x)));
      vec2 c = vec2(g.x, b) / ${f(P)} + vec2(${f(NX / 2)}, ${f(NY / 2)}), id = floor(c), q = (fract(c) - 0.5) * ${f(P)};   // 판 윗면의 들어가는 구멍
      float ap = (1.0 - smoothstep(${f(AP * 0.75)}, ${f(AP * 1.35)}, abs(q.x))) * (1.0 - smoothstep(${f(AP * 0.75)}, ${f(AP * 1.35)}, abs(q.y)));
      float on = 0.0;
      if (id.x >= 0.0 && id.x < ${f(NX)} && id.y >= 0.0 && id.y < ${f(NY)}) { float idx = id.y * ${f(NX)} + id.x, k = floor(uSlot), fr = uSlot - k; on = cell(idx, k) * (1.0 - fr) + cell(idx, k + 1.0) * fr; }
      float L = mix(1.0, ap * on, sh);
      vec3 col = vec3(0.46, 0.40, 0.32) * (0.10 + 0.72 * L * uDay) + vec3(1.0, 0.80, 0.42) * ap * on * sh * 0.9 * uDay;
      float fade = 1.0 - smoothstep(4.4, 6.0, length(vec2(g.x * 0.85, g.y - 1.1)));
      gl_FragColor = vec4(col, fade);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
let mins = 720, minsT = 720, play = false, inside = false, slab, fan, rays, sun, halo, sunLight, sl, stat, slabMats;
// 해는 1시간에 15° 돈다. 판을 기울여 놓은 셈으로, 해가 판 바로 위에 오는 때를 14시로 잡았다.
// 그러면 10시~16시 내내 빛이 판 뒤쪽 위에서 들어와, 숫자가 판 밑이 아니라 판 앞 바닥에 찍힌다(판에 가리지 않는다)
const angOf = (m) => Math.max(-78, Math.min(78, (m - NOON) / 4)), tanOf = (m) => Math.tan(angOf(m) * D2R);
function setInside(v) { inside = v; for (const m of slabMats) { m.transparent = v; m.opacity = v ? 0.16 : 1; m.depthWrite = !v; m.needsUpdate = true; } fan.visible = v; }
export default {
  id: "sundial", name: "디지털 해시계", icon: "🕰️", color: "#ffd27a", short: "그림자가 지금 시각을 숫자로 쓴다", how: "시각을 바꿔 보세요", tint: 0x7a5a20,
  cam: { size: 3.0, w: 8.6, target: [0, 0.75, 0.9] }, floorY: -0.03, beams: 0, wide: 1, noBadge: true, stay: 7, travel: 4,
  views: [{ n: "앞에서 읽기", az: 0, el: 30 }, { n: "비스듬히", az: -34, el: 26 }, { n: "옆에서 속 보기", az: 90, el: 5, zoom: 1.7, c: [0, 1.5, -0.25], secret: true, skip: true }],
  steps: [
    { t: "그림자가 쓴 숫자", v: 0, act: 720, h: "공중에 뜬 두꺼운 판이 햇빛을 가려 바닥에 그림자가 생겼습니다. 그런데 그림자 안에 밝은 점들이 <b>12:00</b>이라고 쓰여 있습니다. 전기도, 움직이는 부품도 없습니다." },
    { t: "20분마다 바뀐다", v: 0, act: "play", h: "해가 움직이면 숫자가 <b>20분마다</b> 다음 시각으로 바뀝니다. 10:00부터 16:00까지 열아홉 가지를 씁니다. 그사이에는 앞 숫자가 흐려지면서 다음 숫자가 떠오릅니다. 오른쪽 위 슬라이더로 시각을 직접 옮겨 보세요." },
    { t: "판 속의 부챗살", v: 2, act: "in", h: "판을 투명하게 하고 옆에서 봅니다. 윗면의 구멍 하나에서 가는 통로가 <b>부챗살처럼</b> 여러 방향으로 뚫려 있습니다. 통로 하나는 한 시각의 해 방향만 향합니다. 그 시각의 숫자에 그 점이 필요할 때만 통로를 뚫어 두었습니다." },
    { t: "왜 그 시각에만?", v: 2, act: "in", h: `통로의 폭을 $w$, 판의 두께를 $T$ 라 하면 빛이 통로를 지날 수 있는 방향은 통로 방향에서 약 $\\tan^{-1}(w/T)$ 안쪽뿐입니다. 해는 하루 $360°$ 를 도니 1시간에 $15°$, <b>20분에 $5°$</b> 움직입니다. 그래서<div class='eq'>$\\dfrac{w}{T}=\\tan 5°\\approx 0.087$</div>로 만들면 20분 뒤에는 그 통로가 완전히 막히고 옆 통로가 열립니다. 이 판은 두께가 통로 폭의 11.4배입니다.` },
    { t: "진짜로 만들 수 있다", v: 1, act: 860, h: "프랑스의 Mojoptix 가 2015년에 3D 프린터로 만들어 공개한 해시계입니다. 가는 통로 수백 개가 서로 엇갈려 지나가서 깎거나 틀에 부어서는 만들 수 없고, 한 층씩 쌓는 3D 프린터로만 만들 수 있습니다. 실제로는 판의 긴 축을 지구 자전축과 나란히(북극성 쪽으로) 기울여 놓습니다. 그래야 해가 그 축 둘레를 1시간에 $15°$ 씩 고르게 돕니다." },
  ],
  init(g) {
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), ground); gp.position.set(0, 0, 1.1); g.add(gp);
    // 판: 윗면에 구멍 무늬(한 번이라도 켜지는 점)
    const top = canvasTex(NX * 40 + 154, NY * 40 + 110, (c, w, h) => {
      c.fillStyle = "#efe7d8"; c.fillRect(0, 0, w, h); c.fillStyle = "#1a1410";
      const s = w / SW; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { let any = false; for (let k = 0; k < NS; k++) any = any || lit(k, i, j); if (any) c.fillRect(w / 2 + (px(i) - AP) * s, h / 2 + (pz(j) - AP) * s, 2 * AP * s, 2 * AP * s); }
    });
    const mk = (o) => new THREE.MeshStandardMaterial({ color: 0xefe7d8, roughness: 0.55, ...o }), side = mk();
    slabMats = [side, side, mk({ map: top, color: 0xffffff }), side, side, side];
    slab = new THREE.Mesh(new THREE.BoxGeometry(SW, T, SD), slabMats); slab.position.set(0, Y1 + T / 2, 0); g.add(slab);
    const leg = new THREE.MeshStandardMaterial({ color: 0x6b5a48, roughness: 0.7 });
    // 받침 기둥은 뒤쪽 모서리에 가늘게: 앞이나 옆에서 볼 때 숫자와 통로를 가리지 않는다
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, Y1, 16), leg); m.position.set(s * (SW / 2 - 0.12), Y1 / 2, -SD / 2 + 0.08); g.add(m); }
    // 판 속의 모든 통로(속 보기에서만)
    const fp = [];
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) for (let k = 0; k < NS; k++) if (lit(k, i, j)) fp.push(px(i), Y1 + T, pz(j), px(i), Y1, pz(j) - T * tanOf(T0 + k * STEP));
    const fg = new THREE.BufferGeometry(); fg.setAttribute("position", new THREE.Float32BufferAttribute(fp, 3));
    fan = new THREE.LineSegments(fg, new THREE.LineBasicMaterial({ color: 0x9ab8ff, transparent: true, opacity: 0.16, depthWrite: false })); fan.visible = false; g.add(fan);
    // 지금 통로를 지나는 빛줄기: 윗구멍 → 바닥
    const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NX * NY * 6), 3)); rg.setAttribute("color", new THREE.BufferAttribute(new Float32Array(NX * NY * 6), 3));
    rays = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); rays.frustumCulled = false; g.add(rays);
    sun = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff1b8, toneMapped: false })); g.add(sun);
    halo = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })); sun.add(halo);
    sunLight = new THREE.DirectionalLight(0xfff0d0, 2.2); g.add(sunLight); g.add(sunLight.target); sunLight.target.position.set(0, Y1, 0);
    sl = ui.slider("시각", 480, 1080, 1, 720, hhmm, (x) => { play = false; minsT = x; });
    ui.button("▶ 시간 흐르기", (b) => { play = !play; b.classList.toggle("on", play); }, true);
    ui.button("판 속 보기", (b) => { setInside(!inside); b.classList.toggle("on", inside); });
    stat = ui.stat("바닥에 쓰인 시각");
    ui.note("10:00부터 16:00까지 20분마다 숫자가 바뀝니다. 그 밖의 시각에는 맞는 통로가 없어 그림자만 생깁니다.");
  },
  step(s) {
    if (!s) return; play = s.act === "play"; setInside(s.act === "in");
    if (typeof s.act === "number") minsT = s.act; else if (s.act === "play") { mins = minsT = 600; } else if (s.act === "in") minsT = 780;
    if (sl) sl.set(Math.round(minsT));
  },
  frame(dt) {
    if (play) { mins += dt * 22; if (mins > 975) mins = 595; minsT = mins; sl.set(Math.round(mins)); }
    else { mins += (minsT - mins) * (1 - Math.exp(-dt * 3)); if (Math.abs(minsT - mins) < 0.05) mins = minsT; }
    const th = angOf(mins) * D2R, tn = tanOf(mins), slot = (mins - T0) / STEP, k = Math.floor(slot), fr = slot - k;
    U.uTan.value = tn; U.uSlot.value = slot; U.uDay.value = Math.max(0.25, Math.min(1, Math.cos(th) * 1.5));
    const dir = V3(0, Math.cos(th), Math.sin(th)); sun.position.set(0, Y1 + T / 2, 0).addScaledVector(dir, 4.6); sunLight.position.copy(sun.position);
    // 빛줄기
    const p = rays.geometry.attributes.position.array, c = rays.geometry.attributes.color.array; let n = 0;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const w = (k >= 0 && k < NS && lit(k, i, j) ? 1 - fr : 0) + (k + 1 >= 0 && k + 1 < NS && lit(k + 1, i, j) ? fr : 0); if (w < 0.02) continue;
      const o = n * 6, x = px(i), z = pz(j), a = inside ? 0.9 * w : 0.3 * w;
      p[o] = x; p[o + 1] = inside ? Y1 + T : Y1; p[o + 2] = inside ? z : z - T * tn; p[o + 3] = x; p[o + 4] = 0.012; p[o + 5] = z - (Y1 + T) * tn;
      c[o] = a; c[o + 1] = a * 0.85; c[o + 2] = a * 0.45; c[o + 3] = a * 0.6; c[o + 4] = a * 0.5; c[o + 5] = a * 0.25; n++;
    }
    rays.geometry.setDrawRange(0, n * 2); rays.geometry.attributes.position.needsUpdate = true; rays.geometry.attributes.color.needsUpdate = true;
    const near = Math.round(slot), ok = near >= 0 && near < NS;
    stat(slot < -0.5 || slot > NS - 0.5 ? "숫자 없음" : Math.abs(slot - near) < 0.18 && ok ? hhmm(T0 + near * STEP) : `${hhmm(T0 + Math.max(0, k) * STEP)} → ${hhmm(T0 + Math.min(NS - 1, k + 1) * STEP)} 바뀌는 중`);
  },
};
