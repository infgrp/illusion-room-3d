// 출력용 STL: 화면의 모양(y 가 위)을 3D 프린터의 관례(z 가 위, 단위 mm)로 옮겨 이진 STL 로 내려받는다
import { THREE, ui } from "./core.js";
const UP = new THREE.Matrix4().makeRotationX(Math.PI / 2);   // (x, y, z) → (x, −z, y): 방향을 보존하는 회전이라 바깥 면은 그대로 바깥을 본다
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
// 기하 하나를 행렬 m 으로 옮겨 삼각형 좌표(9개씩)를 out 에 붙인다
export function addGeo(out, geo, m = new THREE.Matrix4()) {
  const p = geo.attributes.position, ix = geo.index, n = ix ? ix.count : p.count;
  for (let i = 0; i < n; i += 3) for (const [k, v] of [[0, A], [1, B], [2, C]]) { const j = ix ? ix.getX(i + k) : i + k; v.fromBufferAttribute(p, j).applyMatrix4(m); out.push(v.x, v.y, v.z); }
  return out;
}
// 물체 root 아래의 메시를 모두 모은다(InstancedMesh 는 하나하나 펼친다). 좌표는 root 기준
export function addObject(out, root, keep = () => true) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), m = new THREE.Matrix4(), im = new THREE.Matrix4();
  root.traverse((o) => {
    if (!o.isMesh || !keep(o)) return; const base = inv.clone().multiply(o.matrixWorld);
    if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); addGeo(out, o.geometry, m.copy(base).multiply(im)); }
    else addGeo(out, o.geometry, base);
  });
  return out;
}
// 화면 단위 1 = mm 배. z 가 위가 되도록 돌리고, 바닥을 z = 0, 가운데를 x = y = 0 에 둔다
export function finish(list, mm) {
  const t = new Float32Array(list.length); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < list.length; i += 3) { A.set(list[i], list[i + 1], list[i + 2]).applyMatrix4(UP).multiplyScalar(mm); t[i] = A.x; t[i + 1] = A.y; t[i + 2] = A.z; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], t[i + k]); hi[k] = Math.max(hi[k], t[i + k]); } }
  const o = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]];
  for (let i = 0; i < t.length; i += 3) for (let k = 0; k < 3; k++) t[i + k] -= o[k];
  return { tris: t, size: hi.map((h, k) => h - lo[k]) };
}
export function stlBytes(t, name = "illusion") {
  const n = t.length / 9, buf = new ArrayBuffer(84 + 50 * n), dv = new DataView(buf), head = `3D illusion room - ${name}`;
  for (let i = 0; i < Math.min(80, head.length); i++) dv.setUint8(i, head.charCodeAt(i) & 0x7f);
  dv.setUint32(80, n, true);
  for (let f = 0; f < n; f++) {
    const o = 84 + 50 * f, q = f * 9; A.set(t[q], t[q + 1], t[q + 2]); B.set(t[q + 3], t[q + 4], t[q + 5]); C.set(t[q + 6], t[q + 7], t[q + 8]);
    const nn = B.clone().sub(A).cross(C.clone().sub(A)).normalize(); [nn.x, nn.y, nn.z].forEach((x, k) => dv.setFloat32(o + 4 * k, x || 0, true));
    for (let k = 0; k < 9; k++) dv.setFloat32(o + 12 + 4 * k, t[q + k], true);
  }
  return buf;
}
export function save(file, t) {
  const url = URL.createObjectURL(new Blob([stlBytes(t, file)], { type: "model/stl" })), a = document.createElement("a");
  a.href = url; a.download = file + ".stl"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
}
// 전시마다 make() 는 { file, list, mm } 를 돌려준다
export function stlButton(make, tip) {
  const s = ui.stat("출력 크기"); let last = null;
  ui.button("⬇ STL 내려받기", () => { const { file, list, mm, warn } = make(), r = finish(list, mm); last = r; s(r.size.map((x) => Math.round(x)).join(" × ") + " mm" + (warn ? ` · ⚠ ${warn}` : "")); save(file, r.tris); });
  if (tip) ui.note(tip);
  return () => last;
}
// 검사용: 전시의 make() 결과를 브라우저 밖에서 받아 볼 수 있게 한다
export const bake = (make) => { const { file, list, mm } = make(), r = finish(list, mm); return { file, size: r.size, bytes: stlBytes(r.tris, file) }; };
// 상자 [a, b] (화면 단위)
export function boxGeo(a, b) { const g = new THREE.BoxGeometry(b[0] - a[0], b[1] - a[1], b[2] - a[2]); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g; }

// ── 교집합 입체를 닫힌 메시로: 글자의 부호 거리(안쪽 +) 를 격자에 담고, 사면체 행진법으로 0 등위면을 뽑는다 ──
// CSG 결과는 T자 이음이 많아 닫힌 입체가 아니다. 사면체 행진법은 이웃 칸과 같은 대각선으로 나누므로 구멍 없는 2-다양체를 준다
function edt1(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) { let s; while ((s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])) <= z[k]) k--; k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
  k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; }
}
function edt(grid, W, H) {          // grid: 0 인 칸까지의 제곱 거리
  const n = Math.max(W, H), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1), o = Float64Array.from(grid);
  for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) f[y] = o[y * W + x]; edt1(f, H, d, v, z); for (let y = 0; y < H; y++) o[y * W + x] = d[y]; }
  for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) f[x] = o[y * W + x]; edt1(f, W, d, v, z); for (let x = 0; x < W; x++) o[y * W + x] = d[x]; }
  return o;
}
// glyph (core.glyph 의 결과) 의 부호 거리 함수 (x, y) → 글자 단위 거리, 안쪽이 +
export function sdf2(g, R = 300) {
  const M = 0.12, x0 = -g.w / 2 - M, y0 = -0.5 - M, W = Math.ceil((g.w + 2 * M) * R), H = Math.ceil((1 + 2 * M) * R), cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d", { willReadFrequently: true }), P = new Path2D(), put = (pts) => pts.forEach((p, i) => P[i ? "lineTo" : "moveTo"]((p.x - x0) * R, (y0 + 1 + 2 * M - p.y) * R));
  for (const s of g.shapes) { put(s.getPoints(8)); P.closePath(); for (const h of s.holes) { put(h.getPoints(8)); P.closePath(); } }
  c.fill(P, "evenodd"); const a = c.getImageData(0, 0, W, H).data, inn = new Float64Array(W * H), out = new Float64Array(W * H);
  for (let i = 0; i < W * H; i++) { const k = a[i * 4 + 3] > 127; inn[i] = k ? 1e20 : 0; out[i] = k ? 0 : 1e20; }
  const dIn = edt(inn, W, H), dOut = edt(out, W, H), S = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) S[i] = (dIn[i] > 0 ? Math.sqrt(dIn[i]) - 0.5 : -(Math.sqrt(dOut[i]) - 0.5)) / R;
  return (x, y) => {
    const fx = (x - x0) * R - 0.5, fy = (y0 + 1 + 2 * M - y) * R - 0.5; if (fx < 0 || fy < 0 || fx > W - 2 || fy > H - 2) return -M;
    const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, k = j * W + i;
    return (S[k] * (1 - u) + S[k + 1] * u) * (1 - v) + (S[k + W] * (1 - u) + S[k + W + 1] * u) * v;
  };
}
const TET = [[0, 1, 3, 7], [0, 1, 5, 7], [0, 2, 3, 7], [0, 2, 6, 7], [0, 4, 5, 7], [0, 4, 6, 7]];
// f(x, y, z) > 0 이 안쪽. 상자 lo~hi 를 간격 h 로 나눈다. 상자의 겉에서는 f < 0 이어야 닫힌다. 결과는 out 에 삼각형으로 붙인다
export function march(out, f, lo, hi, h) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, V = new Float32Array(nx * ny * nz), id = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let v = i && j && k && i < nx - 1 && j < ny - 1 && k < nz - 1 ? f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h) : -1;
    V[id(i, j, k)] = v === 0 ? -1e-7 : v;
  }
  const pt = new Map(), P = [], at = (a, b) => {
    const key = a < b ? a * 4294967296 + b : b * 4294967296 + a; let r = pt.get(key); if (r !== undefined) return r;
    const t = Math.min(0.97, Math.max(0.03, V[a] / (V[a] - V[b]))),     // 격자점에 너무 붙은 꼭짓점이 생기지 않게(이웃 꼭짓점과 겹쳐 붙는 일을 막는다)
      xa = a % nx, ya = Math.floor(a / nx) % ny, za = Math.floor(a / (nx * ny)), xb = b % nx, yb = Math.floor(b / nx) % ny, zb = Math.floor(b / (nx * ny));
    r = P.length / 3; P.push(lo[0] + (xa + (xb - xa) * t) * h, lo[1] + (ya + (yb - ya) * t) * h, lo[2] + (za + (zb - za) * t) * h); pt.set(key, r); return r;
  };
  const tri = (a, b, c, inside, outside) => {          // 안 → 밖 방향과 법선이 같은 쪽이 되도록 감는다
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az, vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az;
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], s = n[0] * outside[0] + n[1] * outside[1] + n[2] * outside[2];
    for (const q of s >= 0 ? [a, b, c] : [a, c, b]) out.push(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]);
  };
  const C = new Int32Array(8), pos = (q) => [q % nx, Math.floor(q / nx) % ny, Math.floor(q / (nx * ny))];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mn = 1e9, mx = -1e9; for (let c = 0; c < 8; c++) { C[c] = id(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1)); mn = Math.min(mn, V[C[c]]); mx = Math.max(mx, V[C[c]]); }
    if (mn > 0 || mx < 0) continue;
    for (const t of TET) {
      const q = t.map((c) => C[c]), ins = q.filter((x) => V[x] > 0), outs = q.filter((x) => V[x] < 0); if (!ins.length || !outs.length) continue;
      const ci = [0, 0, 0], co = [0, 0, 0]; for (const x of ins) pos(x).forEach((v, m) => (ci[m] += v / ins.length)); for (const x of outs) pos(x).forEach((v, m) => (co[m] += v / outs.length));
      const dir = [co[0] - ci[0], co[1] - ci[1], co[2] - ci[2]];
      if (ins.length === 1 || outs.length === 1) { const [one, rest] = ins.length === 1 ? [ins[0], outs] : [outs[0], ins]; tri(at(one, rest[0]), at(one, rest[1]), at(one, rest[2]), null, dir); }
      else { const [a, b] = ins, [c, d] = outs, p0 = at(a, c), p1 = at(a, d), p2 = at(b, d), p3 = at(b, c); tri(p0, p1, p2, null, dir); tri(p0, p2, p3, null, dir); }
    }
  }
  out.grid = { V, nx, ny, nz };
  return out;
}
// march 가 남긴 격자에서, 바닥 쪽 몇 층(k0 이하의 j)에 닿지 않는 안쪽 덩어리(6방향 이웃)의 수를 센다
export function floating({ V, nx, ny, nz }, j0 = 2) {
  const seen = new Uint8Array(V.length), st = []; let n = 0;
  for (let s0 = 0; s0 < V.length; s0++) {
    if (V[s0] <= 0 || seen[s0]) continue; let ground = false; seen[s0] = 1; st.push(s0);
    while (st.length) {
      const q = st.pop(), i = q % nx, j = Math.floor(q / nx) % ny, k = Math.floor(q / (nx * ny)); if (j <= j0) ground = true;
      for (const [di, dj, dk] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const a = i + di, b = j + dj, c = k + dk; if (a < 0 || b < 0 || c < 0 || a >= nx || b >= ny || c >= nz) continue; const r = (c * ny + b) * nx + a; if (V[r] > 0 && !seen[r]) { seen[r] = 1; st.push(r); }
      }
    }
    if (!ground) n++;
  }
  return n;
}
