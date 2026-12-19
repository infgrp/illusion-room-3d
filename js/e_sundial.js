// 디지털 해시계(서울): 유리병 위에 한쪽 끝을 얹어 북극성 쪽으로 기울인 막대(그노몬)에 해가 비치면, 바닥에 진 막대의 그림자 속에 지금 시각이 숫자로 찍힌다.
// 막대의 길이 방향을 지축과 나란히 두면 해의 동서 기울기는 tan H(시간각)뿐이라 날짜와 무관하고, 틈을 남북으로 길게 내어 계절에 따른 해의 높낮이(적위)를 받아 준다.
// 통로의 배치와 빛줄기 추적은 sundial.js 에 있다. 바닥의 점마다 해 쪽으로 거슬러 올라가 막대의 밑면에서 그 추적 결과(틈마다 빛줄기 NV × NU 개)를 읽으므로, 바닥의 숫자는 계산된 그림자 그대로이다
import { THREE, V3, D2R, ui, canvasTex, smooth } from "./core.js";
import * as S from "./sundial.js";
const LAT = 37.57, LON = 126.98, HC = 2.9, HL = 2.8, RS = 9.6, T0 = 240, T1 = 1200, JAR = [0.78, 1.05], POST = 0.07;   // 서울의 위도 · 경도, 막대 가운데의 높이, 막대의 반길이(화면 길이), 해를 그려 둘 거리, 시각 조절의 범위(분), 병의 반지름 · 높이, 기둥의 반지름
const NOW = new Date(), YEAR = NOW.getFullYear(), TODAY = Math.round((Date.UTC(YEAR, NOW.getMonth(), NOW.getDate()) - Date.UTC(YEAR, 0, 0)) / 864e5);
const dateOf = (d) => { const t = new Date(YEAR, 0, d); return `${t.getMonth() + 1}월 ${t.getDate()}일`; };
const JZ = HL * Math.cos(LAT * D2R) - 0.25, PH = HC - JZ * Math.tan(LAT * D2R);   // 병은 막대의 남쪽(낮은) 끝 밑에 둔다: 병의 자리(z), 그 위 막대 밑면의 높이
const F = LAT * D2R, E = V3(1, 0, 0), P = V3(0, Math.sin(F), -Math.cos(F)), N = V3(0, Math.cos(F), Math.sin(F));   // 동쪽, 지축(북극 쪽), 막대 윗면이 보는 쪽. 화면에서 북쪽은 −z
const U = { uS: { value: V3(0, 1, 0) }, uDay: { value: 1 } }, UW = { uS: { value: V3(0, 1, 0) }, uDay: U.uDay }, TAIL = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";   // 해의 방향: 막대 좌표(U), 화면 좌표(UW)
const VS = `varying vec3 vP, vN; void main(){ vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// 해 하나로만 비추는 무광택 면. uMap 만큼 윗면 · 밑면에 통로의 입구 그림을 입힌다
const lam = (c, o = {}, u = U) => new THREE.ShaderMaterial({
  uniforms: { ...u, uC: { value: new THREE.Color(c) }, uOp: { value: 1 }, uMap: { value: 0 }, uTop: { value: null }, uBot: { value: null }, uB: { value: new THREE.Vector2(1, 1) } }, vertexShader: VS,
  fragmentShader: `uniform vec3 uS, uC; uniform float uDay, uOp, uMap; uniform sampler2D uTop, uBot; uniform vec2 uB; varying vec3 vP, vN;
    void main(){ vec3 c = uC; if (uMap > 0.0 && abs(vN.y) > 0.5) { vec2 q = vec2(vP.z / uB.y, vP.x / uB.x) * 0.5 + 0.5; c *= mix(vec3(1.0), vN.y > 0.0 ? texture2D(uTop, q).rgb : texture2D(uBot, q).rgb, uMap); }
      gl_FragColor = vec4(c * (0.24 + 0.76 * max(dot(normalize(vN), uS), 0.0) * uDay), uOp);${TAIL}}`, ...o });
// 바닥: 점 w 에서 해 쪽으로 간 반직선이 막대를 만나면 그늘. 다만 밑면의 글자 영역을 지나면 그 자리의 틈이 열렸는지를 그림 uT 에서 읽는다(옆면으로 나가는 통로는 없다). 병과 기둥의 그림자도 함께 계산한다
const groundMat = new THREE.ShaderMaterial({
  uniforms: { ...U, uT: { value: null }, uC: { value: null }, uAid: { value: 1 }, uW: UW.uS, uP: { value: P }, uN: { value: N }, uO: { value: V3(0, 0, 0) }, uSC: { value: 1 }, uBox: { value: V3(1, 1, 1) }, uHalf: { value: new THREE.Vector2(1, 1) } }, transparent: true,
  vertexShader: `varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
  fragmentShader: `uniform vec3 uS, uW, uP, uN, uO, uBox; uniform float uDay, uSC, uAid; uniform sampler2D uT, uC; uniform vec2 uHalf; varying vec3 vW;
    bool hit(vec3 o, vec3 d, vec3 lo, vec3 hi){ vec3 a = (lo - o) / d, b = (hi - o) / d, n = min(a, b), f = max(a, b); return min(min(f.x, f.y), f.z) >= max(max(max(n.x, n.y), n.z), 0.0); }
    float cyl(vec3 p, vec3 s, float r, float h){ float a = dot(s.xz, s.xz), b = dot(p.xz, s.xz), c = dot(p.xz, p.xz) - r * r, q = b * b - a * c; if (q < 0.0 || a < 1e-9) return 0.0; float t1 = (-b - sqrt(q)) / a, t2 = (-b + sqrt(q)) / a; return t2 > 0.0 && max(t1, 0.0) * s.y < h ? 1.0 : 0.0; }
    void main(){
      vec3 w = vW - uO, o = vec3(dot(w, uP), dot(w, uN), w.x) / uSC, d = uS + vec3(1e-5); float L = 0.0, aid = 0.0;
      if (uW.y > 0.004) {
        L = 1.0;
        if (hit(o, d, vec3(-uBox.x, 0.0, -uBox.z), uBox)) { L = 0.0; if (d.y > 0.0 && o.y < 0.0) { vec2 b = o.xz + d.xz * (-o.y / d.y); if (abs(b.x) < uHalf.x && abs(b.y) < uHalf.y) { vec2 q = vec2(b.y / uHalf.y, b.x / uHalf.x) * 0.5 + 0.5, cq = q * vec2(5.0, 17.0), e = smoothstep(vec2(0.5), vec2(0.38), abs(fract(cq) - 0.5)); L = texture2D(uT, q).r; aid = uAid * texture2D(uC, (floor(cq) + 0.5) / vec2(5.0, 17.0)).r * e.x * e.y; } } }
        vec3 pj = vW - vec3(0.0, 0.0, ${JZ.toFixed(3)}); float sh = (1.0 - cyl(pj, uW, ${JAR[0].toFixed(2)}, ${JAR[1].toFixed(2)})) * (1.0 - cyl(pj, uW, ${POST.toFixed(2)}, ${PH.toFixed(3)})); L *= sh; aid *= sh;
      }
      float r = length(vW.xz); vec3 c = vec3(0.95, 0.955, 0.96) * mix(0.17, 1.0, L * uDay * (0.6 + 0.4 * uW.y)); c = mix(c, vec3(1.0, 0.8, 0.4) * (0.35 + 0.65 * uDay), 0.85 * aid * (1.0 - L) * step(0.001, uDay)); gl_FragColor = vec4(c, 1.0 - smoothstep(12.5, 14.0, r));${TAIL}}`,
});
// 막대의 윗면(통로가 벌어져 나온 입구)과 밑면(틈)의 그림. 가로가 동서, 위가 북극 쪽
const face = (top) => canvasTex(480, Math.round(480 * D.BU / D.BV), (g, w, h) => {
  const px = w / (2 * D.BV), hh = top ? D.LEN : 0; g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.fillStyle = "#7d6c55";
  for (let k = 0; k < D.NK; k++) for (let r = 0; r < S.ROWS; r++) for (let c = 0; c < S.COLS; c++) if (D.lit(k, r, c)) {
    const v0 = D.XS(c) - S.A / 2 + hh * D.LO[k], v1 = D.XS(c) + S.A / 2 + hh * D.HI[k], du = S.B / 2 + hh * D.FK[k]; g.fillRect((v0 + D.BV) * px, (D.BU - D.US(r) - du) * px, (v1 - v0) * px, 2 * du * px);
  }
});
const cell = new Uint8Array(S.ROWS * S.COLS), ctex = new THREE.DataTexture(cell, S.COLS, S.ROWS, THREE.RedFormat); ctex.unpackAlignment = 1;   // 칸마다의 밝기(숫자를 읽기 쉽게 덧칠하는 데 쓴다)
const sl = V3(0, 1, 0), sw = V3(0, 1, 0), M = new THREE.Matrix4(), X = V3(0, 0, 0), Y = V3(0, 0, 0), Z = V3(0, 0, 0), col = new THREE.Color(), shadow = V3(0, 0, 0);
let D = S.design(30, 30), SC, out, tex, G, G2, blockMat, edges, fan, beams, orb, halo, tag, tagT, tagM = -1, arc, arcW, ticks, hours = [], slT, slD, bPlay, bX, bR, stShow, stClock, stSun, stD, rise = 360, set = 1080;
let min = 560, day = TODAY, play = true, xray = false, showRays = false, aid = true, dirty = true;
// 고른 간격 · 범위의 막대를 새로 짓는다: 막대, 모서리 선, 통로의 가운데 선, 빛줄기
function build() {
  if (blockMat) { G.traverse((o) => { o.geometry?.dispose?.(); }); blockMat.uniforms.uTop.value.dispose(); blockMat.uniforms.uBot.value.dispose(); tex.dispose(); G.clear(); }
  SC = HL / D.BU; G.scale.setScalar(SC); G.position.set(0, HC, 0); const gu = groundMat.uniforms;
  out = new Uint8Array(D.TW * D.TH); tex = new THREE.DataTexture(out, D.TW, D.TH, THREE.RedFormat);
  Object.assign(tex, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, unpackAlignment: 1, anisotropy: 8 });
  gu.uT.value = tex; gu.uC.value = ctex; gu.uO.value.copy(G.position); gu.uSC.value = SC; gu.uBox.value.set(D.BU, D.LEN, D.BV); gu.uHalf.value.set(D.HU, D.HV);
  const bg = new THREE.BoxGeometry(2 * D.BU, D.LEN, 2 * D.BV).translate(0, D.LEN / 2, 0);
  blockMat = lam(0xd9c9a8, { transparent: true }); Object.assign(blockMat.uniforms, { uMap: { value: 1 }, uTop: { value: face(true) }, uBot: { value: face(false) } }); blockMat.uniforms.uB.value.set(D.BU, D.BV); G.add(new THREE.Mesh(bg, blockMat));
  edges = new THREE.LineSegments(new THREE.EdgesGeometry(bg), new THREE.LineBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.6 })); G.add(edges);
  const fp = []; for (let k = 0; k < D.NK; k++) for (let r = 0; r < S.ROWS; r++) for (let c = 0; c < S.COLS; c++) if (D.lit(k, r, c)) fp.push(D.US(r), 0, D.XS(c), D.US(r), D.LEN, D.XS(c) + D.LEN * D.TK[k]);
  fan = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(fp, 3)), new THREE.LineBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.45, depthWrite: false })); G.add(fan);
  beams = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }), S.ROWS * S.COLS); beams.frustumCulled = false; G.add(beams);
  ticks.count = D.NK; stD(`${D.LEN}a · ${D.Q}a × ${D.PU}a · ${(100 * D.fill).toFixed(1)}%`); setX(xray); dirty = true;
}
function update() {
  const { dec, eot } = S.sun(YEAR, day), H = (min - 720) / 4, cd = Math.cos(dec * D2R), sd = Math.sin(dec * D2R);
  sl.set(sd, cd * Math.cos(H * D2R), -cd * Math.sin(H * D2R)); U.uS.value.copy(sl); sw.set(0, 0, 0).addScaledVector(P, sl.x).addScaledVector(N, sl.y).addScaledVector(E, sl.z); UW.uS.value.copy(sw);
  const alt = Math.asin(sw.y) / D2R; U.uDay.value = smooth(0, 4, alt);
  D.render(out, H, dec); tex.needsUpdate = true; for (let r = 0; r < S.ROWS; r++) for (let c = 0; c < S.COLS; c++) cell[(S.ROWS - 1 - r) * S.COLS + c] = 255 * D.level(out, r, c); ctex.needsUpdate = true;
  shadow.set(-sw.x, 0, -sw.z).multiplyScalar(HC / Math.max(sw.y, 0.15));
  // 빛줄기: 열린 틈마다, 틈에서 바닥까지 해의 반대쪽으로 뻗은 평행육면체
  let i = 0; const show = showRays && sw.y > 0.05 && sl.y > 0.05;
  for (let r = 0; r < S.ROWS; r++) for (let c = 0; c < S.COLS; c++, i++) {
    const lv = show ? D.level(out, r, c) * U.uDay.value : 0, wy = HC + SC * (D.US(r) * P.y), t = wy / sw.y / SC; X.set(lv ? S.B : 0, 0, 0); Y.copy(sl).multiplyScalar(-t); Z.set(0, 0, S.A);
    beams.setMatrixAt(i, M.makeBasis(X, Y, Z).setPosition(D.US(r), 0, D.XS(c))); beams.setColorAt(i, col.setRGB(lv, 0.84 * lv, 0.5 * lv));
  }
  beams.instanceMatrix.needsUpdate = true; beams.instanceColor.needsUpdate = true;
  // 해와 그날의 길(지축 둘레의 원에서 지평선 위에 있는 부분), 숫자가 켜지는 구간, 시각 눈금
  const H0 = Math.acos(Math.max(-1, Math.min(1, -Math.tan(F) * Math.tan(dec * D2R)))) / D2R, at = (h, r, v) => v.set(sd * r, cd * r * Math.cos(h * D2R), -cd * r * Math.sin(h * D2R));
  rise = 720 - 4 * H0; set = 720 + 4 * H0; orb.position.copy(sl).multiplyScalar(RS); halo.position.copy(orb.position); tag.position.copy(orb.position).addScaledVector(X.set(P.y, N.y, 0), 1.0); orb.userData.up = alt > -0.6;
  if (Math.round(min) !== tagM) { tagM = Math.round(min); tagT(S.label(tagM)); }
  for (const [ln, a0, a1] of [[arc, -H0, H0], [arcW, -D.SPAN, D.SPAN]]) { const q = ln.geometry.attributes.position; for (let j = 0; j < q.count; j++) { at(a0 + (a1 - a0) * j / (q.count - 1), RS, X); q.setXYZ(j, X.x, X.y, X.z); } q.needsUpdate = true; }
  for (let k = 0; k < D.NK; k++) { at(D.HK(k), RS, X); ticks.setMatrixAt(k, M.makeTranslation(X.x, X.y, X.z)); } ticks.instanceMatrix.needsUpdate = true;
  for (const s of hours) { const h = (s.userData.h - 12) * 15; s.userData.up = Math.abs(h) < H0 - 2; at(h, RS + 0.62, s.position); }
  const on = []; for (let k = 0; k < D.NK; k++) if (D.ideal(k, H) > 0.02) on.push(S.label(D.minuteOf(k)));
  stShow(alt <= 0 ? "해가 지평선 아래" : on.length ? on.join(" → ") + (on.length > 1 ? " (바뀌는 중)" : "") : `없음 (${S.label(D.minuteOf(0))} ~ ${S.label(D.minuteOf(D.NK - 1))} 에만)`);
  stClock(S.label(min - eot + 4 * (135 - LON))); stSun(`${dec >= 0 ? "+" : "−"}${Math.abs(dec).toFixed(1)}° · ${eot >= 0 ? "+" : "−"}${Math.abs(eot).toFixed(1)}분 · ${alt.toFixed(0)}°`);
}
const setPlay = (v) => { play = v; bPlay?.classList.toggle("on", v); }, setRays = (v) => { showRays = v; bR?.classList.toggle("on", v); dirty = true; };
function setX(v) { xray = v; bX?.classList.toggle("on", v); if (!blockMat) return; blockMat.uniforms.uOp.value = v ? 0.12 : 1; blockMat.depthWrite = !v; fan.visible = v; }
const setTime = (m) => { min = m; slT?.set(Math.round(m)); dirty = true; }, setDay = (d) => { day = d; slD?.set(d); dirty = true; };
const VIEWS = [{ n: "기본 (남서쪽에서)", az: -52, el: 27 }, { n: "숫자 정면 (서쪽에서)", az: -90, el: 68, zoom: 1.4, secret: true, c: [0, 0.2, -2.2] }, { n: "남쪽에서 (해의 길)", az: 0, el: 9, secret: true }, { n: "위에서", az: -90, el: 88, zoom: 1.2, secret: true, skip: true, c: [0, 1.4, -2] }, { n: "막대 가까이", az: -40, el: 20, zoom: 2.6, secret: true, skip: true, c: [0, HC, 0] }];
const TABLE = [[20, 30], [30, 30], [60, 30], [30, 45], [60, 45]].map(([m, sp]) => { const d = S.design(m, sp); return `${sp === 30 ? "10~14시" : "9~15시"} · ${m}분: $L=${d.LEN}a$, 점 사이 $${d.Q}a\\times ${d.PU}a$, 빛 ${(100 * d.fill).toFixed(1)}%`; }).join("<br>");
export default {
  id: "sundial", name: "디지털 해시계", icon: "🌞", color: "#ffd76a", short: "서울의 해가 지나가면 그림자 속의 숫자가 바뀐다", how: "해의 하루를 따라가며 그림자 속의 숫자를 읽어 봐요", tint: 0x705010, noBadge: true, wide: 0.6,
  cam: { size: 6.4, w: 24, target: [0, 2.9, -1.2], elMin: -4 }, floorY: -0.03, beams: 0, stay: 6, travel: 5,
  views: VIEWS, lab: { time: (m) => { setPlay(false); setTime(m); }, day: (d) => setDay(d), xray: (v) => setX(v), rays: (v) => setRays(v) },
  steps: [
    { t: "그림자 속의 숫자", v: 0, act: "play", h: "유리병 위에 얹은 막대에 <b>서울의 해</b>가 비치면 바닥에 막대의 그림자가 지고, 그 그림자 속에 <b>그때의 시각이 숫자로</b> 찍힙니다. 전기도, 움직이는 부품도 없습니다. 해가 뜰 때부터 질 때까지를 줄여서 보여 주며, 해가 밝게 칠한 구간을 지나는 동안 숫자가 바뀝니다. 숫자는 서쪽에 서서 바닥을 내려다볼 때 바로 읽힙니다(‘숫자 정면’을 누르면 그림자를 따라가며 보여 줍니다). 인터넷에서 널리 알려진 3D 프린트 디지털 해시계와 같은 꼴입니다." },
    { t: "방향을 고르는 통로", v: 4, act: "xray", h: `막대 속에는 밑면의 틈 하나마다 여러 방향의 <b>통로</b>가 부채꼴로 뻗어 있습니다. 폭 $a$, 길이 $L$ 인 곧은 통로를 지나는 빛의 비율은, 통로와 빛의 기울기($\\tan$) 차를 $\\Delta$ 라 할 때<div class='eq'>$T=\\max\\!\\left(0,\\ 1-\\dfrac{L\\,|\\Delta|}{a}\\right)$</div>입니다. 30분 동안 해는 7.5° 움직이므로 $L\\ge a/\\tan 7.5°\\approx 7.6a$ 이면 이웃 시각의 빛은 한 줄기도 지나지 못합니다. 어떤 점이 11:30 에 켜져야 하면 그 방향의 통로만 뚫습니다. $T$ 가 서서히 줄기 때문에, 숫자가 바뀌는 사이에는 앞뒤 숫자가 <b>겹쳐</b> 보입니다.` },
    { t: "왜 북극성 쪽으로 기울일까", v: 2, act: "season", h: `막대를 서울의 위도 <b>37.6°</b> 만큼 기울여 길이 방향을 지축 $\\vec p$ 와 나란히 두었습니다. 윗면이 보는 쪽을 $\\vec n$, 서쪽을 $\\vec w$ 라 하면 해의 방향은<div class='eq'>$\\vec s=\\cos\\delta\\,(\\cos H\\,\\vec n+\\sin H\\,\\vec w)+\\sin\\delta\\,\\vec p$</div>이고, 시간각 $H$ 는 한 시간에 15° 씩 늘어납니다. 동서 기울기 $\\tan H$ 에는 적위 $\\delta$ 가 없으므로 <b>같은 통로를 한 해 내내</b> 씁니다. 하지와 동지를 번갈아 눌러, 해의 길이 높아지고 낮아져도 숫자가 남는 것을 확인해 보세요.` },
    { t: "점이 길쭉하고 드문 까닭", v: 1, act: "noon", h: `빛은 통로 속에서 지축 방향으로 $L\\tan\\delta/\\cos H$ 만큼 비껴갑니다. 하지와 동지($\\delta=\\pm 23.4°$)에도 지나가도록 틈을 남북으로 길게($6a$) 내고 통로를 그만큼 벌렸으므로, 남북으로 이웃한 점 사이를 띄워야 합니다. 또 점 하나의 통로들은 윗면에서 넓은 부채꼴이 되는데, 이웃 점의 부채꼴과 겹치면 통로를 갈아탄 빛이 꺼져야 할 점을 켭니다. 그래서 간격이 촘촘할수록, 또 켜지는 동안이 길수록 점이 드물어집니다.<div class='eq'>${TABLE}</div>바닥은 수평이므로 숫자는 해가 낮을수록 길게 늘어나고, 그림자와 함께 바닥 위를 옮겨 다닙니다.` },
    { t: "시계와 다른 까닭", v: 0, act: "play", h: "해시계가 가리키는 것은 해가 실제로 있는 자리, 곧 <b>진태양시</b>입니다. 우리나라 시계는 동경 135° 에 맞춰져 있어 동경 127° 인 서울에서는 해가 약 32분 늦게 남중합니다. 여기에 지구 궤도가 타원이고 자전축이 기울어 생기는 <b>균시차</b>가 한 해 동안 −14분에서 +16분까지 더해집니다. 조절판의 ‘서울의 시계’가 그 차이를 계산해 보여 줍니다. 막대를 길이 방향의 축 둘레로 조금 돌려 두면 이 차이를 미리 맞출 수 있습니다(여기서는 돌리지 않았습니다)." },
    { t: "팰코너의 정리", v: 0, act: "play", h: "‘세 방향 그림자’ 조각은 세 방향의 그림자를 정해 만든 것입니다. 방향을 한없이 늘리면 어떨까요? 케네스 팰코너는 1986년 논문에서, 방향마다 그림자를 마음대로 정해 두어도 <b>거의 모든 방향에서</b> (넓이 0 인 차이만 빼고) 바로 그 그림자를 내는 집합이 있음을 증명했고, 이듬해 이를 ‘디지털 해시계’라 불렀습니다. 다만 그 집합은 한없이 잘게 부서진 꼴이라 만들 수 없습니다. 이 막대는 몇 방향만 가려내는, 만들 수 있는 근사입니다." },
  ],
  init(g) {
    G = new THREE.Group(); G.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(P, N, E)); G2 = new THREE.Group(); G2.quaternion.copy(G.quaternion); g.add(G, G2);
    // 바닥(무광 흰색)과 방위, 유리병 · 뚜껑 · 기둥
    const ground = new THREE.Mesh(new THREE.CircleGeometry(14, 96).rotateX(-Math.PI / 2), groundMat); g.add(ground);
    const comp = new THREE.Mesh(new THREE.PlaneGeometry(27, 27).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(1024, 1024, (c, w) => {
      c.strokeStyle = "rgba(90,110,150,.35)"; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, w / 2, w * 0.462, 0, 7); c.stroke(); c.fillStyle = "rgba(70,90,130,.75)"; c.font = '700 40px "Noto Sans KR", sans-serif'; c.textAlign = "center"; c.textBaseline = "middle";
      [["북", 0.5, 0.06], ["남", 0.5, 0.94], ["동", 0.94, 0.5], ["서", 0.06, 0.5]].forEach(([t, x, y]) => c.fillText(t, x * w, y * w));
    }) })); comp.position.y = 0.01; g.add(comp);
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(JAR[0], JAR[0] * 0.94, JAR[1] - 0.14, 40).translate(0, (JAR[1] - 0.14) / 2, JZ), lam(0xa9c3d6, {}, UW)), lid = new THREE.Mesh(new THREE.CylinderGeometry(JAR[0] * 1.04, JAR[0] * 1.04, 0.14, 40).translate(0, JAR[1] - 0.07, JZ), lam(0xb8892f, {}, UW));
    const post = new THREE.Mesh(new THREE.CylinderGeometry(POST, POST, PH - JAR[1], 16).translate(0, (PH + JAR[1]) / 2, JZ), lam(0x4a3a30, {}, UW)); g.add(jar, lid, post);
    // 해, 해 곁의 시각(진태양시), 해의 길과 눈금
    orb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 16), new THREE.MeshBasicMaterial({ color: 0xffdc5a })); G2.add(orb);
    halo = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTex(256, 256, (c, w) => { const gr = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, "rgba(255,225,130,.95)"); gr.addColorStop(0.25, "rgba(255,200,90,.45)"); gr.addColorStop(1, "rgba(255,180,60,0)"); c.fillStyle = gr; c.fillRect(0, 0, w, w); }) })); halo.scale.setScalar(3.4); G2.add(halo);
    const tc = document.createElement("canvas"); tc.width = 256; tc.height = 96; const tg = tc.getContext("2d"), tt = new THREE.CanvasTexture(tc); tt.colorSpace = THREE.SRGBColorSpace;
    tagT = (t) => { tg.clearRect(0, 0, 256, 96); tg.font = '800 60px "Noto Sans KR", sans-serif'; tg.textAlign = "center"; tg.textBaseline = "middle"; tg.lineWidth = 9; tg.strokeStyle = "rgba(20,12,40,.9)"; tg.strokeText(t, 128, 50); tg.fillStyle = "#ffe9a8"; tg.fillText(t, 128, 50); tt.needsUpdate = true; };
    tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tt, transparent: true, depthTest: false, depthWrite: false })); tag.scale.set(2.3, 0.86, 1); tag.renderOrder = 5; G2.add(tag);
    const ln = (n, c, o) => { const l = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o })); l.frustumCulled = false; G2.add(l); return l; };
    arc = ln(129, 0xffd76a, 0.45); arcW = ln(65, 0xfff3c4, 1);
    ticks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff1c0 }), 19); ticks.frustumCulled = false; G2.add(ticks);
    for (let h = 4; h <= 20; h++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, opacity: 0.9, map: canvasTex(128, 64, (c) => { c.font = '700 40px "Noto Sans KR", sans-serif'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#cfe0ff"; c.fillText(h + "시", 64, 34); }) })); sp.scale.set(1.1, 0.55, 1); sp.userData.h = h; hours.push(sp); G2.add(sp); }
    // 조절판
    slT = ui.slider("해의 시각 (진태양시)", T0, T1, 1, Math.round(min), S.label, (x) => { setPlay(false); min = x; dirty = true; });
    bPlay = ui.button("▶ 하루를 흐르게 하기", () => setPlay(!play), true); bPlay.classList.toggle("on", play);
    ui.br(); bX = ui.button("막대 속 보기 (X-ray)", () => setX(!xray)); bR = ui.button("빛줄기 보기", () => setRays(!showRays)); bR.classList.toggle("on", showRays);
    const bA = ui.button("숫자 또렷하게 (칸 덧칠)", () => { aid = !aid; groundMat.uniforms.uAid.value = aid ? 1 : 0; bA.classList.toggle("on", aid); }); bA.classList.add("on");
    slD = ui.slider("날짜", 1, 365, 1, day, dateOf, (x) => { day = x; dirty = true; });
    for (const [t, d] of [["춘분", 79], ["하지", 172], ["추분", 266], ["동지", 356], ["오늘", TODAY]]) ui.button(t, () => setDay(d));
    ui.select("숫자가 바뀌는 간격", [[20, "20분 (점이 가장 드물다)"], [30, "30분"], [60, "60분 (점이 가장 촘촘하다)"]], D.stepMin, (v) => { D = S.design(+v, D.SPAN); build(); });
    ui.select("숫자가 켜지는 동안", [[30, "10시 ~ 14시"], [45, "9시 ~ 15시 (점이 더 드물다)"]], D.SPAN, (v) => { D = S.design(D.stepMin, +v); build(); });
    stD = ui.stat("통로 길이 · 점 간격 · 닿는 빛"); stShow = ui.stat("바닥에 찍힌 숫자"); stClock = ui.stat("서울의 시계 (한국 표준시)"); stSun = ui.stat("해의 적위 · 균시차 · 고도");
    ui.note("서울(북위 37.57°, 동경 126.98°)의 해를 날짜에 맞춰 계산합니다. 해가 뜰 때부터 질 때까지를 줄여서 보여 주며, 숫자가 켜지는 동안에는 천천히 흐릅니다. 길이의 단위 a 는 틈의 폭입니다. ‘숫자 또렷하게’를 켜면 켜진 점의 칸을 주황빛으로 덧칠해 읽기 쉽게 합니다. 실제로 빛이 닿는 곳은 칸 가운데의 가늘고 흰 점뿐이며, 끄면 그것만 보입니다. 바닥의 밝기는 틈마다 빛줄기 24개를 막대 속의 모든 통로에 대해 추적한 결과이고, 해는 점광원으로 보았습니다(실제 시지름 0.53° 는 넣지 않았습니다).");
    build(); update();
  },
  step(s) {
    if (!s) return;
    setX(s.act === "xray"); setPlay(s.act === "play");
    if (s.act === "xray") setTime(D.minuteOf(Math.round(D.NK / 3))); else if (s.act === "noon") setTime(720); else if (s.act === "season") { setTime(720); setDay(day === 172 ? 356 : 172); }
  },
  frame(dt, t, rig) {
    if (play) { const w = 4 * D.SPAN + 22; min += dt * (Math.abs(min - 720) < w ? 13 : 55); if (min > Math.min(T1, set + 30) || min < Math.max(T0, rise - 30)) min = Math.max(T0, rise - 30); slT.set(Math.round(min)); dirty = true; }
    if (dirty) { update(); dirty = false; }
    const close = rig.zoom > 1.3 && rig.target.y < 1.2; if (!xray) { blockMat.uniforms.uOp.value = close ? 0.28 : 1; blockMat.depthWrite = !close; }   // 바닥을 가까이 볼 때는 막대가 숫자를 가리지 않게 비쳐 보이게 한다
    if (close && sw.y > 0.1) { const k = 1 - Math.exp(-dt * 3), m = Math.min(1, 10.5 / (shadow.length() + 1e-6)); rig.target.x += (shadow.x * m - rig.target.x) * k; rig.target.z += (shadow.z * m - rig.target.z) * k; }   // 바닥을 가까이 볼 때는 그림자를 따라간다
    orb.visible = halo.visible = tag.visible = orb.userData.up && !close; const far = rig.zoom < 1.3; arc.visible = arcW.visible = ticks.visible = far; for (const s of hours) s.visible = far && s.userData.up;   // 가까이 볼 때는 해의 길과 눈금이 숫자를 가리지 않게
  },
};
