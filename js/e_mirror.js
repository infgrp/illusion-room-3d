// 거울 속의 반란: 스기하라의 변신 입체. 앞에서 본 모양과 거울에서 본 모양을 동시에 만족하는 테두리 곡선
import { THREE, glossy, clearGroup, ui, D2R, smooth } from "./core.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import { S, solid, plain } from "./sugihara.js";
// 왼쪽은 변신 입체, 오른쪽은 비교용 보통의 기둥(앞모습을 그대로 뽑아 올린 평평한 기둥)
const EL = 40, TAN = Math.tan(EL * D2R), R = 1.45, HT = 1.35, ZM = 2.5, XS = 1.85, MW = 8.6;
const PRE = [["right", "left"], ["circle", "hex"], ["circle", "square"], ["heart", "spade"], ["square", "diamond"], ["fish", "circle"]];
const wallM = glossy(0x3c6fe0, { roughness: 0.42, iridescence: 0.15, clearcoat: 0.4 }), rimM = new THREE.MeshStandardMaterial({ color: 0xffe3a0, emissive: 0xffb640, emissiveIntensity: 0.45, roughness: 0.4 });
const wallN = glossy(0x9aa3b8, { roughness: 0.5, iridescence: 0, clearcoat: 0.3, metalness: 0.3 }), rimN = new THREE.MeshStandardMaterial({ color: 0xe8f4ff, emissive: 0x9fd0ff, emissiveIntensity: 0.4, roughness: 0.4 });
let body, norm, spins = [], a = "right", b = "left", api, sa, sb, turn = null, ang = 0;
function build() {
  clearGroup(body); clearGroup(norm); const o = { R, HT, TAN };
  solid(body, [S[a][1], S[a][2]], [S[b][1], S[b][2]], { ...o, wall: wallM, rim: rimM });
  solid(norm, [S[a][1], S[a][2]], plain([S[a][1], S[a][2]]), { ...o, wall: wallN, rim: rimN });
  api.relabel(0, `${S[a][0]} | 거울 ${S[b][0]}`);
}
export default {
  id: "mirror", name: "거울 속의 반란", icon: "🪞", color: "#7cc4ff", short: "→ 가 거울에서는 ←, 원기둥이 거울에서는 육각기둥", how: "앞모습과 거울 모습을 골라 짝지어요", tint: 0x2060c0,
  cam: { size: 4.35, w: 9.4, target: [0, 1.0, -1.3] }, floorY: -1.75, beams: 0.35, stay: 5, travel: 4.5,
  views: [{ n: "딱 맞는 자리", az: 0, el: EL }, { n: "옆에서", az: 62, el: 18, secret: true }, { n: "위에서", az: 20, el: 80, secret: true }],
  steps: [
    { t: "거울이 거짓말을?", v: 0, h: "거울은 정직합니다. 그런데 화살표 짝에서 앞은 → 인 물체가 거울 속에서는 ← 입니다. 조절판의 <b>180° 돌리기</b>를 눌러 보세요. 반 바퀴를 돌려도 다시 → 로 보입니다." },
    { t: "보통의 기둥과 견주기", v: 0, h: "오른쪽 은빛 기둥은 앞모습을 그대로 위로 뽑아 올린 <b>보통의 기둥</b>입니다. 거울 속에서도 → 는 → 그대로입니다. 거울은 앞뒤만 뒤집을 뿐 왼쪽과 오른쪽은 바꾸지 않기 때문입니다. 180° 돌리기를 누르면 보통의 기둥은 앞과 거울 모두 ← 로 바뀌지만, 왼쪽 변신 입체는 여전히 앞은 →, 거울은 ← 입니다." },
    { t: "물결치는 테두리", v: 1, h: "옆에서 보면 위 테두리가 평평하지 않고 <b>위아래로 물결</b>칩니다. 우리 뇌는 ‘기둥의 윗면은 평평하다’고 믿기 때문에 엉뚱한 모양을 떠올립니다." },
    { t: "두 식을 함께 풀기", v: 0, h: `$\\alpha=${EL}°$ 위에서 내려다보면 점 $(x,y,z)$ 의 화면 높이는 앞에서는 $y\\cos\\alpha-z\\sin\\alpha$, 거울에서는 $z$ 의 부호가 바뀌어 $y\\cos\\alpha+z\\sin\\alpha$ 입니다. 원하는 두 높이를 $a,\\ b$ 로 놓고 연립하면<div class='eq'>$y=\\dfrac{a+b}{2\\cos\\alpha},\\qquad z=\\dfrac{b-a}{2\\sin\\alpha}$</div>` },
    { t: "그래서 무엇이든", v: 2, h: "미지수 2개에 식 2개라 답이 늘 하나 있습니다. 그래서 <b>폭이 같은</b> 두 모양은 무엇이든 한 물체에 담을 수 있습니다. 수학자 스기하라 고키치가 만든 ‘변신 입체’의 원리입니다." },
  ],
  init(g, ap) {
    api = ap; body = new THREE.Group(); norm = new THREE.Group(); const Y0 = 1.05;
    spins = [[body, -XS], [norm, XS]].map(([o, x]) => { const s = new THREE.Group(); s.position.x = x; s.add(o); g.add(s); return s; });
    const mir = new Reflector(new THREE.PlaneGeometry(MW, 5.5), { textureWidth: 2560, textureHeight: 1640, multisample: 4, color: 0xb9c4dc }); mir.position.set(0, Y0, -ZM); g.add(mir);
    const fr = glossy(0xd9a441, { metalness: 0.6 }), bar = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.22), fr); m.position.set(x, y + Y0, -ZM - 0.05); g.add(m); };
    bar(MW + 0.32, 0.16, 0, 2.8); bar(MW + 0.32, 0.16, 0, -2.72); bar(0.16, 5.6, -MW / 2 - 0.08, 0.04); bar(0.16, 5.6, MW / 2 + 0.08, 0.04);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(MW + 0.2, 5.6), new THREE.MeshStandardMaterial({ color: 0x2a2440, roughness: 0.8 })); back.rotation.y = Math.PI; back.position.set(0, Y0, -ZM - 0.12); g.add(back);
    const opt = Object.entries(S).map(([k, v]) => [k, v[0]]), ch = () => { a = sa.get(); b = sb.get(); build(); ap.goTo(0); };
    ui.select("짝 고르기", PRE.map((p, i) => [i, `${S[p[0]][0]}  ↔  ${S[p[1]][0]}`]), 0, (i) => { [a, b] = PRE[i]; sa.set(a); sb.set(b); build(); ap.goTo(0); });
    sa = ui.select("앞에서 본 모양", opt, a, ch); sb = ui.select("거울에서 본 모양", opt, b, ch);
    ui.button("🔄 180° 돌리기", () => { if (!turn) turn = { f: ang, t: 0 }; }, true);
    ui.button("보통의 기둥 숨기기", (bt) => { spins[1].visible = !spins[1].visible; bt.textContent = spins[1].visible ? "보통의 기둥 숨기기" : "보통의 기둥 보이기"; });
    ui.note("왼쪽: 변신 입체 · 오른쪽 은빛: 보통의 기둥"); build();
  },
  frame(dt) {
    if (turn) { turn.t += dt / 2.6; ang = turn.f + Math.PI * smooth(0, 1, turn.t); if (turn.t >= 1) { ang = (turn.f + Math.PI) % (Math.PI * 2); turn = null; } }
    for (const s of spins) s.rotation.y = ang;
  },
};
