// 세 방향 그림자: 세 글자 기둥의 교집합. 조각을 돌리면 벽의 그림자도 함께 움직인다
import { THREE, V3, glyph, pillar, meet, glossy, glass, ui, smooth, calm } from "./core.js";
import { stlButton, sdf2, march } from "./stl.js";
const H = 2.6, D = 2.7, M = [glossy(0xffb92e), glossy(0xff4f9a), glossy(0x3f9dff)], COL = [0xffc94a, 0xff70b0, 0x7cc4ff];
// 앞(z축) · 오른쪽(x축) · 위(y축) 에서 본 글자 기둥의 방향
const ROT = [new THREE.Matrix4(), new THREE.Matrix4().makeRotationY(Math.PI / 2), new THREE.Matrix4().makeRotationX(-Math.PI / 2)];
// 벽: 뒤(z = −D) · 왼쪽(x = −D) · 바닥(y = −D) 으로 납작하게
const FLAT = [new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, -D, 0, 0, 0, 1), new THREE.Matrix4().set(0, 0, 0, -D, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1), new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 0, -D, 0, 0, 1, 0, 0, 0, 0, 1)];
const PRE = ["GEB", "EBS", "SOS", "GPS", "USB", "BED"];
let G, cur = null, body, sh = [], txt = "GEB", stat, say, api, spin = null, ang = 0;
function build() {
  const ch = [...txt.toUpperCase().replace(/\s/g, "")].slice(0, 3), L = ch.map((c) => glyph(c, true)); if (L.length < 3 || L.some((x) => !x)) { say.textContent = "글자를 세 개 써 주세요."; return; }
  if (body) { body.geometry.dispose(); G.remove(body); }
  const P = L.map((g, i) => pillar(g, H + 0.5 + i * 0.1, H * (1 + i * 0.003), H * (1 + i * 0.004), ROT[i], M[i]));
  cur = { L, ch };
  body = meet(meet(P[0], P[1]), P[2]); G.add(body); sh.forEach((s) => { s.geometry = body.geometry; });
  // 일치율: 잘게 나눈 칸으로 세 그림자를 다시 세어 본다
  const N = 44, c = (i) => (i + 0.5) / N - 0.5, T = L.map((g) => { const a = new Uint8Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) a[y * N + x] = g.at(c(x), c(y)); return a; }), S = T.map(() => new Uint8Array(N * N));
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) if (T[0][y * N + x]) for (let z = 0; z < N; z++) { const b = y * N + (N - 1 - z), t = (N - 1 - z) * N + x; if (T[1][b] && T[2][t]) S[0][y * N + x] = S[1][b] = S[2][t] = 1; }
  const sum = (A) => A.reduce((s, a) => s + a.reduce((p, q) => p + q, 0), 0), r = sum(S) / sum(T); stat(`${Math.round(r * 100)} %`);
  say.innerHTML = r > 0.985 ? "세 그림자가 모두 <b>완전한 글자</b>입니다." : "글자 셋은 둘일 때보다 훨씬 까다로워 일부가 비었습니다. 획이 굵고 꽉 찬 글자가 잘 됩니다.";
  ch.forEach((k, i) => api.relabel(i, `${["앞", "오른쪽", "위"][i]}: ${k}`));
}
// 출력용: 세 글자 기둥의 교집합을 부호 거리로 다시 그려(사면체 행진법) 닫힌 입체로 만든다
const IR = ROT.map((m) => m.clone().invert());
export function printable() {
  const { L, ch } = cur, mm = 40 / H, h = 0.5 / mm, F = L.map((g) => sdf2(g)), q = new THREE.Vector3(), sx = (i) => H * (1 + i * 0.003), sy = (i) => H * (1 + i * 0.004), len = (i) => (H + 0.5 + i * 0.1) / 2;
  const f = (x, y, z) => { let v = 1e9; for (let i = 0; i < 3; i++) { q.set(x, y, z).applyMatrix4(IR[i]); v = Math.min(v, F[i](q.x / sx(i), q.y / sy(i)) * sx(i), len(i) - Math.abs(q.z)); } return v; };
  const e = H / 2 + 0.1, list = march([], f, [-e, -e, -e], [e, e, e], h);
  return { file: `triple-${ch.join("")}`, list, mm };
}
export default {
  id: "triple", name: "세 방향 그림자", icon: "🧊", color: "#ffc94a", short: "앞 · 옆 · 위, 그림자가 모두 다른 글자", how: "글자 세 개로 나만의 조각을 만들어요", tint: 0x806010,
  cam: { size: 3.9, w: 8, target: [-0.3, -0.3, -0.3] }, floorY: -2.95, stay: 2.6, travel: 4, first: 3,
  views: [{ n: "앞", az: 0, el: 0 }, { n: "오른쪽", az: 90, el: 0 }, { n: "위", az: 0, el: 90 }, { n: "한눈에", az: 45, el: 28, secret: true }],
  steps: [
    { t: "조각 하나, 글자 셋", v: 3, h: "가운데 조각에 세 방향에서 빛을 비추면 벽마다 <b>다른 글자 그림자</b>가 생깁니다. 이런 조각은 책 『괴델, 에셔, 바흐』의 표지로 유명합니다." },
    { t: "세 기둥의 교집합", v: 3, h: "세 글자를 각 방향으로 뽑은 기둥이 모두 겹치는 곳만 남깁니다.<div class='eq'>$S=\\{(x,y,z)\\mid (x,y)\\in A,\\ (z,y)\\in B,\\ (x,z)\\in C\\}$</div>" },
    { t: "돌리면 무너진다", v: 3, act: "spin", h: "조각을 돌리면 그림자가 뭉개졌다가 딱 맞는 각에서 다시 글자가 됩니다. 그림자는 <b>정사영</b>이라 방향이 조금만 달라져도 모양이 바뀝니다." },
    { t: "CT 촬영의 원리", v: 3, h: "거꾸로 <b>아주 많은 방향의 그림자</b>를 모으면 원래 모양을 알아낼 수 있습니다. 병원의 CT 는 수백 방향에서 찍은 X선 그림자로 몸속 단면을 계산합니다." },
  ],
  init(g, ap) {
    G = g; api = ap;
    for (let i = 0; i < 3; i++) {
      const p = [[0, 0, -D - 0.04], [-D - 0.04, 0, 0], [0, -D - 0.04, 0]][i], rot = (m) => { if (i === 1) m.rotation.y = Math.PI / 2; if (i === 2) m.rotation.x = -Math.PI / 2; g.add(m); };
      const m = new THREE.Mesh(new THREE.PlaneGeometry(H + 1.5, H + 1.5), glass({ opacity: 0.16 })); m.position.set(...p); rot(m);
      const s = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: COL[i], side: THREE.DoubleSide })); s.matrixAutoUpdate = false; s.frustumCulled = false; g.add(s); sh.push(s);
      const bx = new THREE.Mesh(new THREE.BoxGeometry(H, H, D), new THREE.MeshBasicMaterial({ color: COL[i], transparent: true, opacity: 0.045, depthWrite: false, blending: THREE.AdditiveBlending })); bx.position.copy(V3(...p).multiplyScalar(0.5)); rot(bx);
    }
    const inp = ui.text("글자 세 개 (앞 · 옆 · 위)", txt, 3, (v) => { txt = v; build(); }); ui.select("보기", PRE.map((p) => [p, [...p].join(" · ")]), txt, (v) => { txt = v; inp.set(v); build(); });
    ui.button("🔄 조각 한 바퀴 돌리기", () => { spin = { t: 0 }; }, true); stat = ui.stat("그림자 일치율"); say = ui.note(""); build();
    stlButton(printable, "한 변 40 mm 의 조각입니다. 바닥에 닿는 면이 작으면 브림(가장자리 덧대기)을 켜세요. 손전등 세 개로 그림자를 비춰 볼 수 있습니다.");
  },
  step(s) { if (s?.act === "spin") spin = { t: 0 }; },
  frame(dt, t, rig) {
    calm(M, rig.wide);
    if (spin) { spin.t += dt / 5; ang = Math.PI * 2 * smooth(0, 1, spin.t); if (spin.t >= 1) { spin = null; ang = 0; } }
    if (!body) return; body.rotation.set(Math.sin(ang) * 0.5, ang, 0); body.updateMatrix(); sh.forEach((s, i) => { s.matrix.copy(FLAT[i]).multiply(body.matrix); s.matrixWorldNeedsUpdate = true; });
  },
};
