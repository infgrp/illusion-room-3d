// 디지털 해시계(서울): 유리병 위의 받침에 한쪽 끝을 얹어 북극성 쪽으로 기울인 막대(그노몬)에 해가 비치면, 바닥에 진 막대의 그림자 속에 지금 시각이 숫자로 찍힌다.
// 막대의 길이 방향을 지축과 나란히 두면 해의 동서 기울기는 tan H(시간각)뿐이라 날짜와 무관하고, 틈을 남북으로 길게 내어 계절에 따른 해의 높낮이(적위)를 받아 준다.
// 막대는 통로가 실제로 뚫린 입체이고(설계와 빛줄기 추적은 sundial.js), 바닥의 밝기는 점마다 해 쪽으로 거슬러 올라가 막대의 밑면에서 그 추적 결과를 읽은 것이다.
// 막대를 길이 방향의 축 둘레로 조금 돌려 두면 찍히는 숫자가 그만큼 당겨지거나 늦춰진다. 이것으로 서울의 경도와 그날의 균시차를 메워 한국 표준시가 찍히게 한다
import { THREE, V3, D2R, ui, canvasTex, smooth } from "./core.js";
import * as S from "./sundial.js";
const LAT = 37.57, LON = 126.98, HC = 3.25, HL = 2.8, RS = 9.6, T0 = 270, T1 = 1230, JAR = [0.56, 0.82];   // 서울의 위도 · 경도, 막대 밑면 가운데의 높이, 막대의 반길이(화면 길이), 해를 그려 둘 거리, 시각 조절의 범위(분), 병의 반지름 · 높이
const NOW = new Date(), YEAR = NOW.getFullYear(), TODAY = Math.round((Date.UTC(YEAR, NOW.getMonth(), NOW.getDate()) - Date.UTC(YEAR, 0, 0)) / 864e5);
const dateOf = (d) => { const t = new Date(YEAR, 0, d); return `${t.getMonth() + 1}월 ${t.getDate()}일`; };
const F = LAT * D2R, E = V3(1, 0, 0), P = V3(0, Math.sin(F), -Math.cos(F)), N = V3(0, Math.cos(F), Math.sin(F));   // 동쪽, 지축(북극 쪽), 돌리지 않은 막대의 윗면이 보는 쪽. 화면에서 북쪽은 −z
const JZ = 0.96 * HL * Math.cos(F) + JAR[0] + 0.05, TAIL = (JZ + 0.3) / Math.cos(F) - HL, yb = (z) => HC - z * Math.tan(F);   // 병은 숫자 영역보다 남쪽에 두어 병의 그림자가 숫자를 덮지 않게 하고, 막대는 틈이 없는 꼬리(길이 TAIL)를 남쪽으로 뻗어 병 위의 받침에 얹는다. yb = 막대 밑면 가운데 선의 높이
const U = { uS: { value: V3(0, 1, 0) }, uDay: { value: 1 } }, UW = { value: V3(0, 1, 0) }, END = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";   // 해의 방향: 막대 좌표(U.uS), 화면 좌표(UW)
// 해 하나로만 비추는 무광택 면. 면의 방향은 화면에서의 변화율로 구한다(꼭짓점마다 법선을 두지 않아도 되고, 통로 속의 면도 보는 쪽을 향한다)
const flat = (c, o = {}) => new THREE.ShaderMaterial({
  uniforms: { uS: UW, uDay: U.uDay, uC: { value: new THREE.Color(c) }, uOp: { value: 1 } }, side: THREE.DoubleSide,
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform vec3 uS, uC; uniform float uDay, uOp; varying vec3 vW;
    void main(){ vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(n, cameraPosition - vW) < 0.0) n = -n; gl_FragColor = vec4(uC * (0.26 + 0.74 * max(dot(n, uS), 0.0) * uDay), uOp);${END}}`, ...o });
// 바닥: 점 w 에서 해 쪽으로 간 반직선이 막대를 만나면 그늘. 다만 밑면의 글자 영역을 지나면 그 자리의 틈이 열렸는지를 그림 uT 에서 읽는다(옆면으로 나가는 통로는 없다). 병의 그림자도 함께 계산한다
const groundMat = new THREE.ShaderMaterial({
  uniforms: { ...U, uT: { value: null }, uC: { value: null }, uAid: { value: 1 }, uW: UW, uP: { value: P }, uN: { value: V3(0, 1, 0) }, uE: { value: V3(1, 0, 0) }, uO: { value: V3(0, 0, 0) }, uSC: { value: 1 }, uTail: { value: 0 }, uBox: { value: V3(1, 1, 1) }, uHalf: { value: new THREE.Vector2(1, 1) } }, transparent: true,
  vertexShader: `varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
  fragmentShader: `uniform vec3 uS, uW, uP, uN, uE, uO, uBox; uniform float uDay, uSC, uAid, uTail; uniform sampler2D uT, uC; uniform vec2 uHalf; varying vec3 vW;
    bool hit(vec3 o, vec3 d, vec3 lo, vec3 hi){ vec3 a = (lo - o) / d, b = (hi - o) / d, n = min(a, b), f = max(a, b); return min(min(f.x, f.y), f.z) >= max(max(max(n.x, n.y), n.z), 0.0); }
    float cyl(vec3 p, vec3 s, float r, float h){ float a = dot(s.xz, s.xz), b = dot(p.xz, s.xz), c = dot(p.xz, p.xz) - r * r, q = b * b - a * c; if (q < 0.0 || a < 1e-9) return 0.0; float t1 = (-b - sqrt(q)) / a, t2 = (-b + sqrt(q)) / a; return t2 > 0.0 && max(t1, 0.0) * s.y < h ? 1.0 : 0.0; }
    void main(){
      vec3 w = vW - uO, o = vec3(dot(w, uP), dot(w, uN), dot(w, uE)) / uSC, d = uS + vec3(1e-5); float L = 0.0, aid = 0.0;
      if (uW.y > 0.004) {
        L = 1.0;
        if (hit(o, d, vec3(-uBox.x - uTail, 0.0, -uBox.z), uBox)) { L = 0.0; if (d.y > 0.0 && o.y < 0.0) { vec2 b = o.xz + d.xz * (-o.y / d.y); if (abs(b.x) < uHalf.x && abs(b.y) < uHalf.y) { vec2 q = vec2(b.y / uHalf.y, b.x / uHalf.x) * 0.5 + 0.5, cq = q * vec2(5.0, 17.0), e = smoothstep(vec2(0.5), vec2(0.38), abs(fract(cq) - 0.5)); L = texture2D(uT, q).r; aid = uAid * texture2D(uC, (floor(cq) + 0.5) / vec2(5.0, 17.0)).r * e.x * e.y; } } }
        float sh = 1.0 - cyl(vW - vec3(0.0, 0.0, ${JZ.toFixed(3)}), uW, ${JAR[0].toFixed(2)}, ${(JAR[1] + 0.12).toFixed(2)}); L *= sh; aid *= sh;
      }
      float r = length(vW.xz); vec3 c = vec3(0.95, 0.955, 0.96) * mix(0.17, 1.0, L * uDay * (0.6 + 0.4 * uW.y)); c = mix(c, vec3(1.0, 0.8, 0.4) * (0.35 + 0.65 * uDay), 0.85 * aid * (1.0 - L) * step(0.001, uDay)); gl_FragColor = vec4(c, 1.0 - smoothstep(12.5, 14.0, r));${END}}`,
});
// 볼록 다각형 a 와 b(짝지은 꼭짓점들)를 잇는 기둥꼴의 삼각형들을 out 에 붙인다
function prism(out, a, b) {
  const n = a.length, tri = (p, q, r) => out.push(...p, ...q, ...r);
  for (let i = 1; i < n - 1; i++) { tri(a[0], a[i], a[i + 1]); tri(b[0], b[i + 1], b[i]); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(a[i], b[i], b[j]); tri(a[i], b[j], a[j]); }
}
const meshOf = (tris, mat) => new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(tris, 3)), mat);
// 통로가 뚫린 막대의 입체. 막대 좌표 (u, h, v). 지축 방향의 줄 r 마다 홈(|u − US(r)| ≤ B/2 + h·FK)이 동서로 가로지르고,
// 홈 속에는 통로와 통로 사이의 살(쐐기)만 남는다. 홈과 홈 사이는 막대를 가로지르는 벽이다
function solid() {
  const T = [], L = D.LEN, fk = D.FK[0], b = (h) => S.B / 2 + h * fk, A2 = S.A / 2;
  const sweep = (u0, poly) => prism(T, poly.map(([v, h]) => [u0 + b(h), h, v]), poly.map(([v, h]) => [u0 - b(h), h, v]));
  const wall = (ua, ub, sa, sb) => prism(T, [[ua, 0, -D.BV], [ub, 0, -D.BV], [ub - sb * fk * L, L, -D.BV], [ua + sa * fk * L, L, -D.BV]], [[ua, 0, D.BV], [ub, 0, D.BV], [ub - sb * fk * L, L, D.BV], [ua + sa * fk * L, L, D.BV]]);   // u 가 ua ~ ub 인 벽. 홈에 닿는 쪽(sa, sb = 1)은 위로 갈수록 물러난다
  wall(-D.BU - TAIL / SC, D.US(S.ROWS - 1) - S.B / 2, 0, 1); wall(D.US(0) + S.B / 2, D.BU, 1, 0);
  for (let r = 0; r + 1 < S.ROWS; r++) wall(D.US(r + 1) + S.B / 2, D.US(r) - S.B / 2, 1, 1);
  for (let r = 0; r < S.ROWS; r++) {
    const u0 = D.US(r); sweep(u0, [[-D.BV, 0], [-D.HV, 0], [-D.HV, L], [-D.BV, L]]); sweep(u0, [[D.HV, 0], [D.BV, 0], [D.BV, L], [D.HV, L]]);
    for (let c = 0; c < S.COLS; c++) {
      const x = D.XS(c), vL = x - D.Q / 2, vR = x + D.Q / 2, ks = []; for (let k = 0; k < D.NK; k++) if (D.lit(k, r, c)) ks.push(k);
      if (!ks.length) { sweep(u0, [[vL, 0], [vR, 0], [vR, L], [vL, L]]); continue; }
      const k0 = ks[0], k1 = ks[ks.length - 1];                                              // 가장 이른 장면의 통로가 가장 동쪽(v 가 큰 쪽)으로 기운다
      sweep(u0, [[vL, 0], [x - A2, 0], [x - A2 + L * D.LO[k1], L], [vL, L]]); sweep(u0, [[x + A2, 0], [vR, 0], [vR, L], [x + A2 + L * D.HI[k0], L]]);
      for (let i = 0; i + 1 < ks.length; i++) { const ka = ks[i], kb = ks[i + 1], den = D.LO[ka] - D.HI[kb], hs = S.A / den; if (den > 0 && hs < L - 1e-6) sweep(u0, [[x + A2 + hs * D.HI[kb], hs], [x + A2 + L * D.HI[kb], L], [x - A2 + L * D.LO[ka], L]]); }
    }
  }
  return T;
}
const cell = new Uint8Array(S.ROWS * S.COLS), ctex = new THREE.DataTexture(cell, S.COLS, S.ROWS, THREE.RedFormat); ctex.unpackAlignment = 1;   // 칸마다의 밝기(숫자를 읽기 쉽게 덧칠하는 데 쓴다)
const sl = V3(0, 1, 0), sw = V3(0, 1, 0), Nr = V3(0, 1, 0), Er = V3(1, 0, 0), M = new THREE.Matrix4(), X = V3(0, 0, 0), Y = V3(0, 0, 0), Z = V3(0, 0, 0), col = new THREE.Color(), shadow = V3(0, 0, 0);
let D = S.design(30, 30), SC, out, tex, G, G2, barMat, fan, beams, orb, halo, tag, tagT, tagM = -1, arc, arcW, ticks, hours = [], slT, slD, bPlay, bX, bR, stShow, stSolar, stRot, stSun, stD, rise = 360, set = 1080;
let kst = 600, day = TODAY, play = true, xray = false, showRays = false, aid = true, adj = true, dirty = true;
// 고른 간격 · 범위의 막대를 새로 짓는다: 막대, 모서리 선, 통로의 가운데 선, 빛줄기
function build() {
  if (barMat) { G.traverse((o) => { o.geometry?.dispose?.(); }); tex.dispose(); G.clear(); }
  SC = HL / D.BU; G.scale.setScalar(SC); G.position.set(0, HC, 0); const gu = groundMat.uniforms;
  out = new Uint8Array(D.TW * D.TH); tex = new THREE.DataTexture(out, D.TW, D.TH, THREE.RedFormat);
  Object.assign(tex, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, unpackAlignment: 1, anisotropy: 8 });
  gu.uT.value = tex; gu.uC.value = ctex; gu.uO.value.copy(G.position); gu.uSC.value = SC; gu.uTail.value = TAIL / SC; gu.uBox.value.set(D.BU, D.LEN, D.BV); gu.uHalf.value.set(D.HU, D.HV);
  barMat = flat(0xdccdae, { transparent: true }); G.add(meshOf(solid(), barMat));
  G.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2 * D.BU + TAIL / SC, D.LEN, 2 * D.BV).translate(-TAIL / SC / 2, D.LEN / 2, 0)), new THREE.LineBasicMaterial({ color: 0x6b5a44, transparent: true, opacity: 0.55 })));
  const fp = []; for (let k = 0; k < D.NK; k++) for (let r = 0; r < S.ROWS; r++) for (let c = 0; c < S.COLS; c++) if (D.lit(k, r, c)) fp.push(D.US(r), 0, D.XS(c), D.US(r), D.LEN, D.XS(c) + D.LEN * D.TK[k]);
  fan = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(fp, 3)), new THREE.LineBasicMaterial({ color: 0x2f6fb8, transparent: true, opacity: 0.6, depthWrite: false })); G.add(fan);
  beams = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }), S.ROWS * S.COLS); beams.frustumCulled = false; G.add(beams);
  ticks.count = D.NK; stD(`${D.LEN}a · ${D.Q}a × ${D.PU}a · ${(100 * D.fill).toFixed(1)}%`); setX(xray); dirty = true;
}
function update() {
  const { dec, eot } = S.sun(YEAR, day), off = eot - 4 * (135 - LON), solar = kst + off, H = (solar - 720) / 4, th = adj ? off / 4 : 0, Hr = H - th, cd = Math.cos(dec * D2R), sd = Math.sin(dec * D2R);   // off = 진태양시 − 표준시(분), th = 막대를 돌린 각, Hr = 막대가 보는 해의 각
  // 막대를 지축 둘레로 th 만큼(해가 도는 쪽으로) 돌린 좌표축. 해의 방향을 화면 좌표(sw)와 막대 좌표(sl)로
  Nr.copy(N).multiplyScalar(Math.cos(th * D2R)).addScaledVector(E, -Math.sin(th * D2R)); Er.copy(E).multiplyScalar(Math.cos(th * D2R)).addScaledVector(N, Math.sin(th * D2R));
  G.quaternion.setFromRotationMatrix(M.makeBasis(P, Nr, Er)); groundMat.uniforms.uN.value.copy(Nr); groundMat.uniforms.uE.value.copy(Er);
  sw.set(0, 0, 0).addScaledVector(P, sd).addScaledVector(N, cd * Math.cos(H * D2R)).addScaledVector(E, -cd * Math.sin(H * D2R)); UW.value.copy(sw);
  sl.set(sd, cd * Math.cos(Hr * D2R), -cd * Math.sin(Hr * D2R)); U.uS.value.copy(sl);
  const alt = Math.asin(sw.y) / D2R; U.uDay.value = smooth(0, 4, alt);
  D.render(out, Hr, dec); tex.needsUpdate = true; for (let r = 0; r < S.ROWS; r++) for (let c = 0; c < S.COLS; c++) cell[(S.ROWS - 1 - r) * S.COLS + c] = 255 * D.level(out, r, c); ctex.needsUpdate = true;
  shadow.set(-sw.x, 0, -sw.z).multiplyScalar(HC / Math.max(sw.y, 0.15));
  // 빛줄기: 열린 틈마다, 틈에서 바닥까지 해의 반대쪽으로 뻗은 평행육면체
  let i = 0; const show = showRays && sw.y > 0.05 && sl.y > 0.05;
  for (let r = 0; r < S.ROWS; r++) for (let c = 0; c < S.COLS; c++, i++) {
    const lv = show ? D.level(out, r, c) * U.uDay.value : 0, wy = HC + SC * (D.US(r) * P.y + D.XS(c) * Er.y), t = wy / sw.y / SC; X.set(lv ? S.B : 0, 0, 0); Y.copy(sl).multiplyScalar(-t); Z.set(0, 0, S.A);
    beams.setMatrixAt(i, M.makeBasis(X, Y, Z).setPosition(D.US(r), 0, D.XS(c))); beams.setColorAt(i, col.setRGB(lv, 0.84 * lv, 0.5 * lv));
  }
  beams.instanceMatrix.needsUpdate = true; beams.instanceColor.needsUpdate = true;
  // 해와 그날의 길(지축 둘레의 원에서 지평선 위에 있는 부분), 숫자가 켜지는 구간, 표준시의 시각 눈금. 좌표는 돌리지 않은 축 (P, N, E)
  const H0 = Math.acos(Math.max(-1, Math.min(1, -Math.tan(F) * Math.tan(dec * D2R)))) / D2R, at = (h, r, v) => v.set(sd * r, cd * r * Math.cos(h * D2R), -cd * r * Math.sin(h * D2R));
  rise = 720 - 4 * H0 - off; set = 720 + 4 * H0 - off; at(H, RS, orb.position); halo.position.copy(orb.position); tag.position.copy(orb.position).addScaledVector(X.set(P.y, N.y, 0), 1.0); orb.userData.up = alt > -0.6;
  if (Math.round(kst) !== tagM) { tagM = Math.round(kst); tagT(S.label(tagM)); }
  for (const [ln, a0, a1] of [[arc, -H0, H0], [arcW, th - D.SPAN, th + D.SPAN]]) { const q = ln.geometry.attributes.position; for (let j = 0; j < q.count; j++) { at(a0 + (a1 - a0) * j / (q.count - 1), RS, X); q.setXYZ(j, X.x, X.y, X.z); } q.needsUpdate = true; }
  for (let k = 0; k < D.NK; k++) { at(D.HK(k) + th, RS, X); ticks.setMatrixAt(k, M.makeTranslation(X.x, X.y, X.z)); } ticks.instanceMatrix.needsUpdate = true;
  for (const s of hours) { const h = (s.userData.h * 60 + off - 720) / 4; s.userData.up = Math.abs(h) < H0 - 2; at(h, RS + 0.62, s.position); }
  const on = []; for (let k = 0; k < D.NK; k++) if (D.ideal(k, Hr) > 0.02) on.push(S.label(D.minuteOf(k)));
  stShow(alt <= 0 ? "해가 지평선 아래" : on.length ? on.join(" → ") + (on.length > 1 ? " (바뀌는 중)" : "") : `없음 (${S.label(D.minuteOf(0))} ~ ${S.label(D.minuteOf(D.NK - 1))} 에만)`);
  stSolar(`${S.label(solar)} (표준시 ${off >= 0 ? "+" : "−"} ${Math.abs(off).toFixed(1)}분)`); stRot(adj ? `${Math.abs(th).toFixed(2)}° (${th < 0 ? "동쪽" : "서쪽"}으로)` : "돌리지 않음 (진태양시가 찍힘)");
  stSun(`${dec >= 0 ? "+" : "−"}${Math.abs(dec).toFixed(1)}° · ${eot >= 0 ? "+" : "−"}${Math.abs(eot).toFixed(1)}분 · ${alt.toFixed(0)}°`);
}
const setPlay = (v) => { play = v; bPlay?.classList.toggle("on", v); }, setRays = (v) => { showRays = v; bR?.classList.toggle("on", v); dirty = true; };
function setX(v) { xray = v; bX?.classList.toggle("on", v); if (!barMat) return; barMat.uniforms.uOp.value = v ? 0.14 : 1; barMat.depthWrite = !v; fan.visible = v; }
const setTime = (m) => { kst = m; slT?.set(Math.round(m)); dirty = true; }, setDay = (d) => { day = d; slD?.set(d); dirty = true; };
const text = (t, w, c, s, o) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, map: canvasTex(w, 64, (g) => { g.font = '700 38px "Noto Sans KR", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; if (o) { g.lineWidth = 7; g.strokeStyle = o; g.strokeText(t, w / 2, 34); } g.fillStyle = c; g.fillText(t, w / 2, 34); }) })); sp.scale.set(s * w / 64, s, 1); return sp; };
const VIEWS = [{ n: "기본 (남서쪽에서)", az: -52, el: 27 }, { n: "숫자 정면 (서쪽에서)", az: -90, el: 68, zoom: 1.4, secret: true, c: [0, 0.2, -2.2] }, { n: "남쪽에서 (해의 길)", az: 0, el: 9, secret: true }, { n: "위에서", az: -90, el: 88, zoom: 1.2, secret: true, skip: true, c: [0, 1.4, -2] }, { n: "막대 가까이", az: -38, el: 46, zoom: 3.0, secret: true, skip: true, c: [0, HC - 0.5, 0.6] }, { n: "받침 (서쪽에서)", az: -90, el: 4, zoom: 2.4, secret: true, skip: true, c: [0, 1.5, 2.0] }];
const TABLE = [[20, 30], [30, 30], [60, 30], [30, 45], [60, 45]].map(([m, sp]) => { const d = S.design(m, sp); return `${sp === 30 ? "10~14시" : "9~15시"} · ${m}분: $L=${d.LEN}a$, 점 사이 $${d.Q}a\\times ${d.PU}a$, 빛 ${(100 * d.fill).toFixed(1)}%`; }).join("<br>");
export default {
  id: "sundial", name: "디지털 해시계", icon: "🌞", color: "#ffd76a", short: "서울의 해가 지나가면 그림자 속의 숫자가 바뀐다", how: "해의 하루를 따라가며 그림자 속의 숫자를 읽어 봐요", tint: 0x705010, noBadge: true, wide: 0.6,
  cam: { size: 6.4, w: 24, target: [0, 2.9, -1.2], elMin: -4 }, floorY: -0.03, beams: 0, stay: 6, travel: 5,
  views: VIEWS, lab: { time: (m) => { setPlay(false); setTime(m); }, day: (d) => setDay(d), xray: (v) => setX(v), rays: (v) => setRays(v), tris: () => G.children[0].geometry.attributes.position.count / 3 },
  steps: [
    { t: "그림자 속의 숫자", v: 0, act: "play", h: "유리병 위에 한쪽 끝을 얹은 막대에 <b>서울의 해</b>가 비치면 바닥에 막대의 그림자가 지고, 그 그림자 속에 <b>그때의 시각이 숫자로</b> 찍힙니다. 전기도, 움직이는 부품도 없습니다. 해가 뜰 때부터 질 때까지를 줄여서 보여 주며, 해가 밝게 칠한 구간을 지나는 동안 숫자가 바뀝니다. 숫자는 서쪽에 서서 바닥을 내려다볼 때 바로 읽힙니다(‘숫자 정면’을 누르면 그림자를 따라가며 보여 줍니다). 인터넷에서 널리 알려진 3D 프린트 디지털 해시계와 같은 꼴입니다." },
    { t: "방향을 고르는 통로", v: 4, act: "noon", h: `막대에는 밑면의 틈 하나마다 여러 방향의 <b>통로</b>가 부채꼴로 뚫려 있습니다(가까이에서 보면 통로 사이의 얇은 살이 보이고, 그 너머로 바닥이 들여다보입니다). 폭 $a$, 길이 $L$ 인 곧은 통로를 지나는 빛의 비율은, 통로와 빛의 기울기($\\tan$) 차를 $\\Delta$ 라 할 때<div class='eq'>$T=\\max\\!\\left(0,\\ 1-\\dfrac{L\\,|\\Delta|}{a}\\right)$</div>입니다. 30분 동안 해는 7.5° 움직이므로 $L\\ge a/\\tan 7.5°\\approx 7.6a$ 이면 이웃 시각의 빛은 한 줄기도 지나지 못합니다. 어떤 점이 11:30 에 켜져야 하면 그 방향의 통로만 뚫습니다. $T$ 가 서서히 줄기 때문에, 숫자가 바뀌는 사이에는 앞뒤 숫자가 <b>겹쳐</b> 보입니다.` },
    { t: "왜 북극성 쪽으로 기울일까", v: 2, act: "season", h: `막대를 서울의 위도 <b>37.6°</b> 만큼 기울여 길이 방향을 지축 $\\vec p$ 와 나란히 두었습니다. 윗면이 보는 쪽을 $\\vec n$, 서쪽을 $\\vec w$ 라 하면 해의 방향은<div class='eq'>$\\vec s=\\cos\\delta\\,(\\cos H\\,\\vec n+\\sin H\\,\\vec w)+\\sin\\delta\\,\\vec p$</div>이고, 시간각 $H$ 는 한 시간에 15° 씩 늘어납니다. 동서 기울기 $\\tan H$ 에는 적위 $\\delta$ 가 없으므로 <b>같은 통로를 한 해 내내</b> 씁니다. 하지와 동지를 번갈아 눌러, 해의 길이 높아지고 낮아져도 숫자가 남는 것을 확인해 보세요.` },
    { t: "점이 길쭉하고 드문 까닭", v: 1, act: "noon", h: `빛은 통로 속에서 지축 방향으로 $L\\tan\\delta/\\cos H$ 만큼 비껴갑니다. 하지와 동지($\\delta=\\pm 23.4°$)에도 지나가도록 틈을 남북으로 길게($6a$) 내고 홈을 그만큼 벌렸으므로, 남북으로 이웃한 점 사이를 띄워야 합니다. 또 점 하나의 통로들은 윗면에서 넓은 부채꼴이 되는데, 이웃 점의 부채꼴과 겹치면 통로를 갈아탄 빛이 꺼져야 할 점을 켭니다. 그래서 간격이 촘촘할수록, 또 켜지는 동안이 길수록 점이 드물어집니다.<div class='eq'>${TABLE}</div>바닥은 수평이므로 숫자는 해가 낮을수록 길게 늘어나고, 그림자와 함께 바닥 위를 옮겨 다닙니다.` },
    { t: "시계에 맞추기", v: 5, act: "play", h: `해시계가 가리키는 것은 해가 실제로 있는 자리, 곧 <b>진태양시</b>입니다. 우리나라 시계는 동경 135° 에 맞춰져 있어 동경 127° 인 서울에서는 해가 약 32분 늦게 남중하고, 여기에 <b>균시차</b>가 한 해 동안 −14분에서 +16분까지 더해집니다. 그런데 막대를 길이 방향의 축 둘레로 $\\theta$ 만큼 돌리면 막대가 보는 해의 각이 $H-\\theta$ 가 되어, 찍히는 숫자가 $4\\theta$ 분만큼 옮겨집니다.<div class='eq'>$\\theta=\\dfrac{\\text{진태양시}-\\text{표준시}}{4\\text{분}}\\,°$</div>‘표준시에 맞춰 막대 돌리기’를 켜면 그날의 $\\theta$ 만큼 돌려 <b>시계와 같은 숫자</b>가 찍히고, 끄면 진태양시가 찍힙니다.` },
    { t: "팰코너의 정리", v: 0, act: "play", h: "‘세 방향 그림자’ 조각은 세 방향의 그림자를 정해 만든 것입니다. 방향을 한없이 늘리면 어떨까요? 케네스 팰코너는 1986년 논문에서, 방향마다 그림자를 마음대로 정해 두어도 <b>거의 모든 방향에서</b> (넓이 0 인 차이만 빼고) 바로 그 그림자를 내는 집합이 있음을 증명했고, 이듬해 이를 ‘디지털 해시계’라 불렀습니다. 다만 그 집합은 한없이 잘게 부서진 꼴이라 만들 수 없습니다. 이 막대는 몇 방향만 가려내는, 만들 수 있는 근사입니다." },
  ],
  init(g) {
    G = new THREE.Group(); G2 = new THREE.Group(); G2.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(P, N, E)); g.add(G, G2);
    // 바닥(무광 흰색)과 방위
    g.add(new THREE.Mesh(new THREE.CircleGeometry(14, 96).rotateX(-Math.PI / 2), groundMat));
    const comp = new THREE.Mesh(new THREE.PlaneGeometry(27, 27).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(1024, 1024, (c, w) => {
      c.strokeStyle = "rgba(90,110,150,.35)"; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, w / 2, w * 0.462, 0, 7); c.stroke(); c.fillStyle = "rgba(70,90,130,.75)"; c.font = '700 40px "Noto Sans KR", sans-serif'; c.textAlign = "center"; c.textBaseline = "middle";
      [["북", 0.5, 0.06], ["남", 0.5, 0.94], ["동", 0.94, 0.5], ["서", 0.06, 0.5]].forEach(([t, x, y]) => c.fillText(t, x * w, y * w));
    }) })); comp.position.y = 0.01; g.add(comp);
    // 유리병(어깨와 목이 있는 회전체) · 뚜껑 · 기울어진 받침(쐐기) · 막대가 도는 축(굴대)
    const R0 = JAR[0], JH = JAR[1], prof = [[R0 * 0.9, 0.005], [R0, 0.07], [R0, 0.7 * JH], [R0 * 0.95, 0.82 * JH], [R0 * 0.84, 0.88 * JH], [R0 * 0.84, JH - 0.1]].map(([r, y]) => new THREE.Vector2(r, y));
    const jar = new THREE.Mesh(new THREE.LatheGeometry(prof, 64).translate(0, 0, JZ), flat(0xb9dbe6, { transparent: true, depthWrite: false })); jar.material.uniforms.uOp.value = 0.5;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(R0 * 0.9, R0 * 0.9, 0.12, 64).translate(0, JH - 0.06, JZ), flat(0xc0902f));
    const yt = (z) => yb(z) - 0.13 / Math.cos(F), wz = [JZ + 0.3, JZ - 0.42], wt = []; prism(wt, wz.flatMap((z, i) => (i ? [[-0.16, yt(z), z], [-0.16, JH, z]] : [[-0.16, JH, z], [-0.16, yt(z), z]])), wz.flatMap((z, i) => (i ? [[0.16, yt(z), z], [0.16, JH, z]] : [[0.16, JH, z], [0.16, yt(z), z]])));
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 24), flat(0x55504a)); rod.quaternion.setFromUnitVectors(V3(0, 1, 0), P); rod.position.set(0, HC, 0).addScaledVector(P, -JZ / Math.cos(F)).addScaledVector(N, -0.065);
    g.add(jar, lid, meshOf(wt, flat(0x4a3a30)), rod);
    // 기울기(= 위도)와 북극성 쪽의 표시: 막대의 낮은 끝에서 수평선과 막대 사이의 호, 높은 끝에서 지축 방향으로 뻗은 선
    const lm = new THREE.LineBasicMaterial({ color: 0x3b6ea8, transparent: true, opacity: 0.85 }), xw = -(HL * 0.3 + 0.35), lo = V3(xw, HC - (HL + TAIL) * Math.sin(F), (HL + TAIL) * Math.cos(F)), ap = [];
    for (let j = 0; j <= 24; j++) { const a = F * j / 24; ap.push(V3(xw, lo.y + 1.5 * Math.sin(a), lo.z - 1.5 * Math.cos(a))); }
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ap), lm), new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(xw, lo.y, lo.z - 2.1), lo, lo.clone().addScaledVector(P, 2.1)]), lm));
    const la = text("37.6°", 128, "#2c5a94", 0.55); la.position.set(xw, lo.y + 2.05 * Math.sin(F / 2), lo.z - 2.05 * Math.cos(F / 2)); g.add(la);
    const hi = V3(0, HC, 0).addScaledVector(P, HL + 0.1), pole = new THREE.Line(new THREE.BufferGeometry().setFromPoints([hi, hi.clone().addScaledVector(P, 1.9)]), new THREE.LineDashedMaterial({ color: 0x3b6ea8, dashSize: 0.16, gapSize: 0.1 })); pole.computeLineDistances(); g.add(pole);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 16), new THREE.MeshBasicMaterial({ color: 0x3b6ea8 })); tip.quaternion.setFromUnitVectors(V3(0, 1, 0), P); tip.position.copy(hi).addScaledVector(P, 2.0); g.add(tip);
    const lp = text("북극성 쪽", 220, "#e6eeff", 0.55, "rgba(30,24,60,.85)"); lp.position.copy(hi).addScaledVector(P, 2.6); g.add(lp);
    // 해, 해 곁의 시각(표준시), 해의 길과 눈금
    orb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 16), new THREE.MeshBasicMaterial({ color: 0xffdc5a })); G2.add(orb);
    halo = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTex(256, 256, (c, w) => { const gr = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, "rgba(255,225,130,.95)"); gr.addColorStop(0.25, "rgba(255,200,90,.45)"); gr.addColorStop(1, "rgba(255,180,60,0)"); c.fillStyle = gr; c.fillRect(0, 0, w, w); }) })); halo.scale.setScalar(3.4); G2.add(halo);
    const tc = document.createElement("canvas"); tc.width = 256; tc.height = 96; const tg = tc.getContext("2d"), tt = new THREE.CanvasTexture(tc); tt.colorSpace = THREE.SRGBColorSpace;
    tagT = (t) => { tg.clearRect(0, 0, 256, 96); tg.font = '800 60px "Noto Sans KR", sans-serif'; tg.textAlign = "center"; tg.textBaseline = "middle"; tg.lineWidth = 9; tg.strokeStyle = "rgba(20,12,40,.9)"; tg.strokeText(t, 128, 50); tg.fillStyle = "#ffe9a8"; tg.fillText(t, 128, 50); tt.needsUpdate = true; };
    tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tt, transparent: true, depthTest: false, depthWrite: false })); tag.scale.set(2.3, 0.86, 1); tag.renderOrder = 5; G2.add(tag);
    const ln = (n, c, o) => { const l = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o })); l.frustumCulled = false; G2.add(l); return l; };
    arc = ln(129, 0xffd76a, 0.45); arcW = ln(65, 0xfff3c4, 1);
    ticks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff1c0 }), 19); ticks.frustumCulled = false; G2.add(ticks);
    for (let h = 5; h <= 20; h++) { const sp = text(h + "시", 128, "#e6eeff", 0.55, "rgba(30,24,60,.85)"); sp.userData.h = h; hours.push(sp); G2.add(sp); }
    // 조절판
    slT = ui.slider("서울의 시각 (한국 표준시)", T0, T1, 1, Math.round(kst), S.label, (x) => { setPlay(false); kst = x; dirty = true; });
    bPlay = ui.button("▶ 하루를 흐르게 하기", () => setPlay(!play), true); bPlay.classList.toggle("on", play);
    ui.br(); const bJ = ui.button("표준시에 맞춰 막대 돌리기", () => { adj = !adj; bJ.classList.toggle("on", adj); dirty = true; }); bJ.classList.add("on");
    const bA = ui.button("숫자 또렷하게 (칸 덧칠)", () => { aid = !aid; groundMat.uniforms.uAid.value = aid ? 1 : 0; bA.classList.toggle("on", aid); }); bA.classList.add("on");
    ui.br(); bX = ui.button("막대 속 보기 (X-ray)", () => setX(!xray)); bR = ui.button("빛줄기 보기", () => setRays(!showRays));
    slD = ui.slider("날짜", 1, 365, 1, day, dateOf, (x) => { day = x; dirty = true; });
    for (const [t, d] of [["춘분", 79], ["하지", 172], ["추분", 266], ["동지", 356], ["오늘", TODAY]]) ui.button(t, () => setDay(d));
    ui.select("숫자가 바뀌는 간격", [[20, "20분 (점이 가장 드물다)"], [30, "30분"], [60, "60분 (점이 가장 촘촘하다)"]], D.stepMin, (v) => { D = S.design(+v, D.SPAN); build(); });
    ui.select("숫자가 켜지는 동안", [[30, "10시 ~ 14시"], [45, "9시 ~ 15시 (점이 더 드물다)"]], D.SPAN, (v) => { D = S.design(D.stepMin, +v); build(); });
    stShow = ui.stat("바닥에 찍힌 숫자"); stSolar = ui.stat("진태양시"); stRot = ui.stat("막대를 돌린 각"); stSun = ui.stat("해의 적위 · 균시차 · 고도"); stD = ui.stat("통로 길이 · 점 간격 · 닿는 빛");
    ui.note("서울(북위 37.57°, 동경 126.98°)의 해를 날짜에 맞춰 계산합니다. 해가 뜰 때부터 질 때까지를 줄여서 보여 주며, 숫자가 켜지는 동안에는 천천히 흐릅니다. 길이의 단위 a 는 틈의 폭입니다. ‘숫자 또렷하게’를 켜면 켜진 점의 칸을 주황빛으로 덧칠해 읽기 쉽게 합니다. 실제로 빛이 닿는 곳은 칸 가운데의 가늘고 흰 점뿐이며, 끄면 그것만 보입니다. 바닥의 밝기는 틈마다 빛줄기 24개를 막대 속의 모든 통로에 대해 추적한 결과이고, 해는 점광원으로 보았습니다(실제 시지름 0.53° 는 넣지 않았습니다).");
    build(); update();
  },
  step(s) {
    if (!s) return;
    setX(false); setPlay(s.act === "play");
    if (s.act === "noon") setTime(D.minuteOf((D.NK - 1) / 2)); else if (s.act === "season") { setTime(720); setDay(day === 172 ? 356 : 172); }
  },
  frame(dt, t, rig) {
    if (play) { const w = 4 * D.SPAN + 22, c = adj ? 720 : 720 - (rise + set - 1440) / 2; kst += dt * (Math.abs(kst - c) < w ? 13 : 55); if (kst > Math.min(T1, set + 30) || kst < Math.max(T0, rise - 30)) kst = Math.max(T0, rise - 30); slT.set(Math.round(kst)); dirty = true; }
    if (dirty) { update(); dirty = false; }
    const close = rig.zoom > 1.3 && rig.target.y < 1.2; if (!xray) { barMat.uniforms.uOp.value = close ? 0.28 : 1; barMat.depthWrite = !close; }   // 바닥을 가까이 볼 때는 막대가 숫자를 가리지 않게 비쳐 보이게 한다
    if (close && sw.y > 0.1) { const k = 1 - Math.exp(-dt * 3), m = Math.min(1, 10.5 / (shadow.length() + 1e-6)); rig.target.x += (shadow.x * m - rig.target.x) * k; rig.target.z += (shadow.z * m - rig.target.z) * k; }   // 그리고 그림자를 따라간다
    orb.visible = halo.visible = tag.visible = orb.userData.up && !close; const far = rig.zoom < 1.3; arc.visible = arcW.visible = ticks.visible = far; for (const s of hours) s.visible = far && s.userData.up;   // 가까이 볼 때는 해의 길과 눈금이 숫자를 가리지 않게
  },
};
