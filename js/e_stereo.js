// 숨은 입체 그림(무작위 점 입체도, ‘매직 아이’): 무늬 한 장 속에 입체가 숨어 있다. 팀블비·잉글리스·위튼(1994)의 대칭 알고리즘
// 눈과 화면 사이가 D, 숨은 점이 화면 뒤 d = (1 − μz)D 에 있으면, 두 눈에서 그 점으로 간 시선이 화면을 지나는 두 점 사이는 s = E d / (D + d) = E(1 − μz)/(2 − μz)
import { THREE, V3, ui } from "./core.js";
const TW = 960, TH = 624, PW = 6.4, PX = PW / TW, PH = TH * PX, Y0 = 2.3, MU = 1 / 3, DZ = 4.2;   // DZ: 해설 그림에서 눈과 판 사이(화면 단위)
let E = 240, shape = "heart", tex, cv, panel, relief, diagram, showDepth = false, showRelief = false;
const SH = {
  heart: ["하트", (x, y) => { const X = x * 1.25, Y = -y * 1.25 + 0.25, v = (X * X + Y * Y - 1) ** 3 - X * X * Y ** 3; return v < 0 ? 1 : 0; }],
  ring: ["도넛", (x, y) => { const r = Math.hypot(x, y), d = Math.abs(r - 0.55); return d < 0.25 ? Math.sqrt(1 - (d / 0.25) ** 2) : 0; }],
  steps: ["피라미드 계단", (x, y) => { const m = Math.max(Math.abs(x), Math.abs(y) * 1.2); return m < 0.9 ? Math.min(1, Math.floor((0.9 - m) / 0.18 + 1) / 5) : 0; }],
  word: ["글자 ‘3D’", null],
};
let wordMask = null;
function depthAt(px, py) {                                // 0(배경) ~ 1(가장 앞)
  const x = (px - TW / 2) / (TH * 0.42), y = (py - TH / 2) / (TH * 0.42);
  if (shape === "word") { if (!wordMask) { const c = document.createElement("canvas"); c.width = TW; c.height = TH; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.font = `900 ${TH * 0.62}px "Noto Sans KR", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("3D", TW / 2, TH * 0.53); wordMask = g.getImageData(0, 0, TW, TH).data; } return wordMask[(py * TW + px) * 4] / 255 > 0.5 ? 0.8 : 0; }
  return SH[shape][1](x, y);
}
// 무늬 띠: 화소 하나짜리 점은 화면에서 줄어들 때 엉키므로, 지름 6~16 화소의 둥근 얼룩을 깔아 둔다
const PW2 = 97; let patData = null;
function pattern() {
  if (patData) return patData; const c = document.createElement("canvas"); c.width = PW2; c.height = TH; const g = c.getContext("2d"); let k = 11; const r = () => ((k = (k * 16807) % 2147483647) / 2147483647);
  g.fillStyle = "#2a1f4a"; g.fillRect(0, 0, PW2, TH);
  for (let i = 0; i < 900; i++) { const x = r() * PW2, y = r() * TH, R = 3 + r() * 5; g.fillStyle = `hsl(${(r() * 360) | 0},${70 + r() * 25}%,${45 + r() * 30}%)`; for (const dx of [-PW2, 0, PW2]) { g.beginPath(); g.arc(x + dx, y, R, 0, 7); g.fill(); } }
  return (patData = g.getImageData(0, 0, PW2, TH).data);
}
const sep = (z) => Math.round((E * (1 - MU * z)) / (2 - MU * z));
function draw() {
  const g = cv.getContext("2d"), img = g.createImageData(TW, TH), d = img.data, pd = pattern(), same = new Int32Array(TW), col = new Uint8Array(TW * 3), Z = new Float32Array(TW);
    for (let y = 0; y < TH; y++) {
    for (let x = 0; x < TW; x++) { same[x] = x; Z[x] = depthAt(x, y); }
    for (let x = 0; x < TW; x++) {
      const s = sep(Z[x]); let left = x - ((s + (s & y & 1)) >> 1), right = left + s;
      if (left < 0 || right >= TW) continue;
      // 가려진 점: 두 시선 가운데 하나라도 더 앞의 면에 막히면 잇지 않는다
      let vis = true, t = 1, zt;
      do { zt = Z[x] + (2 * (2 - MU * Z[x]) * t) / (MU * E); vis = Z[x - t] < zt && Z[x + t] < zt; t++; } while (vis && zt < 1 && x - t >= 0 && x + t < TW);
      if (!vis) continue;
      let l = same[left];
      while (l !== left && l !== right) { if (l < right) { left = l; l = same[left]; } else { same[left] = right; left = right; l = same[left]; right = l; } }
      same[left] = right;
    }
    for (let x = TW - 1; x >= 0; x--) {
      if (same[x] === x) { const k = (y * PW2 + (x % PW2)) * 4; col[x * 3] = pd[k]; col[x * 3 + 1] = pd[k + 1]; col[x * 3 + 2] = pd[k + 2]; }   // 사슬의 첫 점은 무늬 띠에서 색을 가져온다
      else { col[x * 3] = col[same[x] * 3]; col[x * 3 + 1] = col[same[x] * 3 + 1]; col[x * 3 + 2] = col[same[x] * 3 + 2]; }
      const k = (y * TW + x) * 4;
      if (showDepth) { const v = 40 + 215 * Z[x]; d[k] = d[k + 1] = d[k + 2] = v; } else { d[k] = col[x * 3]; d[k + 1] = col[x * 3 + 1]; d[k + 2] = col[x * 3 + 2]; }
      d[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0); tex.needsUpdate = true;
}
function buildRelief(g) {
  if (relief) { g.remove(relief); relief.geometry.dispose(); }
  const NX = 240, NY = 156, geo = new THREE.PlaneGeometry(PW, PH, NX, NY), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const px = Math.min(TW - 1, Math.round((p.getX(i) / PW + 0.5) * (TW - 1))), py = Math.min(TH - 1, Math.round((0.5 - p.getY(i) / PH) * (TH - 1))); p.setZ(i, 0.9 * depthAt(px, py)); }
  geo.computeVertexNormals(); relief = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffd0e8, roughness: 0.5, metalness: 0.1, transparent: true, opacity: 0.92 }));
  relief.position.set(0, Y0, 0.05); relief.visible = showRelief; g.add(relief);
}
function buildDiagram(g) {
  if (diagram) { g.remove(diagram); diagram.traverse((o) => o.geometry?.dispose()); }
  diagram = new THREE.Group(); const Ew = E * PX, D = DZ, z = 1, d = (1 - MU * z) * D, P = V3(0.6, Y0, -d), eyes = [V3(-Ew / 2, Y0, D), V3(Ew / 2, Y0, D)], m = new THREE.LineBasicMaterial({ color: 0xffe27a });
  for (const e of eyes) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff })); b.position.copy(e); diagram.add(b);
    diagram.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([e, P]), m));
    const hit = e.clone().lerp(P, D / (D + d)); const s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), new THREE.MeshBasicMaterial({ color: 0xff5f9a })); s.position.copy(hit); diagram.add(s);
  }
  const pm = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshBasicMaterial({ color: 0x7cf0ff })); pm.position.copy(P); diagram.add(pm);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false })); far.position.set(0, Y0, -D); diagram.add(far);
  diagram.visible = false; g.add(diagram);
}
export default {
  id: "stereo", name: "숨은 입체 그림", icon: "👀", color: "#d9a8ff", short: "무작위 점 속에 입체가 숨어 있다", how: "화면 너머 먼 곳을 보듯 초점을 풀어 보세요", tint: 0x503070,
  cam: { size: 3.0, w: 7.2, target: [0, Y0, 0] }, floorY: 0, beams: 0.1, stay: 6, travel: 4,
  views: [{ n: "정면", az: 0, el: 0 }, { n: "위에서", az: 0, el: 80, secret: true, zoom: 0.55, c: [0, Y0, 0.6] }, { n: "비스듬히", az: 40, el: 18, secret: true, zoom: 0.75 }],
  steps: [
    { t: "무늬 속의 입체", v: 0, act: "plain", h: "알록달록한 점만 보입니다. 화면을 얼굴 가까이 두고 <b>화면 너머 먼 곳</b>을 보듯 초점을 풀어 보세요. 겹쳐 보이던 무늬가 맞물리는 순간 하트가 앞으로 떠오릅니다(30초쯤 걸릴 수 있습니다)." },
    { t: "숨은 모양", v: 2, act: "relief", h: "숨겨 둔 것은 이 <b>깊이 지도</b>입니다. 점 하나하나의 색은 무작위인데, 서로 같은 색이어야 하는 점들의 짝만 깊이에 맞춰 정해 두었습니다." },
    { t: "두 눈이 만나는 점", v: 1, act: "diagram", h: `두 눈이 화면 뒤의 한 점(하늘색)을 바라보면 시선이 화면을 서로 다른 두 곳(분홍)에서 지납니다. 눈 사이를 $E$, 눈과 화면 사이를 $D$, 점이 화면 뒤 $d$ 에 있으면 닮은 삼각형으로<div class='eq'>$s=\\dfrac{E\\,d}{D+d}$</div>입니다. 이 두 곳을 같은 색으로 칠하면 뇌는 그 색이 화면 뒤 $d$ 에 있다고 읽습니다.` },
    { t: "깊이와 간격", v: 0, act: "plain", h: `깊이 $z$(0 은 가장 먼 면, 1 은 가장 앞)를 $d=(1-\\mu z)D$ 로 정하면<div class='eq'>$s(z)=\\dfrac{E\\,(1-\\mu z)}{2-\\mu z}$</div>입니다. 앞으로 나온 곳일수록 같은 색 점의 간격이 좁습니다. 여기서는 $\\mu=\\tfrac13$ 이고, 처음 $E$ 는 240 화소(보통 화면에서 두 눈 사이쯤)입니다. 가장 먼 면의 무늬는 $E/2$ 마다 되풀이됩니다(팀블비·잉글리스·위튼, 1994).` },
    { t: "줄리스의 발견", v: 0, act: "plain", h: "무늬 한 장만으로는 어떤 모양도 보이지 않습니다. 그런데도 입체가 보인다는 것은 뇌가 <b>모양을 알아보기 전에</b> 두 눈의 차이로 깊이를 먼저 계산한다는 뜻입니다. 벨라 줄리스는 1960년 무작위 점 입체 쌍으로 이것을 처음 보였습니다." },
  ],
  init(g) {
    cv = document.createElement("canvas"); cv.width = TW; cv.height = TH; tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    panel = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); panel.position.set(0, Y0, 0); g.add(panel);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(PW + 0.25, PH + 0.25, 0.12), new THREE.MeshStandardMaterial({ color: 0x2a2236, roughness: 0.6 })); fr.position.set(0, Y0, -0.08); g.add(fr);
    draw(); buildRelief(g); buildDiagram(g);
    ui.select("숨은 모양", Object.entries(SH).map(([k, [n]]) => [k, n]), shape, (v) => { shape = v; draw(); buildRelief(g); });
    ui.slider("눈 사이 E", 160, 320, 5, E, (x) => `${x} 화소`, (x) => { E = x; draw(); buildDiagram(g); });
    ui.button("깊이 지도 보기", (b) => { showDepth = !showDepth; b.classList.toggle("on", showDepth); draw(); });
    ui.button("숨은 모양 세우기", (b) => { showRelief = !showRelief; b.classList.toggle("on", showRelief); relief.visible = showRelief; });
    ui.note("눈이 지치면 쉬세요. 초점을 풀기 어렵다면 화면에 손가락을 대고 손가락 너머를 보다가 손가락을 치워 보세요.");
  },
  step(s) { if (!s) return; showRelief = s.act === "relief"; if (relief) relief.visible = showRelief; if (diagram) diagram.visible = s.act === "diagram"; },
  frame() {},
};
export const stereoCanvas = () => cv;          // 검사용
