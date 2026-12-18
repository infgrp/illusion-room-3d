// 두 얼굴의 글자: 왼쪽에서 본 글자 기둥과 오른쪽에서 본 글자 기둥의 교집합
import { THREE, glyph, pillar, meet, glossy, glass, clearGroup, ui, dirOf, clamp, calm } from "./core.js";
const H = 2.3, C = Math.SQRT1_2, RA = new THREE.Matrix4().makeRotationY(-Math.PI / 4), RB = new THREE.Matrix4().makeRotationY(Math.PI / 4);

const parse = (s) => {
  const o = []; let gap = 0;
  for (const c of [...s.trim().toUpperCase()]) { if (/\s/.test(c)) { gap = 1; continue; } const g = glyph(c); if (g) { o.push({ c, g, gap: o.length ? gap : 0 }); gap = 0; } }
  return o.slice(0, 10);
};
function place(L) { let x = 0; for (const l of L) { x += l.gap * H * 0.38; l.x = x + l.g.w * H / 2; x += l.g.w * H + H * 0.13; } const w = x - H * 0.13; for (const l of L) l.x -= w / 2; return w; }
const spell = (L) => L.map((x) => (x.gap ? " " : "") + x.c).join("");

// 같은 틀로 방 두 개를 만든다: 영어 글의 방과 한글 문장의 방. 방마다 상태를 따로 가진다
function make({ id, name, icon, color, short, tint, PRE }) {
const gold = glossy(0xffb92e), pink = glossy(0xff4f9a);
let body, walls, api, ta = PRE[0][0], tb = PRE[0][1], letters = [], ghosts = [], say, stat, t0 = 0, pull = 0, pullTo = 0, wallOn = false, stepWall = false;
function build() {
  const A = parse(ta), B = parse(tb); if (!A.length || !B.length) return;
  const heart = () => ({ c: "♥", g: glyph("♥"), gap: 0 }); while (A.length < B.length) A.push(heart()); while (B.length < A.length) B.push(heart());   // 글자 수가 다르면 ♥ 로 채운다
  const wA = place(A), wB = place(B); clearGroup(body); clearGroup(walls); letters = []; ghosts = []; let hit = 0, all = 0;
  A.forEach((a, i) => {
    const b = B[i], u = a.x, v = b.x, L = Math.max(a.g.w, b.g.w) * H + 0.3;
    // a 기둥의 옆면은 오른쪽(B)에서, b 기둥의 옆면은 왼쪽(A)에서만 보인다 → 방향마다 색이 다르다
    const m = meet(pillar(a.g, L, H, H * 1.004, RA, pink), pillar(b.g, L, H, H, RB, gold)); m.castShadow = m.receiveShadow = true;
    m.position.set((u + v) * C, 0, (u - v) * C); body.add(m); letters.push({ m, home: m.position.clone(), i });
    for (let r = 0; r < 60; r++) {
      const y = (r + 0.5) / 60 - 0.5; let na = 0, nb = 0;
      for (let q = 0; q < 50; q++) { const s = (q + 0.5) / 50 - 0.5; na += a.g.at(s * a.g.w, y); nb += b.g.at(s * b.g.w, y); }
      const k = na * a.g.w + nb * b.g.w; all += k; if (na && nb) hit += k;
    }
  });
  // 그림자 벽: 같은 물체를 보는 방향으로 납작하게 누른 것
  for (const [az, w, col] of [[-45, wA, 0xffc94a], [45, wB, 0xff70b0]]) {
    const d = dirOf(az, 0), D = Math.max(wA, wB) * 0.5 + 3.2, F = new THREE.Matrix4().set(1 - d.x * d.x, 0, -d.x * d.z, -D * d.x, 0, 1, 0, 0, -d.x * d.z, 0, 1 - d.z * d.z, -D * d.z, 0, 0, 0, 1);
    const p = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, H + 1.2, 0.06), glass()); p.position.copy(d).multiplyScalar(-D - 0.08); p.rotation.y = az * Math.PI / 180; walls.add(p);
    const bm = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    for (const l of letters) { const s = new THREE.Mesh(l.m.geometry, bm); s.matrixAutoUpdate = false; s.frustumCulled = false; walls.add(s); ghosts.push({ s, l, F }); }
  }
  ex.cam.w = Math.max(wA, wB) + 1; api.fit(); t0 = 0; const r = hit / all; stat(`${Math.round(r * 100)} %`);
  say.innerHTML = r > 0.985 ? "두 글이 <b>완벽하게</b> 한 물체에 담겼습니다." : "한 글자에 <b>가로로 텅 빈 줄</b>이 있으면 그 높이에서는 짝 글자도 사라집니다. 다른 낱말로 바꿔 보세요.";
  api.relabel(0, spell(A)); api.relabel(1, spell(B));
}

const ex = {
  id, name, icon, color, short, how: "내가 쓴 글로도 만들 수 있어요", tint,
  cam: { size: 3.1, w: 14, target: [0, 0, 0] }, floorY: -1.75, stay: 3, travel: 5,
  views: [{ n: PRE[0][0], az: -45, el: 0 }, { n: PRE[0][1], az: 45, el: 0 }, { n: "정체 보기", az: 0, el: 24, secret: true, zoom: 0.66 }],
  steps: [
    { t: "한 물체, 두 글", v: 2, h: "글자 조각들이 한 줄로 떠 있습니다. 왼쪽 45°에서 보면 <b>금색 글</b>, 오른쪽 45°에서 보면 <b>분홍색 글</b>이 나타납니다. 물체는 그대로이고 <b>보는 방향</b>만 바뀝니다." },
    { t: "두 기둥의 교집합", v: 2, act: "pull", h: "글자 $A$ 를 한 방향으로 길게 뽑은 기둥과 글자 $B$ 를 직각 방향으로 길게 뽑은 기둥을 겹쳐, <b>둘 다에 들어 있는 부분</b>만 남깁니다.<div class='eq'>$S=\\{(u,v,y)\\mid (u,y)\\in A,\\ (v,y)\\in B\\}$</div>" },
    { t: "그림자는 두 장", v: 2, act: "wall", h: "뒤의 유리벽에 맺힌 것은 이 물체를 각 방향으로 <b>정사영</b>한 그림자입니다. 본다는 것은 정사영 한 장을 보는 일이라, 한 장만으로는 원래 물체를 알 수 없습니다." },
    { t: "언제나 될까?", v: 0, h: "높이 $y$ 마다 $A$ 와 $B$ 가 <b>둘 다 비어 있지 않으면</b> 완벽하게 됩니다. ‘으’처럼 가로로 빈 줄이 있는 글자는 그 높이에서 짝 글자를 지웁니다. 조절판에 내 글을 넣고 일치율을 확인해 보세요." },
  ],
  init(g, a) {
    api = a; body = new THREE.Group(); walls = new THREE.Group(); g.add(body, walls);
    const ia = ui.text("왼쪽에서 보이는 글", ta, 14, (v) => { ta = v; build(); a.goTo(0); }), ib = ui.text("오른쪽에서 보이는 글", tb, 14, (v) => { tb = v; build(); a.goTo(1); });
    ui.select("보기 글", PRE.map((p, i) => [i, p.join("  ↔  ")]), 0, (i) => { [ta, tb] = PRE[i]; ia.set(ta); ib.set(tb); build(); a.goTo(0); });
    ui.button("그림자 벽", (b) => { wallOn = !wallOn; b.classList.toggle("on", wallOn); }); ui.button("흩었다 모으기", () => { t0 = 0; });
    stat = ui.stat("글자 일치율"); say = ui.note(""); build();
  },
  enter() { t0 = 0; }, step(s) { pullTo = s?.act === "pull" ? 1 : 0; stepWall = s?.act === "wall"; },
  frame(dt, t, rig) {
    calm([gold, pink], rig.wide);
    t0 += dt; pull += (pullTo - pull) * (1 - Math.exp(-dt * 3)); walls.visible = wallOn || stepWall;
    for (const l of letters) {                                          // 하나씩 돌며 내려앉는다
      const u = clamp((t0 - 0.35 - l.i * 0.16) / 1.1), e = 1 - Math.pow(1 - u, 4); l.m.scale.setScalar(Math.max(0.001, Math.min(1, u * 3)));
      l.m.position.copy(l.home); l.m.position.y += (1 - e) * 7; l.m.position.x *= 1 + pull * 0.3; l.m.rotation.y = (1 - e) * 5 + pull * 0.6 * Math.sin(t * 0.9 + l.i); l.m.rotation.x = (1 - e) * 2;
    }
    if (walls.visible) for (const { s, l, F } of ghosts) { l.m.updateMatrix(); s.matrix.copy(F).multiply(l.m.matrix); s.matrixWorldNeedsUpdate = true; }
  },
};
return ex;
}
const EN = [["I LOVE YOU", "FOREVER"], ["YES", "NO♥"], ["DREAM", "REACH"], ["2026", "2027"]];
// 한글 짝은 실제 글꼴(Noto Sans KR 900)로 일치율을 재어 99 % 이상인 것만 골랐다
const KO = [["사랑해", "영원히"], ["너를 사랑해", "영원히 함께"], ["고마워요", "사랑해요"], ["최고", "미래"], ["감사합니다", "사랑합니다"]];
export default make({ id: "words", name: "두 얼굴의 글자", icon: "💌", color: "#ff8fc0", short: "I LOVE YOU 를 옆에서 보면 FOREVER", tint: 0xa03070, PRE: [...EN, ...KO] });
export const wordsKo = make({ id: "saranghae", name: "사랑해 영원히", icon: "💞", color: "#ff9fb0", short: "사랑해 를 옆에서 보면 영원히", tint: 0xa03050, PRE: [...KO, ...EN] });
