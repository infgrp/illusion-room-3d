// 디지털 해시계: 통로가 뚫린 블록에 해가 비치면 아래 판에 지금 시각이 숫자로 찍힌다(팰코너 1986 의 정리에서 나온 생각을, 만들 수 있는 꼴로 새로 짠 구성).
// 블록의 한 변을 지축과 나란히 두면 해의 동서 기울기는 tan H(시간각)뿐이라 날짜와 무관하다. 통로의 배치와 빛줄기 추적은 sundial.js 에 있고,
// 판의 밝기는 그 추적 결과(틈마다 빛줄기 NV × NU 개)를 그림으로 받아, 판의 점마다 해 쪽으로 거슬러 올라가 블록의 밑면에서 읽는다
import { THREE, V3, D2R, ui, dirOf, canvasTex, smooth } from "./core.js";
import * as S from "./sundial.js";
const PW = 3.95, P0 = V3(0, 1.95, 0), LON = 126.98, RS = 5.3;   // 판의 반폭(화면 길이), 판의 가운데, 서울의 경도, 해를 그려 둘 거리
const NOW = new Date(), YEAR = NOW.getFullYear(), TODAY = Math.round((Date.UTC(YEAR, NOW.getMonth(), NOW.getDate()) - Date.UTC(YEAR, 0, 0)) / 864e5);
const dateOf = (d) => { const t = new Date(YEAR, 0, d); return `${t.getMonth() + 1}월 ${t.getDate()}일`; };
const U = { uS: { value: V3(0, 1, 0) }, uDay: { value: 1 } }, TAIL = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";
const VS = `varying vec3 vP, vN; void main(){ vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// 해 하나로만 비추는 무광택 면. uMap 만큼 윗면 · 밑면에 통로의 입구 그림을 입힌다
const lam = (c, o = {}) => new THREE.ShaderMaterial({
  uniforms: { ...U, uC: { value: new THREE.Color(c) }, uOp: { value: 1 }, uMap: { value: 0 }, uTop: { value: null }, uBot: { value: null }, uB: { value: new THREE.Vector2(1, 1) } }, vertexShader: VS,
  fragmentShader: `uniform vec3 uS, uC; uniform float uDay, uOp, uMap; uniform sampler2D uTop, uBot; uniform vec2 uB; varying vec3 vP, vN;
    void main(){ vec3 c = uC; if (uMap > 0.0 && abs(vN.y) > 0.5) { vec2 q = vec2(vP.z / uB.y, vP.x / uB.x) * 0.5 + 0.5; c *= mix(vec3(1.0), vN.y > 0.0 ? texture2D(uTop, q).rgb : texture2D(uBot, q).rgb, uMap); }
      gl_FragColor = vec4(c * (0.2 + 0.8 * max(dot(normalize(vN), uS), 0.0) * uDay), uOp);${TAIL}}`, ...o });
// 판: 점 o 에서 해 쪽으로 간 반직선이 블록을 만나면 그늘. 다만 밑면의 글자 영역을 지나면 그 자리의 틈이 열렸는지를 그림 uT 에서 읽는다(옆면으로 나가는 통로는 없다)
const plateMat = new THREE.ShaderMaterial({
  uniforms: { ...U, uT: { value: null }, uD: { value: 1 }, uBox: { value: V3(1, 1, 1) }, uHalf: { value: new THREE.Vector2(1, 1) }, uPost: { value: V3(1, 1, 1) } }, vertexShader: VS, side: THREE.DoubleSide,
  fragmentShader: `uniform vec3 uS, uBox, uPost; uniform float uDay, uD; uniform sampler2D uT; uniform vec2 uHalf; varying vec3 vP;
    bool hit(vec3 o, vec3 d, vec3 lo, vec3 hi){ vec3 a = (lo - o) / d, b = (hi - o) / d, n = min(a, b), f = max(a, b); return min(min(f.x, f.y), f.z) >= max(max(max(n.x, n.y), n.z), 0.0); }
    void main(){
      vec3 o = vec3(vP.x, -uD, vP.z), d = uS + vec3(1e-5, 0.0, 1e-5); float L = 0.0;
      if (gl_FrontFacing && uS.y > 0.01) {
        L = 1.0;
        if (hit(o, d, vec3(-uBox.x, 0.0, -uBox.z), uBox)) { vec2 b = o.xz + d.xz * (uD / d.y); L = abs(b.x) < uHalf.x && abs(b.y) < uHalf.y ? texture2D(uT, vec2(b.y / uHalf.y, b.x / uHalf.x) * 0.5 + 0.5).r : 0.0; }
        for (int i = 0; i < 4; i++) { vec2 s = vec2(i < 2 ? 1.0 : -1.0, i == 0 || i == 2 ? 1.0 : -1.0) * uPost.xy; if (hit(o, d, vec3(s.x - uPost.z, -uD, s.y - uPost.z), vec3(s.x + uPost.z, 0.0, s.y + uPost.z))) L = 0.0; }
      }
      gl_FragColor = vec4(vec3(0.95, 0.91, 0.82) * (0.15 + 0.85 * max(uS.y, 0.0) * L * uDay), 1.0);${TAIL}}`,
});
// 블록의 윗면(통로가 벌어져 나온 입구)과 밑면(틈)의 그림. 가로가 동서, 위가 북극 쪽
const face = (top) => canvasTex(2048, Math.round(2048 * D.BU / D.BV), (g, w, h) => {
  const px = w / (2 * D.BV), hh = top ? D.LEN : 0; g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.fillStyle = "#17121c";
  for (let k = 0; k < D.NK; k++) for (let r = 0; r < S.ROWS; r++) for (let c = 0; c < S.COLS; c++) if (D.lit(k, r, c)) {
    const v0 = D.XS(c) - S.A / 2 + hh * D.LO[k], v1 = D.XS(c) + S.A / 2 + hh * D.HI[k], du = S.B / 2 + hh * D.FK[k]; g.fillRect((v0 + D.BV) * px, (D.BU - D.US(r) - du) * px, (v1 - v0) * px, 2 * du * px);
  }
});
const E = V3(1, 0, 0), P = V3(0, 0, 0), N = V3(0, 0, 0), sl = V3(0, 1, 0), M = new THREE.Matrix4(), X = V3(0, 0, 0), Y = V3(0, 0, 0), Z = V3(0, 0, 0), col = new THREE.Color();
let D = S.design(30), SC, DP, out, tex, G, G2, block, blockMat, fan, beams, sunBall, arc, ticks, slT, slD, bPlay, bX, stShow, stClock, stSun, stD, selD;
let min = 640, day = TODAY, lat = 37.5, play = true, xray = false, dirty = true, op = 1;
// 고른 간격의 블록을 새로 짓는다: 판, 블록, 기둥 넷, 통로의 가운데 선, 빛줄기
function build() {
  if (blockMat) { G.traverse((o) => { o.geometry?.dispose?.(); }); blockMat.uniforms.uTop.value.dispose(); blockMat.uniforms.uBot.value.dispose(); tex.dispose(); G.clear(); }
  DP = Math.round(0.28 * D.HV); const PLV = D.HV + DP + 5, PLU = D.HU + 0.62 * DP + 5, pu = plateMat.uniforms, th = 0.07 * PLV / PW; SC = PW / PLV; G.scale.setScalar(SC);   // 판은 9:00 ~ 15:00, 동지 ~ 하지에 글자가 밀려가는 자리까지 덮는다
  out = new Uint8Array(D.TW * D.TH); tex = new THREE.DataTexture(out, D.TW, D.TH, THREE.RedFormat);
  Object.assign(tex, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, unpackAlignment: 1, anisotropy: 8 });
  pu.uT.value = tex; pu.uD.value = DP; pu.uBox.value.set(D.BU, D.LEN, D.BV); pu.uHalf.value.set(D.HU, D.HV); pu.uPost.value.set(D.BU - th, D.BV - th, th / 2);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(2 * PLU, 2 * PLV).rotateX(-Math.PI / 2), plateMat); plate.position.y = -DP; G.add(plate);
  const bg = new THREE.BoxGeometry(2 * D.BU, D.LEN, 2 * D.BV).translate(0, D.LEN / 2, 0);
  blockMat = lam(0xd9c9a8, { transparent: true }); Object.assign(blockMat.uniforms, { uMap: { value: 1 }, uTop: { value: face(true) }, uBot: { value: face(false) } }); blockMat.uniforms.uB.value.set(D.BU, D.BV); block = new THREE.Mesh(bg, blockMat); G.add(block);
  G.add(new THREE.LineSegments(new THREE.EdgesGeometry(bg), new THREE.LineBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.6 })));
  const pm = lam(0x4a3a30), pgeo = new THREE.BoxGeometry(th, DP, th); for (const a of [1, -1]) for (const b of [1, -1]) { const p = new THREE.Mesh(pgeo, pm); p.position.set(a * (D.BU - th), -DP / 2, b * (D.BV - th)); G.add(p); }
  const fp = []; for (let k = 0; k < D.NK; k++) for (let r = 0; r < S.ROWS; r++) for (let c = 0; c < S.COLS; c++) if (D.lit(k, r, c)) fp.push(D.US(r), 0, D.XS(c), D.US(r), D.LEN, D.XS(c) + D.LEN * D.TK[k]);
  fan = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(fp, 3)), new THREE.LineBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.45, depthWrite: false })); G.add(fan);
  beams = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }), S.ROWS * S.COLS); beams.frustumCulled = false; G.add(beams);
  ticks.count = D.NK; stD(`${D.LEN}a · ${D.Q}a × ${D.PU}a · ${(100 * D.fill).toFixed(1)}%`); dirty = true;
}
function update() {
  const { dec, eot } = S.sun(YEAR, day), H = (min - 720) / 4, cd = Math.cos(dec * D2R), f = lat * D2R;
  sl.set(Math.sin(dec * D2R), cd * Math.cos(H * D2R), -cd * Math.sin(H * D2R)); U.uS.value.copy(sl);
  P.set(0, Math.sin(f), -Math.cos(f)); N.set(0, Math.cos(f), Math.sin(f));                     // 지축(북극 쪽)과 블록 윗면이 보는 쪽. 동쪽 E 와 함께 오른손 좌표
  G.quaternion.setFromRotationMatrix(M.makeBasis(P, N, E)); G.position.copy(P0).addScaledVector(N, DP * SC); G2.quaternion.copy(G.quaternion);
  const alt = Math.asin(sl.x * P.y + sl.y * N.y) / D2R; U.uDay.value = smooth(0, 4, alt);
  D.render(out, H, dec); tex.needsUpdate = true;
  // 빛줄기: 열린 틈마다, 판에서 블록의 윗면까지(블록 속을 볼 때는 그 위까지) 해의 방향으로 선 평행육면체
  const sx = sl.x / sl.y, sz = sl.z / sl.y, len = DP + D.LEN * (xray ? 2.6 : 1); let i = 0;
  for (let r = 0; r < S.ROWS; r++) for (let c = 0; c < S.COLS; c++, i++) {
    const lv = D.level(out, r, c) * U.uDay.value; X.set(lv ? S.B : 0, 0, 0); Y.set(len * sx, len, len * sz); Z.set(0, 0, S.A);
    beams.setMatrixAt(i, M.makeBasis(X, Y, Z).setPosition(D.US(r) - DP * sx, -DP, D.XS(c) - DP * sz)); beams.setColorAt(i, col.setRGB(lv, 0.84 * lv, 0.5 * lv));
  }
  beams.instanceMatrix.needsUpdate = true; beams.instanceColor.needsUpdate = true;
  // 해와 그날의 길(지축 둘레의 원), 장면마다의 해의 방향
  const sd = Math.sin(dec * D2R) * RS, q = arc.geometry.attributes.position; sunBall.position.copy(sl).multiplyScalar(RS); sunBall.material.color.setRGB(1, 0.86, 0.35).multiplyScalar(0.25 + 0.75 * U.uDay.value);
  for (let j = 0; j < q.count; j++) { const a = (-80 + 160 * j / (q.count - 1)) * D2R; q.setXYZ(j, sd, cd * RS * Math.cos(a), -cd * RS * Math.sin(a)); } q.needsUpdate = true;
  for (let k = 0; k < D.NK; k++) ticks.setMatrixAt(k, M.makeTranslation(sd, cd * RS * Math.cos(D.HK(k) * D2R), -cd * RS * Math.sin(D.HK(k) * D2R))); ticks.instanceMatrix.needsUpdate = true;
  const on = []; for (let k = 0; k < D.NK; k++) if (D.ideal(k, H) > 0.02) on.push(S.label(D.minuteOf(k)));
  stShow(alt <= 0 ? "해가 지평선 아래" : on.length ? on.join(" → ") + (on.length > 1 ? " (바뀌는 중)" : "") : "없음 (10:00 ~ 14:00 에만)");
  stClock(S.label(min - eot + 4 * (135 - LON))); stSun(`${dec >= 0 ? "+" : "−"}${Math.abs(dec).toFixed(1)}° · ${eot >= 0 ? "+" : "−"}${Math.abs(eot).toFixed(1)}분 · ${alt.toFixed(0)}°`);
  VIEWS[2].el = 90 - lat;
}
// 판 위의 글자가 블록에 가려 보이지 않는 방향인가: 글자 자리의 가운데와 네 귀퉁이에서 눈 쪽으로 간 반직선이 블록을 만나는지 본다
function hidden(az, el) {
  const d = dirOf(az, el), dx = d.dot(P), dy = d.dot(N), dz = d.x; if (dy <= 0.02) return false; const sx = sl.x / sl.y, sz = sl.z / sl.y;
  for (const [a, b] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const o = [a * D.HU * 0.8 - DP * sx, -DP, b * D.HV * 0.9 - DP * sz], lo = [-D.BU, 0, -D.BV], hi = [D.BU, D.LEN, D.BV], dd = [dx, dy, dz]; let n = 0, f = 1e9;
    for (let k = 0; k < 3; k++) { const t0 = (lo[k] - o[k]) / (dd[k] || 1e-9), t1 = (hi[k] - o[k]) / (dd[k] || 1e-9); n = Math.max(n, Math.min(t0, t1)); f = Math.min(f, Math.max(t0, t1)); }
    if (f >= n) return true;
  }
  return false;
}
const VIEWS = [{ n: "남쪽에서", az: 0, el: 15 }, { n: "비스듬히", az: 34, el: 26, secret: true }, { n: "글자판 정면", az: 0, el: 52.5, zoom: 1.25, secret: true }, { n: "동쪽에서", az: 90, el: 3, zoom: 1.2, secret: true, skip: true }, { n: "블록 속", az: -14, el: 8, zoom: 1.9, secret: true, skip: true, c: [0.4, 2.75, 0.3] }];
const setPlay = (v) => { play = v; bPlay?.classList.toggle("on", v); }, setX = (v) => { xray = v; dirty = true; bX?.classList.toggle("on", v); };
const setTime = (m) => { min = m; slT?.set(Math.round(m)); dirty = true; }, setDay = (d) => { day = d; slD?.set(d); dirty = true; };
export default {
  id: "sundial", name: "디지털 해시계", icon: "🌞", color: "#ffd76a", short: "해가 움직이면 그림자 속의 숫자가 바뀐다", how: "시각과 날짜를 바꿔 숫자를 읽어 봐요", tint: 0x705010, noBadge: true, wide: 0.6,
  cam: { size: 2.7, w: 9.2, target: [0, 2.25, 0], elMin: -4 }, floorY: 0, beams: 0, stay: 5, travel: 5,
  views: VIEWS,
  steps: [
    { t: "그림자 속의 숫자", v: 0, act: "play", h: "구멍이 뚫린 블록에 해가 비치면 아래 판의 그늘 속에 <b>지금 시각이 숫자로</b> 찍힙니다. 전기도, 움직이는 부품도 없습니다. 해가 하늘을 지나가는 것만으로 10시부터 14시까지 숫자가 바뀝니다. 오른쪽 위에서 시각을 직접 옮겨 보세요. 글자가 블록 밑에 숨는 방향에서는 블록이 유리처럼 비쳐 보입니다." },
    { t: "방향을 고르는 통로", v: 4, act: "xray", h: `블록 속에는 밑면의 틈 하나마다 여러 방향의 <b>통로</b>가 부채꼴로 뻗어 있습니다. 폭 $a$, 길이 $L$ 인 곧은 통로를 지나는 빛의 비율은, 통로와 빛의 기울기($\\tan$) 차를 $\\Delta$ 라 할 때<div class='eq'>$T=\\max\\!\\left(0,\\ 1-\\dfrac{L\\,|\\Delta|}{a}\\right)$</div>입니다. 20분 동안 해는 5° 움직이므로 $L\\ge a/\\tan 5°\\approx 11.4a$ 이면 이웃 시각의 빛은 한 줄기도 지나지 못합니다. 어떤 점이 11:20 에 켜져야 하면 그 방향의 통로만 뚫습니다. $T$ 가 서서히 줄기 때문에, 숫자가 바뀌는 사이에는 앞뒤 숫자가 <b>겹쳐</b> 보입니다.` },
    { t: "왜 북극성 쪽으로 기울일까", v: 3, act: "season", h: `블록을 <b>위도만큼</b> 기울여 한 변을 지축 $\\vec p$ (파란 화살)와 나란히 두었습니다. 윗면이 보는 쪽을 $\\vec n$, 서쪽을 $\\vec w$ 라 하면 해의 방향은<div class='eq'>$\\vec s=\\cos\\delta\\,(\\cos H\\,\\vec n+\\sin H\\,\\vec w)+\\sin\\delta\\,\\vec p$</div>이고, 시간각 $H$ 는 한 시간에 15° 씩 늘어납니다. 동서 기울기 $\\tan H$ 에는 적위 $\\delta$ 가 없으므로 <b>같은 통로를 한 해 내내</b> 씁니다. 날짜가 바뀌면 숫자는 지축 방향으로 밀리기만 합니다. 하지와 동지를 번갈아 눌러 보세요.` },
    { t: "점이 길쭉하고 드문 까닭", v: 2, act: "noon", h: `빛은 통로 속에서 지축 방향으로 $L\\tan\\delta/\\cos H$ 만큼 비껴갑니다. 하지와 동지($\\delta=\\pm 23.4°$)에도 지나가도록 통로를 그만큼 벌렸으므로 위아래 점 사이를 띄워야 합니다. 또 점 하나의 통로들은 윗면에서 넓은 부채꼴이 되는데, 이웃 점의 부채꼴과 겹치면 통로를 갈아탄 빛이 꺼져야 할 점을 켭니다. 그래서 간격이 촘촘할수록 점이 드물어집니다.<div class='eq'>20분: $L=12.5a$, 점 사이 $17a\\times 20a$, 빛 1.8%<br>30분: $L=8.3a$, 점 사이 $12a\\times 16a$, 빛 3.1%<br>60분: $L=4.1a$, 점 사이 $8a\\times 12a$, 빛 6.3%</div>20분 블록의 점 사이를 $17a$ 대신 $10a$ 로 좁혀 추적하면, 꺼져야 할 점 가운데 밝기가 절반에 이르는 것이 생깁니다.` },
    { t: "시계와 다른 까닭", v: 0, act: "play", h: "해시계가 가리키는 것은 해가 실제로 있는 자리, 곧 <b>진태양시</b>입니다. 우리나라 시계는 동경 135° 에 맞춰져 있어 동경 127° 인 서울에서는 해가 약 32분 늦게 남중합니다. 여기에 지구 궤도가 타원이고 자전축이 기울어 생기는 <b>균시차</b>가 한 해 동안 −14분에서 +16분까지 더해집니다. 조절판의 ‘서울의 시계’가 그 차이를 계산해 보여 줍니다." },
    { t: "팰코너의 정리", v: 1, act: "play", h: "‘세 방향 그림자’ 조각은 세 방향의 그림자를 정해 만든 것입니다. 방향을 한없이 늘리면 어떨까요? 케네스 팰코너는 1986년 논문에서, 방향마다 그림자를 마음대로 정해 두어도 <b>거의 모든 방향에서</b> (넓이 0 인 차이만 빼고) 바로 그 그림자를 내는 집합이 있음을 증명했고, 이듬해 이를 ‘디지털 해시계’라 불렀습니다. 다만 그 집합은 한없이 잘게 부서진 꼴이라 만들 수 없습니다. 이 블록은 몇 방향만 가려내는, 만들 수 있는 근사입니다." },
  ],
  init(g) {
    G = new THREE.Group(); G2 = new THREE.Group(); G2.position.copy(P0); g.add(G, G2);
    sunBall = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 16), new THREE.MeshBasicMaterial({ color: 0xffdc5a })); G2.add(sunBall);
    arc = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(65 * 3), 3)), new THREE.LineBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.45 })); arc.frustumCulled = false; G2.add(arc);
    ticks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff1c0 }), 13); ticks.frustumCulled = false; G2.add(ticks);
    // 지축: 북극성 쪽을 가리키는 화살(판의 동쪽 가장자리 밖에 둔다)
    G2.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(-1.9, 0, PW + 0.22), V3(2.5, 0, PW + 0.22)]), new THREE.LineBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0.85 })));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 16).rotateZ(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7cc4ff })); tip.position.set(2.5, 0, PW + 0.22); G2.add(tip);
    // 받침과 바닥의 방위
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.13, P0.y, 24), new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: 0.7 })); leg.position.set(0, P0.y / 2 - 0.01, 0); g.add(leg);
    const comp = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 7.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(512, 512, (c, w) => {
      c.strokeStyle = "rgba(160,190,255,.5)"; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, w / 2, w * 0.4, 0, 7); c.stroke(); c.fillStyle = "#cfe0ff"; c.font = '700 44px "Noto Sans KR", sans-serif'; c.textAlign = "center"; c.textBaseline = "middle";
      [["북", 0.5, 0.045], ["남", 0.5, 0.955], ["동", 0.955, 0.5], ["서", 0.045, 0.5]].forEach(([t, x, y]) => c.fillText(t, x * w, y * w));
    }) })); comp.position.y = 0.012; g.add(comp);
    slT = ui.slider("해시계의 시각 (진태양시)", 540, 900, 1, Math.round(min), S.label, (x) => { setPlay(false); min = x; dirty = true; });
    bPlay = ui.button("▶ 시간 흐르게 하기", () => setPlay(!play), true); bPlay.classList.toggle("on", play);
    bX = ui.button("🔍 블록 속 보기", () => setX(!xray));
    selD = ui.select("숫자가 바뀌는 간격", [[20, "20분 (점이 가장 드물다)"], [30, "30분"], [60, "60분 (점이 가장 촘촘하다)"]], D.stepMin, (v) => { D = S.design(+v); build(); });
    stD = ui.stat("통로 길이 · 점 간격 · 닿는 빛");
    slD = ui.slider("날짜", 1, 365, 1, day, dateOf, (x) => { day = x; dirty = true; });
    for (const [t, d] of [["춘분", 79], ["하지", 172], ["추분", 266], ["동지", 356], ["오늘", TODAY]]) ui.button(t, () => setDay(d));
    ui.slider("위도", 0, 60, 0.5, lat, (x) => `북위 ${x.toFixed(1)}°`, (x) => { lat = x; dirty = true; });
    stShow = ui.stat("판에 찍힌 숫자"); stClock = ui.stat("서울의 시계 (동경 127.0°)"); stSun = ui.stat("해의 적위 · 균시차 · 고도");
    ui.note("길이의 단위 a 는 틈의 폭입니다. 틈마다 빛줄기 24개를 블록 속의 모든 통로에 대해 추적해 그립니다. 해는 점광원으로 보았습니다(실제 시지름 0.53° 는 넣지 않았습니다). 글자가 블록에 가리는 방향에서는 블록이 저절로 비쳐 보입니다.");
    build(); update();
  },
  step(s) {
    if (!s) return;
    setX(s.act === "xray"); setPlay(s.act === "play");
    if (s.act === "xray") setTime(D.minuteOf(Math.round(D.NK / 3))); else if (s.act === "noon") setTime(720); else if (s.act === "season") { setTime(720); setDay(day === 172 ? 356 : 172); }
  },
  frame(dt, t, rig) {
    if (play) { min += dt * 9; if (min > 900) min = 540; slT.set(Math.round(min)); dirty = true; }
    if (dirty) { update(); dirty = false; }
    const tg = xray ? 0.1 : hidden(rig.az, rig.el) ? 0.12 : 1; op += (tg - op) * (1 - Math.exp(-dt * 6));
    blockMat.uniforms.uOp.value = op; blockMat.uniforms.uMap.value = xray ? 1 : smooth(0.3, 0.9, op); blockMat.depthWrite = op > 0.97; fan.visible = xray;
    // 해 쪽에서 볼 때는 해와 그 길의 표시가 글자판을 가리고 빛줄기가 글자와 겹치므로 감춘다. 빛줄기는 옆에서 볼수록 또렷하다
    const ang = dirOf(rig.az, rig.el).angleTo(X.set(0, 0, 0).addScaledVector(P, sl.x).addScaledVector(N, sl.y).addScaledVector(E, sl.z)) / D2R; sunBall.visible = arc.visible = ticks.visible = ang > 24;
    beams.material.opacity = xray ? 0.4 : 0.11 * smooth(18, 50, ang);
  },
};
