// 디지털 해시계: 다리로 받친 원통(그노몬)에 해가 비치면, 바닥에 진 원통의 그림자 속에 지금 시각이 숫자로 맺힌다.
// 원통은 시각마다 한 장씩 그 시각의 해 쪽으로 돌려 놓은 얇은 원판을 축 방향으로 쌓은 것이고, 원판마다 해 쪽으로 곧은 틈이 뚫려 있다(설계와 판정은 sundial.js).
// 바닥의 숫자는 따로 그린 것이 아니라, 해 노릇을 하는 평행광 하나가 원통의 틈을 지나며 만든 실제 그림자(그림자 맵)이다
import { THREE, V3, D2R, ui, canvasTex, smooth, renderer } from "./core.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { stlButton, addObject } from "./stl.js";
import * as S from "./sundial.js";
const T0 = 360, T1 = 1080, RS = 8.2, OBL = 23.44, PX = 11.5, PZ = S.LEN + 3.6, MID = (S.K - 1) / 2;   // 시각 조절의 범위(분), 해를 그려 둘 거리, 황도 경사, 바닥판의 크기
const BASE = new THREE.Color(0x8e959e), sdir = V3(0, 1, 0), tmp = V3(0, 0, 0);
let G, mats, bodyMat, slices, sun, orb, halo, tag, tagT, tagM = -1, rays, arc, arcW, ticks, hours = [], slT, slE, slDec, bPlay, bX, bR, chips = [], stA, stK, stD;
let min = 600, dec = 0, play = true, xray = false, showRays = false, explode = 0, dirty = true;
// 원의 일부(x1 ≤ x ≤ x2 인 띠)를 두께 depth 로 민 조각. 틈과 틈 사이를 이것으로 채운다
function strip(x1, x2, depth) {
  const n = Math.max(2, Math.ceil((x2 - x1) / 0.1)), y = (x) => Math.sqrt(Math.max(0, S.R * S.R - x * x)), sh = new THREE.Shape(), xs = Array.from({ length: n + 1 }, (_, i) => x1 + (x2 - x1) * i / n);
  xs.forEach((x, i) => (i ? sh.lineTo(x, -y(x)) : sh.moveTo(x, -y(x)))); for (let i = n; i >= 0; i--) if (y(xs[i]) > 1e-6) sh.lineTo(xs[i], y(xs[i])); sh.closePath();
  return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 1 });
}
function build(g) {
  G = new THREE.Group(); g.add(G);
  mats = S.SLOTS.map(() => new THREE.MeshStandardMaterial({ color: BASE.clone(), roughness: 0.72, metalness: 0.05, envMapIntensity: 0.25, side: THREE.DoubleSide }));
  bodyMat = new THREE.MeshStandardMaterial({ color: 0x808791, roughness: 0.74, metalness: 0.05, envMapIntensity: 0.25 });
  // 시각 k 의 원판들(숫자 칸마다 한 장씩)을 한 덩어리로
  slices = S.SLOTS.map((slot, k) => {
    const geos = [];
    for (let c = 0; c < S.COLS; c++) {
      if (S.blank(c)) continue; let x = -S.R;
      for (const s of [...S.slits(k, c), { lo: S.R, hi: S.R }]) { if (s.lo - x > 1e-4) geos.push(strip(x, s.lo, S.TS).rotateZ(-slot.a * D2R).translate(0, S.GY, S.sliceZ(c, k))); x = Math.max(x, s.hi); }
    }
    const m = new THREE.Mesh(mergeGeometries(geos), mats[k]); m.castShadow = true; G.add(m); return m;
  });
  // 글자 사이의 막힌 구간, 양 끝의 마개, 다리와 발
  const body = [], zc = S.LEN / 2 + 0.1;
  for (let c = 0; c < S.COLS; c++) if (S.blank(c)) body.push(strip(-S.R, S.R, S.GAP).translate(0, S.GY, S.colZ(c) - S.GAP));
  for (const sd of [-1, 1]) body.push(new THREE.CylinderGeometry(S.R, S.R, 0.2, 48).rotateX(Math.PI / 2).translate(0, S.GY, sd * zc), new THREE.BoxGeometry(S.R * 0.9, S.GY, 0.26).translate(0, S.GY / 2, sd * (zc + 0.08)), new THREE.BoxGeometry(S.R * 1.5, 0.16, 0.72).translate(0, 0.08, sd * (zc + 0.08)));
  const bm = new THREE.Mesh(mergeGeometries(body.map((b) => (b.index ? b.toNonIndexed() : b))), bodyMat); bm.castShadow = true; G.add(bm);
}
function update() {
  const H = (min - 720) / 4, cd = Math.cos(dec * D2R), alt = Math.asin(Math.max(-1, Math.min(1, cd * Math.cos(H * D2R)))) / D2R;
  sdir.set(cd * Math.sin(H * D2R), cd * Math.cos(H * D2R), Math.sin(dec * D2R));
  sun.position.copy(sun.target.position).addScaledVector(sdir, 18); sun.intensity = 3.2 * smooth(0, 5, alt);
  orb.position.copy(sdir).multiplyScalar(RS); halo.position.copy(orb.position); tag.position.copy(orb.position); tag.position.y += 0.95; orb.visible = halo.visible = tag.visible = alt > -1;
  if (Math.round(min) !== tagM) { tagM = Math.round(min); tagT(S.label(tagM)); }
  const at = (h, r, v) => v.set(cd * r * Math.sin(h * D2R), cd * r * Math.cos(h * D2R), Math.sin(dec * D2R) * r);
  for (const [ln, a0, a1] of [[arc, -90, 90], [arcW, -S.SPAN, S.SPAN]]) { const q = ln.geometry.attributes.position; for (let j = 0; j < q.count; j++) { at(a0 + (a1 - a0) * j / (q.count - 1), RS, tmp); q.setXYZ(j, tmp.x, tmp.y, tmp.z); } q.needsUpdate = true; }
  S.SLOTS.forEach((s, k) => { at(s.a, RS, tmp); ticks.setMatrixAt(k, new THREE.Matrix4().makeTranslation(tmp.x, tmp.y, tmp.z)); }); ticks.instanceMatrix.needsUpdate = true;
  for (const sp of hours) at((sp.userData.h - 12) * 15, RS + 0.55, sp.position);
  // 지금 해에 가장 가까운 시각의 원판, 그 틈과 어긋난 각 Δ, 닫힌 식으로 본 통과율
  let kn = 0; S.SLOTS.forEach((s, k) => { if (Math.abs(H - s.a) < Math.abs(H - S.SLOTS[kn].a)) kn = k; });
  const dl = H - S.SLOTS[kn].a, T = alt > 0 ? S.ideal(dl) : 0, ax = [S.axial(dec, 2.96), S.axial(dec, 2.25)];
  chips.forEach((b, k) => b.classList.toggle("on", k === kn && Math.abs(dl) <= 0.5));
  stA(`${H >= 0 ? "+" : "−"}${Math.abs(H).toFixed(1)}° · 고도 ${alt.toFixed(0)}°`); stK(T > 0 ? `${S.SLOTS[kn].label} 의 틈 · ${(100 * T).toFixed(0)}%` : "없음 (어느 틈과도 6.5° 넘게 어긋남)");
  stD(ax[1] <= 0 ? "0% (원판을 벗어남)" : `${(100 * ax[0]).toFixed(0)} ~ ${(100 * ax[1]).toFixed(0)}%`);
  // 빛줄기: 지금 열린 틈의 가운데를 지나 바닥까지
  const p = []; if (showRays && T > 0 && ax[1] > 0) for (let c = 0; c < S.COLS; c++) if (!S.blank(c)) for (const s of S.slits(kn, c)) {
    const a = S.SLOTS[kn].a * D2R, x = s.u * Math.cos(a), y = S.GY - s.u * Math.sin(a), z = S.sliceZ(c, kn) + S.TS / 2, t = y / sdir.y;
    p.push(x + sdir.x * 3, y + sdir.y * 3, z + sdir.z * 3, x - sdir.x * t, 0.02, z - sdir.z * t);
  }
  rays.geometry.dispose(); rays.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); rays.material.opacity = 0.2 + 0.5 * T; rays.visible = p.length > 0;
}
const setPlay = (v) => { play = v; bPlay?.classList.toggle("on", v); }, setTime = (m) => { min = m; slT?.set(Math.round(m)); dirty = true; };
const setX = (v) => { xray = v; bX?.classList.toggle("on", v); for (const m of [...mats, bodyMat]) { m.transparent = v; m.opacity = v ? 0.3 : 1; m.depthWrite = !v; m.needsUpdate = true; } };
const setRays = (v) => { showRays = v; bR?.classList.toggle("on", v); dirty = true; }, setDec = (d) => { dec = d; slDec?.set(d); dirty = true; };
function setExplode(e) {
  explode = e; slE?.set(Math.round(e * 100)); slices.forEach((m, k) => { m.position.y = e * (k - MID) * 0.85; });
  mats.forEach((m, k) => (e > 0.05 ? m.color.setHSL(0.56 + k * 0.065, 0.55, 0.58) : m.color.copy(BASE)));
}
// 출력용: 원판 묶음과 몸통을 모두 모은다(1 = 10 mm). 조각들이 면을 맞대고 겹쳐 있는 묶음이라 슬라이서에서 합쳐야 한다
function printable() { const e = explode; setExplode(0); const list = addObject([], G); setExplode(e); return { file: "digital-sundial", list, mm: 10, warn: "맞닿은 조각의 묶음(슬라이서에서 합치기)" }; }
const VIEWS = [{ n: "기본", az: 65, el: 23 }, { n: "그림자 정면", az: 90, el: 30, zoom: 1.75, secret: true, c: [0, 0.9, 0] }, { n: "원통 가까이", az: 38, el: 14, zoom: 1.6, secret: true, skip: true, c: [0, S.GY - 0.7, 0] }, { n: "위에서", az: 90, el: 86, zoom: 1.25, secret: true, skip: true, c: [0, 0, 0] }];
export default {
  id: "sundial", name: "디지털 해시계", icon: "🌞", color: "#ffd76a", short: "해가 가면 그림자 속의 숫자가 바뀐다", how: "해를 움직여 그림자 속의 숫자를 읽어 봐요", tint: 0x705010, noBadge: true, wide: 0.6, solo: true,
  cam: { size: 5.6, w: 20, target: [0, 3.1, 0], elMin: -4 }, floorY: -0.24, beams: 0, stay: 6, travel: 5,
  views: VIEWS, lab: { time: (m) => { setPlay(false); setTime(m); }, dec: (d) => setDec(d), explode: (e) => setExplode(e), xray: (v) => setX(v), rays: (v) => setRays(v), printable },
  steps: [
    { t: "그림자 속의 숫자", v: 0, act: "play", h: "다리로 받친 원통에 해가 비치면 바닥에 원통의 <b>그림자</b>가 지고, 그 그림자 속에 <b>지금 시각이 숫자로</b> 맺힙니다. 전기도, 움직이는 부품도 없습니다. 해가 동쪽에서 떠서 머리 위를 지나 서쪽으로 지는 하루를 줄여서 보여 주며, 10시부터 14시까지 40분마다 숫자가 바뀝니다. 바닥의 숫자는 따로 그린 것이 아니라 원통의 틈을 지난 빛이 만든 그림자 그대로입니다. ‘그림자 정면’을 누르면 숫자를 크게 볼 수 있습니다." },
    { t: "방향을 고르는 틈", v: 0, act: "explode", h: `원통은 얇은 <b>원판</b>을 쌓은 것이고(‘분해 보기’로 펼쳐 놓았습니다), 원판마다 곧은 <b>틈</b>이 한 방향으로 뚫려 있습니다. 틈의 폭을 $w$, 원판을 가로지르는 길이를 $L$ 이라 하면, 틈과 $\\Delta$ 만큼 어긋난 빛은 지나는 동안 $L\\tan\\Delta$ 만큼 옆으로 밀려 벽에 막히므로 통과하는 비율은<div class='eq'>$T=\\max\\!\\left(0,\\ 1-\\dfrac{L\\tan|\\Delta|}{w}\\right)$</div>입니다. 여기서는 틈마다 $w=L\\tan 6.5°$ 로 잡았으므로 6.5° 넘게 어긋난 빛은 한 줄기도 지나지 못합니다. 그래서 원판 하나는 <b>한 시각의 해만</b> 통과시킵니다.` },
    { t: "원판 일곱 장이 한 칸", v: 2, act: "xray", h: `해는 지축 둘레를 한 시간에 15°, 곧 40분에 <b>10°</b> 돕니다. 그래서 10:00 부터 14:00 까지 일곱 시각의 원판을 10° 씩 돌려 가며 나란히 붙여 숫자의 한 칸을 만들었습니다. 반투명하게 한 원통 속으로, 지금 열린 틈을 지나는 빛줄기가 보입니다. 줄 $r$ 의 점이 바닥의 $x=(r-2)p-h\\tan H$ 에 찍히도록 ($h$ 는 축의 높이, $H$ 는 해의 각) 틈을 축에서 $(r-2)\\,p\\cos H$ 만큼 비껴 뚫었으므로, 숫자는 일그러지지 않고 그림자와 함께 옮겨 갑니다. 이웃한 두 시각의 한가운데($\\Delta=5°$)에서는 두 숫자가 23% 의 밝기로 겹쳐 보입니다.` },
    { t: "계절의 한계", v: 1, act: "dec", h: `이 구조에는 뚜렷한 한계가 있습니다. 해가 축에 수직인 평면을 벗어나면(적위 $\\delta\\neq 0$) 빛은 틈을 지나는 동안 축 방향으로 $L\\tan\\delta$ 만큼 비껴가는데, 원판의 두께 $t$ 는 $L$ 의 $1/30$ 남짓뿐입니다.<div class='eq'>$L\\tan|\\delta|\\ \\ge\\ t\\ \\Longrightarrow\\ $ 그 원판만으로는 빛이 지나지 못한다 $\\quad(|\\delta|\\gtrsim 1.9°\\sim 2.5°)$</div>이웃 원판의 같은 자리에도 틈이 뚫려 있어 길이 이어지는 점은 조금 더 버티지만, 적위 3° 에서는 가는 흔적만 남고 하지 · 동지에는 아무것도 남지 않습니다. 적위는 춘분 · 추분 무렵 하루에 약 0.4° 씩 변하므로, 이 원통이 숫자를 보여 주는 것은 <b>춘분과 추분 앞뒤 닷새 남짓</b>뿐입니다. ‘해의 적위’를 움직여 숫자가 사라지는 것을 확인해 보세요. 한 해 내내 쓰려면 $t\\ge L\\tan 23.4°\\approx 0.43L$ 이어야 하므로 원통이 열 배 넘게 길어집니다.` },
    { t: "어디에 어떻게 놓나", v: 0, act: "play", h: "원통의 축은 <b>지축과 나란해야</b> 합니다. 그래야 해가 축 둘레를 고르게(한 시간에 15°) 돕니다. 이 그림처럼 축이 수평이고 해가 머리 위를 지나는 것은 <b>적도에서 춘분날</b>의 모습입니다. 북위 37.5° 인 서울이라면 바닥판과 원통을 통째로 기울여 축의 북쪽 끝을 37.5° 들어 올려야 합니다. 또 해시계가 가리키는 것은 해가 실제로 있는 자리(진태양시)이므로, 경도와 균시차만큼 시계와 차이가 납니다." },
    { t: "팰코너의 정리", v: 0, act: "play", h: "‘세 방향 그림자’ 조각은 세 방향의 그림자를 정해 만든 것입니다. 방향을 한없이 늘리면 어떨까요? 케네스 팰코너는 1986년 논문에서, 방향마다 그림자를 마음대로 정해 두어도 <b>거의 모든 방향에서</b> (넓이 0 인 차이만 빼고) 바로 그 그림자를 내는 집합이 있음을 증명했고, 이듬해 이를 ‘디지털 해시계’라 불렀습니다. 다만 그 집합은 한없이 잘게 부서진 꼴이라 만들 수 없습니다. 이 원통은 일곱 방향만 가려내는, 만들 수 있는 근사입니다." },
  ],
  init(g) {
    build(g);
    // 바닥판(무광 흰색)과 방위. 글자는 서쪽에 서서 동쪽을 볼 때 바로 읽힌다(왼쪽이 북)
    const plate = new THREE.Mesh(new THREE.BoxGeometry(PX, 0.24, PZ), new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.96, metalness: 0, envMapIntensity: 0.1 })); plate.position.y = -0.121; plate.receiveShadow = true; g.add(plate);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(PZ, PX).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0, envMapIntensity: 0.1, map: canvasTex(Math.round(1024 * PZ / PX), 1024, (c, w, h) => {
      c.fillStyle = "#f1f3f5"; c.fillRect(0, 0, w, h); c.fillStyle = "#aab4c0"; c.font = '700 54px "Noto Sans KR", sans-serif'; c.textAlign = "center"; c.textBaseline = "middle";
      [["동", 0.5, 0.045], ["서", 0.5, 0.955], ["북", 0.035, 0.5], ["남", 0.965, 0.5]].forEach(([t, x, y]) => c.fillText(t, x * w, y * h));
    }) })); top.position.y = 0.002; top.receiveShadow = true; g.add(top);
    // 해: 평행광 하나. 그림자 맵이 원통의 틈까지 가려낼 만큼 촘촘해야 한다
    sun = new THREE.DirectionalLight(0xfffaf0, 3); sun.castShadow = true; const res = renderer.capabilities.maxTextureSize >= 4096 ? 4096 : 2048; sun.shadow.mapSize.set(res, res);
    Object.assign(sun.shadow.camera, { left: -6.6, right: 6.6, top: 6.6, bottom: -6.6, near: 1, far: 42 }); sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.006; sun.target.position.set(0, 2.2, 0); g.add(sun, sun.target);
    orb = new THREE.Mesh(new THREE.SphereGeometry(0.4, 32, 16), new THREE.MeshBasicMaterial({ color: 0xfde047 })); g.add(orb);
    halo = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTex(256, 256, (c, w) => { const gr = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, "rgba(255,225,130,.95)"); gr.addColorStop(0.25, "rgba(255,200,90,.45)"); gr.addColorStop(1, "rgba(255,180,60,0)"); c.fillStyle = gr; c.fillRect(0, 0, w, w); }) })); halo.scale.setScalar(3.2); g.add(halo);
    const tc = document.createElement("canvas"); tc.width = 256; tc.height = 96; const tg = tc.getContext("2d"), tt = new THREE.CanvasTexture(tc); tt.colorSpace = THREE.SRGBColorSpace;
    tagT = (t) => { tg.clearRect(0, 0, 256, 96); tg.font = '800 60px "Noto Sans KR", sans-serif'; tg.textAlign = "center"; tg.textBaseline = "middle"; tg.lineWidth = 9; tg.strokeStyle = "rgba(20,12,40,.9)"; tg.strokeText(t, 128, 50); tg.fillStyle = "#ffe9a8"; tg.fillText(t, 128, 50); tt.needsUpdate = true; };
    tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tt, transparent: true, depthTest: false, depthWrite: false })); tag.scale.set(2.1, 0.79, 1); tag.renderOrder = 5; g.add(tag);
    // 해의 길(반원)과 숫자가 켜지는 구간, 일곱 시각의 자리, 시각 눈금
    const ln = (n, c, o) => { const l = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o })); l.frustumCulled = false; g.add(l); return l; };
    arc = ln(129, 0xffd76a, 0.4); arcW = ln(65, 0xfff3c4, 1);
    ticks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff1c0 }), S.K); ticks.frustumCulled = false; g.add(ticks);
    for (let h = 6; h <= 18; h++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, opacity: 0.9, map: canvasTex(128, 64, (c) => { c.font = '700 40px "Noto Sans KR", sans-serif'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#cfe0ff"; c.fillText(h + "시", 64, 34); }) })); sp.scale.set(1.0, 0.5, 1); sp.userData.h = h; hours.push(sp); g.add(sp); }
    rays = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.45, depthWrite: false })); rays.frustumCulled = false; g.add(rays);
    // 조절판
    slT = ui.slider("해의 시각 (진태양시)", T0, T1, 1, Math.round(min), S.label, (x) => { setPlay(false); min = x; dirty = true; });
    chips = S.SLOTS.map((s) => ui.button(s.label, () => { setPlay(false); setTime(s.min); }));
    ui.br(); bPlay = ui.button("▶ 하루를 흐르게 하기", () => setPlay(!play), true); bPlay.classList.toggle("on", play);
    bX = ui.button("반투명 (X-ray)", () => setX(!xray)); bR = ui.button("빛줄기 보기", () => setRays(!showRays));
    slE = ui.slider("분해 보기", 0, 100, 1, 0, (x) => `${x}%`, (x) => setExplode(x / 100));
    slDec = ui.slider("해의 적위 (계절)", -OBL, OBL, 0.02, dec, (x) => `${x >= 0 ? "+" : "−"}${Math.abs(x).toFixed(2)}°`, (x) => { dec = x; dirty = true; });
    for (const [t, d] of [["춘분 · 추분", 0], ["하지", OBL], ["동지", -OBL]]) ui.button(t, () => setDec(d));
    stA = ui.stat("해의 각 (시간각) · 고도"); stK = ui.stat("빛이 지나는 틈 · 통과율"); stD = ui.stat("적위 때문에 남는 빛");
    stlButton(printable, "화면의 1 을 10 mm 로 옮깁니다(원통 지름 약 30 mm, 길이 약 107 mm, 틈의 폭 2.6 ~ 3.4 mm, 원판 두께 1 mm). 조각들이 면을 맞대고 겹쳐 있는 묶음이므로 슬라이서에서 하나로 합쳐야 하며, 실제로 뽑히는지는 확인하지 못했습니다.");
    ui.note("바닥의 숫자는 평행광 하나의 그림자 맵(4096²)으로 계산한 실제 그림자입니다. 해는 점광원으로 보았으므로(실제 시지름 0.53° 는 넣지 않았습니다) 틈의 가장자리가 실제보다 또렷합니다. ‘통과율’과 ‘남는 빛’은 닫힌 식으로 따로 계산한 값입니다.");
    update();
  },
  step(s) {
    if (!s) return;
    setX(s.act === "xray"); setRays(s.act === "xray"); setPlay(s.act === "play"); setExplode(s.act === "explode" ? 1 : 0); if (s.act !== "dec") setDec(0);
    if (s.act === "xray" || s.act === "explode") setTime(S.SLOTS[4].min); else if (s.act === "dec") setTime(720);
  },
  frame(dt, t, rig) {
    if (play) { min += dt * (Math.abs(min - 720) < 4 * S.SPAN + 20 ? 16 : 70); if (min > T1) min = T0; slT.set(Math.round(min)); dirty = true; }
    if (dirty) { update(); dirty = false; }
    const far = rig.zoom < 1.45; arc.visible = arcW.visible = ticks.visible = far; for (const sp of hours) sp.visible = far;   // 가까이 볼 때는 해의 길과 눈금이 숫자를 가리지 않게
  },
};
