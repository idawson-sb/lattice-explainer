// The "Step by step" view: a second scene in a chapter's stage that shows an
// algorithm one step at a time. Polynomials are 16×16 tiles of bars, vectors are
// columns of tiles, matrices are grids, and byte strings are strips of cubes.
import { createStage, THREE, C, label, line, clear, REDUCED_MOTION } from './stage.js';

export const T = 4, GAP = 0.9, S = T + GAP; // tile size, gap, step

const cen = (c, q) => { const r = ((c % q) + q) % q; return r > q / 2 ? r - q : r; };
const hexColor = (c) => new THREE.Color(c);

// ---------- object makers. Each returns a Group with userData {w, h}. ----------
// A polynomial: 256 bars. Height = log of |coefficient|, color = sign.
export function polyTile(coeffs, { q = 3329, max = q / 2, centered = true, color = C.purple, neg = C.orange, colorBy = null }) {
  const n = coeffs.length, side = Math.ceil(Math.sqrt(n)), cell = T / side;
  const g = new THREE.Group();
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(cell * 0.82, cell * 0.82, 1),
    new THREE.MeshStandardMaterial({ roughness: 0.55, transparent: true }), n);
  const m = new THREE.Matrix4(), cp = hexColor(color), cn = hexColor(neg);
  for (let i = 0; i < n; i++) {
    const c = centered ? cen(coeffs[i], q) : coeffs[i];
    const h = Math.max(0.03, (2.2 * Math.log2(1 + Math.abs(c))) / Math.log2(1 + max));
    m.makeScale(1, 1, h).setPosition(((i % side) + 0.5) * cell - T / 2, T / 2 - (Math.floor(i / side) + 0.5) * cell, h / 2);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, colorBy ? hexColor(colorBy(c)) : c >= 0 ? cp : cn);
  }
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(T, T), new THREE.MeshBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.9 }));
  plate.position.z = -0.01;
  g.add(plate, mesh);
  g.userData = { w: T, h: T, grow: [mesh] };
  return g;
}
// A column of polynomials (a vector in R_q^k).
export function vecTiles(polys, opt) {
  const g = new THREE.Group(), n = polys.length;
  polys.forEach((p, i) => { const t = polyTile(p, opt); t.position.y = ((n - 1) / 2 - i) * S; g.add(t); });
  g.userData = { w: T, h: n * S - GAP };
  return g;
}
// A grid of polynomials (a matrix in R_q^{k×l}).
export function matTiles(M, opt) {
  const g = new THREE.Group(), r = M.length, c = M[0].length;
  M.forEach((row, i) => row.forEach((p, j) => {
    const t = polyTile(p, opt); t.position.set((j - (c - 1) / 2) * S, ((r - 1) / 2 - i) * S, 0); g.add(t);
  }));
  g.userData = { w: c * S - GAP, h: r * S - GAP };
  return g;
}
// A byte string. Up to 64 bytes: one cube per byte. Longer: one cube per 32 bytes.
export function byteStrip(bytes, { color = null, per: perOpt = null } = {}) {
  const g = new THREE.Group();
  const per = perOpt ?? (bytes.length <= 64 ? 1 : 32), n = Math.ceil(bytes.length / per), cube = per === 1 ? 0.34 : 0.5;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(cube * 0.86, cube * 0.86, cube * 0.86),
    new THREE.MeshStandardMaterial({ roughness: 0.5, transparent: true }), n);
  const m = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    m.makeTranslation((i - (n - 1) / 2) * cube, 0, cube / 2);
    mesh.setMatrixAt(i, m);
    const b = bytes[i * per];
    if (color != null) col.set(color).offsetHSL(0, 0, (b / 255 - 0.5) * 0.35); else col.setHSL(b / 255, 0.6, 0.55);
    mesh.setColorAt(i, col);
  }
  g.add(mesh);
  g.userData = { w: n * cube, h: cube, grow: [mesh], per };
  return g;
}
// A big text sign, such as "·", "+", "=" or "SHA-512".
function textSign(html, cls = 'op') {
  const g = new THREE.Group();
  g.add(label(html, [0, 0, 0.3], cls));
  g.userData = { w: 1.5, h: 1.5 };
  return g;
}

// ---------- layout helpers ----------
// Put objects in a row, left to right, centred on x0. Each item may give its width w.
export function row(items, y, x0 = null) {
  const widths = items.map((o) => o.w ?? 1.6), total = widths.reduce((a, b) => a + b, 0) + 0.8 * (items.length - 1);
  let x = x0 ?? -total / 2;
  return items.map((o, i) => { const r = { ...o, at: [x + widths[i] / 2, y] }; x += widths[i] + 0.8; delete r.w; return r; });
}
export const op = (id, s) => ({ id, kind: 'op', data: s, w: 1.2 });

// ---------- the view ----------
// spec of one object: { id, kind: 'poly'|'vec'|'mat'|'bytes'|'op'|'arrow', data, opt, at: [x, y],
//                        name (label above), from: [x, y] (slide in from here) }
// spec of one step:   { title, text (HTML), detail (text), add: [objects], use: [ids to keep bright] }
export function createPipeline(el, { onNew, newLabel = 'New run' } = {}) {
  const mainEls = [...el.children];
  const wrap = document.createElement('div'); wrap.className = 'pipe'; el.appendChild(wrap);
  const st = createStage(wrap, { camPos: [0, -14, 40] });
  const root = new THREE.Group(); st.scene.add(root);

  const card = document.createElement('div'); card.className = 'card';
  card.innerHTML = `<div class="card-nav"><button class="act" data-a="prev">◀</button><span class="card-pos"></span>
    <button class="act primary" data-a="next">Next ▶</button><button class="act" data-a="new">${newLabel}</button></div>
    <div class="card-title"></div><div class="card-text"></div><pre class="card-detail"></pre>`;
  wrap.appendChild(card);
  const keyEl = document.createElement('div'); keyEl.className = 'legend';
  keyEl.innerHTML = `<div><b>How to read</b></div><div>tile = one polynomial (256 numbers)</div><div>bar height ≈ log |number|</div>
    <div><i style="background:#a78bfa"></i>positive  <i style="background:#fb923c"></i>negative</div><div>strip of cubes = bytes</div>`;
  wrap.appendChild(keyEl);

  let steps = [], k = 0, cam = null, growing = [];
  const q = (s) => card.querySelector(s);

  function make(o) {
    switch (o.kind) {
      case 'poly': return polyTile(o.data, o.opt || {});
      case 'vec': return vecTiles(o.data, o.opt || {});
      case 'mat': return matTiles(o.data, o.opt || {});
      case 'bytes': return byteStrip(o.data, o.opt || {});
      case 'op': return textSign(o.data, o.cls || 'op');
      default: throw new Error('unknown kind ' + o.kind);
    }
  }
  function setOpacity(g, a) {
    g.traverse((x) => {
      if (x.material) { x.material.opacity = a * (x.material.userData.base ?? (x.material.userData.base = x.material.opacity)); }
      if (x.isCSS2DObject) x.element.style.opacity = a;
    });
  }
  function go(i) {
    k = Math.max(0, Math.min(steps.length - 1, i));
    clear(root); growing = [];
    const byId = new Map(), fresh = [], use = new Set(steps[k].use || []);
    for (let j = 0; j <= k; j++) for (const o of steps[j].add || []) {
      if (o.kind === 'arrow') continue;
      const g = make(o);
      g.position.set(o.at[0], o.at[1], 0);
      if (o.name) g.add(label(o.name, [0, g.userData.h / 2 + 0.9, 0.2], 'pname' + (o.cls ? ' ' + o.cls : '')));
      root.add(g); byId.set(o.id, g);
      if (j === k) { fresh.push(g); if (o.from) g.userData.from = o.from; } else if (!use.has(o.id)) setOpacity(g, 0.22);
    }
    // Arrows (drawn after the objects so that they can refer to them).
    for (let j = 0; j <= k; j++) for (const o of steps[j].add || []) {
      if (o.kind !== 'arrow') continue;
      const l = line([[...o.from, 0.2], [...o.to, 0.2]], { color: C.white, dashed: true, opacity: j === k ? 0.8 : 0.2 });
      root.add(l);
      if (o.text) { const t = label(o.text, [(o.from[0] + o.to[0]) / 2, (o.from[1] + o.to[1]) / 2, 0.4], 'arrowtxt'); if (j !== k) t.element.style.opacity = 0.25; root.add(t); }
    }
    // New objects grow up out of the board (or slide in).
    const t0 = performance.now();
    for (const g of fresh) growing.push({ g, t0, to: g.position.clone() });
    // Camera: frame the new objects and the objects in use.
    const box = new THREE.Box2();
    const frameIds = steps[k].frame || [...(steps[k].add || []).filter((o) => o.kind !== 'arrow').map((o) => o.id), ...use];
    for (const id of frameIds) {
      const g = byId.get(id); if (!g) continue;
      const { w, h } = g.userData;
      box.expandByPoint(new THREE.Vector2(g.position.x - w / 2, g.position.y - h / 2));
      box.expandByPoint(new THREE.Vector2(g.position.x + w / 2, g.position.y + h / 2 + 1.5));
    }
    if (!box.isEmpty()) {
      const c = box.getCenter(new THREE.Vector2()), sz = box.getSize(new THREE.Vector2());
      // Fit the box in the top 60% of the view (the card covers the bottom).
      const aspect = st.camera.aspect || 1.4;
      const d = Math.max(sz.x / aspect * 1.35, sz.y * 1.95, 12) + 5;
      const ty = c.y - d * 0.2;
      cam = { t0, fromT: st.controls.target.clone(), fromP: st.camera.position.clone(),
        toT: new THREE.Vector3(c.x, ty, 0), toP: new THREE.Vector3(c.x, ty - d * 0.38, d * 0.93) };
    }
    const s = steps[k];
    q('.card-pos').textContent = `${k + 1} / ${steps.length}`;
    q('.card-title').innerHTML = s.title;
    q('.card-text').innerHTML = s.text || '';
    q('.card-detail').textContent = s.detail || '';
    q('.card-detail').style.display = s.detail ? 'block' : 'none';
    q('[data-a=prev]').disabled = k === 0;
    q('[data-a=next]').disabled = k === steps.length - 1;
  }
  st.onTick((t) => {
    for (const a of growing) {
      const f = REDUCED_MOTION ? 1 : Math.min(1, (t - a.t0) / 700), e = 1 - (1 - f) ** 3;
      if (a.g.userData.from) { const [fx, fy] = a.g.userData.from; a.g.position.set(fx + (a.to.x - fx) * e, fy + (a.to.y - fy) * e, 0); }
      else a.g.scale.set(1, 1, Math.max(0.01, e));
    }
    growing = growing.filter((a) => !REDUCED_MOTION && t - a.t0 < 720);
    if (cam) {
      const f = REDUCED_MOTION ? 1 : Math.min(1, (t - cam.t0) / 900), e = f * f * (3 - 2 * f);
      st.controls.target.lerpVectors(cam.fromT, cam.toT, e);
      st.camera.position.lerpVectors(cam.fromP, cam.toP, e);
      if (f >= 1) cam = null;
    }
  });
  q('[data-a=prev]').onclick = () => go(k - 1);
  q('[data-a=next]').onclick = () => go(k + 1);
  q('[data-a=new]').onclick = () => onNew?.();
  if (!onNew) q('[data-a=new]').style.display = 'none';

  return {
    stage: st,
    setSteps(s, at = 0) { steps = s; go(at); },
    get step() { return k; },
    // Show this view (true) or the chapter's main picture (false).
    show(on) {
      wrap.style.display = on ? 'block' : 'none';
      for (const e of mainEls) e.style.visibility = on ? 'hidden' : '';
    },
  };
}

// A switch at the top-left of the stage between the main picture and the step view.
// Returns an object with start/stop for main.js.
export function withModes(el, mainStage, pipe, names, onFirstSteps) {
  const bar = document.createElement('div'); bar.className = 'modes';
  bar.innerHTML = names.map((n, i) => `<button class="${i ? '' : 'on'}" data-m="${i}">${n}</button>`).join('');
  el.appendChild(bar);
  let mode = 0, active = false, started = false;
  const set = (m) => {
    mode = m;
    bar.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === m));
    pipe.show(m === 1);
    if (m === 1 && !started) { started = true; onFirstSteps?.(); }
    if (!active) return;
    if (m === 1) { mainStage.stop(); pipe.stage.start(); } else { pipe.stage.stop(); mainStage.start(); }
  };
  bar.querySelectorAll('button').forEach((b) => (b.onclick = () => set(+b.dataset.m)));
  return {
    start() { active = true; set(mode); },
    stop() { active = false; mainStage.stop(); pipe.stage.stop(); },
    setMode: set,
  };
}
