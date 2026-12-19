// 착시의 방: 메뉴 · 전시 전환 · 카메라 연출 · 그리기 고리
// 전시 하나 = { id, name, icon, color, short, how, cam, views: [{ n, az, el, zoom?, k?, secret? }], steps: [{ t, v, h, act? }], init(group, api), frame(dt, t, rig) }
import { THREE, canvas, renderer, scene, stage, show, lights, burst, sparkle, ui, rig, camera, applyRig, dirOf, smooth, resize, watchSpeed, restSpeed } from "./core.js";
import words from "./e_words.js";
import mirror from "./e_mirror.js";
import hex from "./e_hex.js";
import slope from "./e_slope.js";
import amesWin from "./e_window.js";
import cyl from "./e_cyl.js";
import chair from "./e_chair.js";
import schroder from "./e_schroder.js";
import reverse from "./e_reverse.js";
import crater from "./e_crater.js";
import halftone from "./e_halftone.js";
import kinetic from "./e_kinetic.js";
import stereo from "./e_stereo.js";
import corridor from "./e_corridor.js";
import triple from "./e_triple.js";
import sundial from "./e_sundial.js";
import penrose from "./e_penrose.js";
import stairs from "./e_stairs.js";
import ames from "./e_ames.js";
import follow from "./e_follow.js";
import paint from "./e_paint.js";

const EX = [words, mirror, hex, slope, triple, sundial, penrose, stairs, ames, amesWin, follow, paint, cyl, chair, schroder, reverse, crater, halftone, kinetic, stereo, corridor], $ = (id) => document.getElementById(id);
let cur = null, fly = null, auto = true, autoT = 0, autoI = 0, introT = 9, aligned = false, stepI = 0;
const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const panel = $("panel"), body = $("panelBody"), menu = $("menu"), badge = $("badge"), dock = $("dock"), info = $("info");

for (const p of EX) {
  const c = document.createElement("button"); c.className = "pcard"; c.style.setProperty("--c", p.color);
  c.innerHTML = `<span class="ic">${p.icon}</span><b>${p.name}</b><span>${p.short}</span><i>${p.how}</i>`; c.onclick = () => open(p.id); $("cards").appendChild(c);
  const d = p.dock = document.createElement("button"); d.innerHTML = `<span>${p.icon}</span><em>${p.name}</em>`; d.style.setProperty("--c", p.color); d.setAttribute("aria-label", p.name); d.onclick = () => open(p.id); dock.appendChild(d);
}
const showMenu = (on) => { menu.classList.toggle("on", on); document.body.classList.toggle("menuOn", on); if (!on) introT = Math.min(introT, 9); };
$("menuBtn").onclick = () => showMenu(true); $("menuClose").onclick = () => showMenu(false);

// ── 원리 설명 카드 ($…$ 는 KaTeX 수식) ──
const math = (h) => h.replace(/\$([^$]+)\$/g, (_, t) => (window.katex ? katex.renderToString(t.replace(/°/g, "^\\circ "), { throwOnError: false }) : t));
function showStep(i, go = true) {
  const S = cur.steps; stepI = (i + S.length) % S.length; const s = S[stepI];
  $("stepT").textContent = s.t; $("stepB").innerHTML = math(s.h); $("stepN").innerHTML = S.map((_, j) => `<button class="${j === stepI ? "on" : ""}" aria-label="${j + 1}번째 설명">${j + 1}</button>`).join("");
  [...$("stepN").children].forEach((b, j) => { b.onclick = () => showStep(j); });
  if (go) { cur.step?.(s); if (s.auto) setAuto(true); else { setAuto(false); goTo(cur.views[s.v], 2.4); } }
}
$("prev").onclick = () => showStep(stepI - 1); $("next").onclick = () => showStep(stepI + 1);
$("infoH").onclick = () => info.classList.toggle("min");
// 설명 상자 숨기기: 카드의 ✕, 아래 막대의 💬 설명, H 키. 고른 상태를 기억한다
function setInfo(on) { document.body.classList.toggle("noInfo", !on); $("infoBtn").classList.toggle("on", on); $("infoBtn").setAttribute("aria-pressed", on); try { localStorage.setItem("illusion.info", on ? "1" : "0"); } catch (e) { /* 저장이 막힌 곳 */ } }
const infoOn = () => !document.body.classList.contains("noInfo");
$("infoX").onclick = () => setInfo(false); $("infoBtn").onclick = () => setInfo(!infoOn());
{ let s = null; try { s = localStorage.getItem("illusion.info"); } catch (e) { /* 저장이 막힌 곳 */ } setInfo(s !== "0"); }
addEventListener("load", () => { if (cur) showStep(stepI, false); });

// ── 카메라 ──
const autoB = $("autoBtn"); autoB.onclick = () => setAuto(!auto);
function setAuto(v) { auto = v; autoT = 0; autoB.classList.toggle("on", v); if (!v && fly?.auto) fly = null; }
function goTo(v, dur = 2, isAuto = false) {
  const d = (((v.az - rig.az) % 360) + 540) % 360 - 180;
  fly = { a0: rig.az, e0: rig.el, z0: rig.zoom, k0: rig.k, a1: rig.az + d, e1: v.el, z1: v.zoom || 1, k1: v.k || 1, c0: rig.target.clone(), c1: new THREE.Vector3(...(v.c || cur.cam.target)), t: 0, dur, auto: isAuto, arc: isAuto || dur > 1.5 ? Math.min(12, Math.abs(d) * 0.12) : 0 };
}
const api = (p) => ({ relabel: (i, t) => { p.views[i].n = t; p.vb[i].textContent = "👁 " + t; }, goTo: (i) => { setAuto(false); goTo(p.views[i]); }, fit: () => { if (cur === p) rig.w = p.cam.w; } });
function open(id) {
  const p = EX.find((q) => q.id === id); if (!p) return;
  if (cur && cur !== p) { cur.step?.(null); cur.group.visible = false; cur.sec.style.display = "none"; cur.dock.classList.remove("on"); }
  if (!p.group) {
    p.group = new THREE.Group(); scene.add(p.group); p.sec = document.createElement("div"); body.appendChild(p.sec); ui.root = p.sec; ui.head(`${p.icon} ${p.name}`);
    p.vb = p.views.map((v) => ui.button((v.secret ? "🔍 " : "👁 ") + v.n, () => { setAuto(false); goTo(v); }, !v.secret)); ui.br(); p.init(p.group, api(p));
    if (!p.cam.persp && !p.noBadge) p.lens = ui.stat("카메라 화각 (돌리 줌)");
  }
  restSpeed(); cur = p; p.group.visible = true; p.sec.style.display = ""; p.dock.classList.add("on"); p.dock.scrollIntoView?.({ block: "nearest", inline: "center" });
  Object.assign(rig, { persp: false, size: 6, w: 10, fov: 50, hfov: 60, elMin: -5 }, p.cam, { target: new THREE.Vector3(...p.cam.target) });
  info.classList.toggle("top", !!p.infoTop); stage.visible = !p.noStage; stage.position.y = p.floorY || 0; show.beams = p.beams ?? 1; show.solo = p.solo ? 1 : 0; show.tint.set(p.tint); show.center.copy(rig.target);
  // 들어서는 장면: 어둠 속 먼 곳에서 크게 돌아 들어온다
  const v = p.views[p.first || 0]; autoI = p.first || 0; rig.az = v.az - 75; rig.el = Math.min(80, v.el + 32); rig.zoom = 0.45; rig.k = p.cam.persp ? 1.9 : 1; introT = 0; aligned = true;
  setAuto(true); goTo(v, 4.2, true); p.step?.(null); showStep(0, false); p.enter?.(); showMenu(false); viewShift(); history.replaceState(null, "", "#" + id);
}

// ── 화면: 조절판에 가리지 않게 그림을 옆(위)으로 민다 ──
function viewShift() { const m = innerWidth < 760; rig.shift = m ? [0, panel.classList.contains("min") ? 10 : Math.round(panel.offsetHeight * 0.45)] : [165, 40]; badge.style.left = m ? "50%" : `calc(50% - 165px)`; }
addEventListener("resize", () => { resize(); viewShift(); });
$("panelBtn").onclick = () => { panel.classList.toggle("min"); viewShift(); };
if (innerWidth < 760) { info.classList.add("min"); panel.classList.add("min"); }

// ── 마우스 · 손가락: 끌면 돌고, 두 손가락 · 휠은 확대 ──
const pts = new Map(); let pinch = 0;
const zoom = (k) => { rig.zoom = Math.max(0.5, Math.min(4, rig.zoom * k)); };
canvas.addEventListener("pointerdown", (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* 이미 끝난 손가락 */ } setAuto(false); fly = null; pinch = 0; document.activeElement?.blur?.(); });
canvas.addEventListener("pointermove", (e) => {
  const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(d / pinch); pinch = d; return; }
  if (pts.size === 1) { rig.az -= dx * 0.28; rig.el = Math.max(rig.elMin, Math.min(90, rig.el + dy * 0.25)); }
});
const up = (e) => { if (!pts.delete(e.pointerId) || pts.size) return; const n = nearest(); if (!cur.noBadge && n.a < 7) goTo({ ...n.v, zoom: rig.zoom }, 0.4); };   // 딱 맞는 방향 가까이에서 놓으면 달라붙는다
canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
canvas.addEventListener("wheel", (e) => { e.preventDefault(); if (!fly) zoom(Math.exp(-e.deltaY * 0.001)); }, { passive: false });
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
addEventListener("keydown", (e) => {
  if (!cur || menu.classList.contains("on") || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  if (e.code === "KeyH" && !e.ctrlKey && !e.metaKey && !e.altKey) { setInfo(!infoOn()); return; }
  const k = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, 3], ArrowDown: [0, -3] }[e.key]; if (!k) return;
  e.preventDefault(); setAuto(false); fly = null; rig.az += k[0]; rig.el = Math.max(rig.elMin, Math.min(90, rig.el + k[1]));
});
function nearest() { const d = dirOf(rig.az, rig.el); let b = null; for (const v of cur.views) { if (v.secret) continue; const a = d.angleTo(dirOf(v.az, v.el)) * 180 / Math.PI; if (!b || a < b.a) b = { v, a }; } return b; }

// ── 그리기 고리 ──
const clock = new THREE.Clock();
function tick(dt, t) {
  const paused = menu.classList.contains("on");
  if (fly) {
    fly.t += dt / fly.dur; const u = Math.min(1, fly.t), e = ease(u), m = (a, b) => a + (b - a) * e;
    rig.az = m(fly.a0, fly.a1); rig.el = Math.min(90, m(fly.e0, fly.e1) + fly.arc * Math.sin(Math.PI * e)); rig.zoom = m(fly.z0, fly.z1); rig.k = m(fly.k0, fly.k1); rig.target.lerpVectors(fly.c0, fly.c1, e); if (u >= 1) { fly = null; autoT = 0; }
  } else if (auto && !paused) { autoT += dt; if (autoT > (cur.stay || 2.4)) { do autoI = (autoI + 1) % cur.views.length; while (cur.views[autoI].skip); goTo(cur.views[autoI], cur.travel || 4, true); } }
  introT += dt; const on = smooth(0.5, 2.2, introT); show.power = paused ? 0.55 : on * (introT < 1.3 && Math.sin(introT * 60) < -0.2 ? 0.35 : 1);   // 깜빡이며 켜지는 조명
  const n = nearest(); rig.wide = smooth(1.5, 34, n.a) * (cur.wide ?? 1); if (cur.wide) rig.wide = cur.wide;
  cur.frame?.(dt, t, rig);
  const hit = n.a < 0.6 && Math.abs(rig.k - (n.v.k || 1)) < 0.02 && !paused && !cur.noBadge; badge.classList.toggle("on", hit);
  if (hit && !aligned) burst(rig.target, rig.persp ? 1.4 : Math.max(rig.size * 0.8, rig.w * 0.28)); if (hit) badge.textContent = "✨ " + n.v.n; aligned = hit || (aligned && n.a < 5 && introT > 4);
  cur.lens?.(`${rig.lens.toFixed(1)}°`); lights(dt, t); sparkle(dt); applyRig();
}
function loop() { const raw = clock.getDelta(); watchSpeed(raw); if (cur) { tick(Math.min(raw, 0.05), clock.elapsedTime); renderer.render(scene, camera); } requestAnimationFrame(loop); }
(async () => {
  try { await Promise.race([document.fonts.load('900 40px "Noto Sans KR"', "ILOVEYOUFOREVER수학은재밌다감사합니다랑착시"), new Promise((r) => setTimeout(r, 4000))]); } catch (e) { /* 글꼴이 늦으면 기본 글꼴로 */ }
  resize(); const start = EX.find((p) => "#" + p.id === location.hash); open(start ? start.id : "words"); if (!start) showMenu(true);
  $("load").remove(); window.__lab = { open, EX, rig, showMenu, setAuto, showStep, scene, renderer, goTo: (i, d = 0.01) => { setAuto(false); goTo(cur.views[i], d); }, get cur() { return cur; } }; loop();
})();
