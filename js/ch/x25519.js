// Chapter: X25519, elliptic-curve Diffie–Hellman. A toy curve mod 97 shows
// scalar multiplication as a path of jumps. A curve over the real numbers
// shows the point-addition rule. A real X25519 exchange runs in WebCrypto.
import { createStage, THREE, C, points, ball, label, clear, line, REDUCED_MOTION } from '../stage.js';
import { hex, bytesEqual } from '../math.js';
import { $, bindSliders, legend, hint } from '../ui.js';

export const id = 'x25519';
export const title = 'X25519';
export const glossary = {
  G: 'The base point: a fixed, public point on the curve. Everybody uses the same G.',
  a: 'Alice’s secret number (her private key).',
  b: 'Bob’s secret number (his private key).',
  A: 'Alice’s public point A = a·G.',
  B: 'Bob’s public point B = b·G.',
  P: 'A point on the curve.',
  Q: 'A second point on the curve.',
  p: 'The prime modulus of the curve. X25519 uses p = 2²⁵⁵ − 19.',
};
export const html = `
<h2>X25519: Diffie–Hellman on an elliptic curve</h2>
<p class="src">RFC 7748 (X25519), Curve25519 (Bernstein, 2006)</p>

<h3>The idea in plain words</h3>
<p>Alice and Bob want a shared secret, but every message they send can be read by others.</p>
<ol>
  <li>Everybody agrees on a public starting point <b>G</b> on a curve.</li>
  <li>Alice picks a secret number <b>a</b>. She “jumps” a times from G, with a special rule for jumps. She ends at the point <b>A = a·G</b> and publishes it.</li>
  <li>Bob does the same with his secret <b>b</b> and publishes <b>B = b·G</b>.</li>
  <li>Alice jumps a times from Bob's point B. Bob jumps b times from Alice's point A.</li>
  <li>Both end at the same point, <b>a·b·G</b>. That point is the shared secret.</li>
</ol>
<p>The jumps land at places that look random. So if you see only A, you cannot tell how many jumps (a) made it. That is the <b>discrete logarithm problem</b>.</p>

<h3>Picture 1: how to add two points</h3>
<p>An elliptic curve is the set of points (x, y) with <code>y² = x³ + αx + β</code>. To add two points P and Q:</p>
<ol>
  <li>Draw the straight line through P and Q.</li>
  <li>The line hits the curve at exactly one more point, R.</li>
  <li>Reflect R in the x-axis (change the sign of y). The result is <b>P + Q</b>.</li>
</ol>
<p>To add P to itself (P + P = 2·P), use the tangent line at P. Then a·G means G + G + … + G (a times).</p>
<div class="ctl">
  <div class="row"><label><input type="radio" name="xv" value="real" checked> Picture 1: real numbers</label></div>
  <div class="row"><label>P at x =</label><input type="range" data-k="xp" min="-1.7" max="2.4" step="0.01" value="-1.2"><output></output></div>
  <div class="row"><label>Q at x =</label><input type="range" data-k="xq" min="-1.7" max="2.4" step="0.01" value="0.4"><output></output></div>
  <div class="out" data-id="add"></div>
</div>

<h3>Picture 2: the same rule, mod p</h3>
<p>Cryptography uses whole numbers mod a prime p, not real numbers. The same formulas work, but every result wraps around, as on the ring in chapter 5.
The smooth curve becomes a <b>cloud of separate points</b>. Here p = 97, so x and y run from 0 to 96 and the curve is <code>y² = x³ + 2x + 3 (mod 97)</code>.</p>
<p>Now follow G, 2·G, 3·G, …: each jump lands somewhere unexpected. The path has no visible pattern. That is why a is hard to find from a·G.</p>
<div class="ctl">
  <div class="row"><label><input type="radio" name="xv" value="mod"> Picture 2: mod 97</label></div>
  <div class="row"><label>a (Alice)</label><input type="range" data-k="a" min="2" max="49" step="1" value="13"><output></output></div>
  <div class="row"><label>b (Bob)</label><input type="range" data-k="b" min="2" max="49" step="1" value="29"><output></output></div>
  <div class="row"><button class="act" data-id="pa">1. Alice: A = a·G</button><button class="act" data-id="pb">2. Bob: B = b·G</button></div>
  <div class="row"><button class="act primary" data-id="ps">3. Both: a·B and b·A</button></div>
  <div class="out" data-id="dh">Choose Picture 2, then press the buttons in order.</div>
</div>
<div class="note">The toy curve has only about 100 points, so you could try every a. Curve25519 has about 2²⁵² points. With the best known methods, a normal computer needs about 2¹²⁶ steps to find a. Alice needs only about 255 “doubling” steps to compute a·G (double-and-add), so she is fast and the attacker is slow.</div>

<h3>Real X25519</h3>
<p>X25519 uses Curve25519: <code>y² = x³ + 486662x² + x</code> mod p = 2²⁵⁵ − 19. Only the x-coordinate is sent, so a public key is <b>32 bytes</b>. A private key is also 32 bytes.</p>
<div class="ctl"><button class="act primary" data-id="real">Run a real X25519 exchange</button>
  <div class="out" data-id="realout">This uses your browser's WebCrypto.</div></div>

<h3>Why it is not enough any more</h3>
<p>A large quantum computer can run <b>Shor's algorithm</b>, which finds a from a·G quickly. Such a computer does not exist yet. But an attacker can record traffic today and decrypt it later. So TLS now adds ML-KEM to X25519: see the next chapter.</p>
`;

// ---------- toy curve y² = x³ + 2x + 3 mod 97 ----------
const P_ = 97, CA = 2, CB = 3;
const md = (x) => ((x % P_) + P_) % P_;
const inv = (x) => { let r = 1, b = md(x), e = P_ - 2; while (e) { if (e & 1) r = (r * b) % P_; b = (b * b) % P_; e >>= 1; } return r; };
function add(Pt, Qt) {
  if (!Pt) return Qt; if (!Qt) return Pt;
  const [x1, y1] = Pt, [x2, y2] = Qt;
  if (x1 === x2 && md(y1 + y2) === 0) return null; // P + (−P) = point at infinity
  const m = x1 === x2 ? md((3 * x1 * x1 + CA) * inv(2 * y1)) : md((y2 - y1) * inv(x2 - x1));
  const x3 = md(m * m - x1 - x2);
  return [x3, md(m * (x1 - x3) - y1)];
}
const mul = (k, Pt) => { let R = null; for (let i = 0; i < k; i++) R = add(R, Pt); return R; };
const ALL = []; for (let x = 0; x < P_; x++) for (let y = 0; y < P_; y++) if (md(y * y - (x * x * x + CA * x + CB)) === 0) ALL.push([x, y]);
function order(Pt) { let R = Pt, n = 1; while (R) { R = add(R, Pt); n++; } return n; }
const G = ALL.reduce((best, p) => (order(p) > order(best) ? p : best), ALL[0]);
const ORD = order(G);

export function init(text, el) {
  const st = createStage(el, { camPos: [0, -6, 52] });
  legend(el, [['#94a3b8', 'curve points'], ['#facc15', 'G (start)'], ['#4ade80', 'Alice'], ['#60a5fa', 'Bob'], ['#a78bfa', 'shared']]);
  hint(el, 'Drag to rotate · scroll to zoom');
  const g = new THREE.Group(); st.scene.add(g);
  const P = bindSliders(text, (k) => { if (k === 'xp' || k === 'xq') { setView('real'); } else { paths = []; if (view === 'mod') drawMod(); } });
  let view = 'real', paths = [], anim = null;
  for (const r of text.querySelectorAll('input[name=xv]')) r.onchange = () => setView(r.value);
  function setView(v) { view = v; text.querySelector(`input[name=xv][value=${v}]`).checked = true; v === 'real' ? drawReal() : drawMod(); }

  // ---------- picture 1: real numbers, y² = x³ − 2x + 2 ----------
  const f = (x) => x ** 3 - 2 * x + 2, SC = 5.5;
  const onCurve = (x) => [x, Math.sqrt(Math.max(0, f(x)))];
  function drawReal() {
    clear(g); anim = null;
    // Lowest x with f(x) ≥ 0 (one real root near −1.77).
    let x0 = -1.769292354;
    const up = [], dn = [];
    for (let i = 0; i <= 200; i++) { const x = x0 + (i / 200) ** 1.6 * (2.6 - x0); const y = Math.sqrt(Math.max(0, f(x))); up.push([x * SC, y * SC]); dn.push([x * SC, -y * SC]); }
    g.add(line([...dn.reverse(), ...up], { color: C.white, opacity: 0.85 }));
    g.add(line([[-12, 0], [16, 0]], { color: C.grid }), line([[0, -22], [0, 22]], { color: C.grid }));
    g.add(label('y² = x³ − 2x + 2', [9, 17, 0], 'small'));
    let [x1, y1] = onCurve(P.xp), [x2, y2] = onCurve(P.xq);
    const same = Math.abs(x1 - x2) < 1e-3;
    const m = same ? (3 * x1 * x1 - 2) / (2 * y1) : (y2 - y1) / (x2 - x1);
    const x3 = m * m - x1 - x2, y3r = y1 + m * (x3 - x1); // R (on the line), P+Q = (x3, −y3r)
    const xs = [Math.min(x1, x2, x3) - 0.6, Math.max(x1, x2, x3) + 0.6];
    g.add(line(xs.map((x) => [x * SC, (y1 + m * (x - x1)) * SC]), { color: C.purple }));
    g.add(line([[x3 * SC, y3r * SC], [x3 * SC, -y3r * SC]], { color: C.babai, dashed: true }));
    g.add(ball([x1 * SC, y1 * SC], { color: C.good, r: 0.45 }), label('P', [x1 * SC - 1, y1 * SC + 1.2], 'b1 big'));
    if (!same) g.add(ball([x2 * SC, y2 * SC], { color: C.b2, r: 0.45 }), label('Q', [x2 * SC + 1, y2 * SC + 1.2], 'b2 big'));
    g.add(ball([x3 * SC, y3r * SC], { color: C.dim, r: 0.4 }), label('R', [x3 * SC + 1, y3r * SC], 'small'));
    g.add(ball([x3 * SC, -y3r * SC], { color: C.babai, r: 0.5 }), label(same ? '2·P' : 'P + Q', [x3 * SC + 1.4, -y3r * SC], 'yellow big'));
    $(text, '[data-id=add]').innerHTML =
      `P = (${x1.toFixed(2)}, ${y1.toFixed(2)})${same ? '   (Q = P: use the tangent line)' : `\nQ = (${x2.toFixed(2)}, ${y2.toFixed(2)})`}\n` +
      `slope m = ${m.toFixed(3)}\nR = (${x3.toFixed(2)}, ${y3r.toFixed(2)})   third point on the line\n<span class="cy">${same ? '2·P' : 'P + Q'} = (${x3.toFixed(2)}, ${(-y3r).toFixed(2)})</span>   R reflected`;
  }

  // ---------- picture 2: mod 97 ----------
  const S2 = 0.3, at = (pt) => [(pt[0] - 48) * S2, (pt[1] - 48) * S2, 0];
  function path(k, start, color, name) {
    const pts = []; let R = null;
    for (let i = 1; i <= k; i++) { R = add(R, start); pts.push(R); }
    return { pts, color, name, end: R };
  }
  function drawMod() {
    clear(g); view = 'mod';
    // Frame and grid labels.
    const E = 48.5 * S2;
    g.add(line([[-E, -E], [E, -E], [E, E], [-E, E], [-E, -E]], { color: C.grid }));
    for (const v of [0, 24, 48, 72, 96]) { g.add(label(String(v), [(v - 48) * S2, -E - 0.9, 0], 'small'), label(String(v), [-E - 1.2, (v - 48) * S2, 0], 'small')); }
    g.add(label('x →', [E - 1, -E - 2, 0], 'small'), label('y ↑', [-E - 2.4, E - 1, 0], 'small'));
    g.add(points(ALL.map(at), { r: 0.17, color: C.point }));
    g.add(ball(at(G), { color: C.babai, r: 0.42 }), label('G', at(G).map((v, i) => v + (i === 1 ? 1 : 0)), 'yellow big'));
    for (const p of paths) {
      const n = p.shown ?? p.pts.length;
      const seq = p.from ? [p.from, ...p.pts.slice(0, n)] : [G, ...p.pts.slice(0, n)];
      const dim = p.who !== 's' && paths.some((x) => x.who === 's');
      g.add(line(seq.filter(Boolean).map((q) => [...at(q).slice(0, 2), p.z]), { color: p.color, opacity: dim ? 0.12 : 0.75 }));
      if (n >= p.pts.length && p.end) { g.add(ball([...at(p.end).slice(0, 2), p.z], { color: p.color, r: 0.5 }), label(p.name, at(p.end).map((v, i) => v + (i === 1 ? -1.1 : 0)), p.cls)); }
    }
  }
  function run(list) {
    paths.push(...list.map((p) => ({ ...p, shown: REDUCED_MOTION ? p.pts.length : 0 })));
    anim = REDUCED_MOTION ? null : { t0: performance.now() };
    setView('mod');
  }
  st.onTick((t) => {
    if (!anim || view !== 'mod') return;
    let busy = false;
    for (const p of paths) if (p.shown < p.pts.length) { p.shown = Math.min(p.pts.length, Math.floor((t - anim.t0) / 90)); busy = true; }
    drawMod();
    if (!busy) anim = null;
  });
  const fmtPt = (q) => (q ? `(${q[0]}, ${q[1]})` : '∞ (point at infinity)');
  const dh = $(text, '[data-id=dh]');
  $(text, '[data-id=pa]').onclick = () => {
    paths = paths.filter((p) => p.who !== 'a');
    const pa = path(P.a, G, C.good, `A = ${P.a}·G`); run([{ ...pa, who: 'a', z: 0.1, cls: 'b1' }]);
    dh.innerHTML = `G = ${fmtPt(G)}   (G has order ${ORD}: ${ORD}·G = ∞)\n<span class="c1">Alice: a = ${P.a} (secret)\n  A = a·G = ${fmtPt(pa.end)} (public)</span>\nThe green path is G, 2G, 3G, …, ${P.a}G.`;
  };
  $(text, '[data-id=pb]').onclick = () => {
    paths = paths.filter((p) => p.who !== 'b');
    const pb = path(P.b, G, C.b2, `B = ${P.b}·G`); run([{ ...pb, who: 'b', z: 0.2, cls: 'b2' }]);
    dh.innerHTML += `\n<span class="c2">Bob: b = ${P.b} (secret)\n  B = b·G = ${fmtPt(pb.end)} (public)</span>`;
  };
  $(text, '[data-id=ps]').onclick = () => {
    const A = mul(P.a, G), B = mul(P.b, G);
    if (!paths.some((p) => p.who === 'a')) $(text, '[data-id=pa]').onclick();
    if (!paths.some((p) => p.who === 'b')) $(text, '[data-id=pb]').onclick();
    paths = paths.filter((p) => p.who !== 's');
    const s1 = path(P.a, B, C.purple, 'a·B = b·A'), s2 = path(P.b, A, C.pink, '');
    run([{ ...s1, from: B, who: 's', z: 0.3, cls: 'purple big' }, { ...s2, from: A, who: 's', z: 0.4, cls: '' }]);
    const same = (s1.end && s2.end && s1.end[0] === s2.end[0] && s1.end[1] === s2.end[1]) || (!s1.end && !s2.end);
    dh.innerHTML += `\n\n<span class="cp">Alice: a·B = ${P.a}·${fmtPt(B)} = ${fmtPt(s1.end)}</span>\n<span class="ck">Bob:   b·A = ${P.b}·${fmtPt(A)} = ${fmtPt(s2.end)}</span>\n` +
      (same ? `<span class="ok">Same point = ${P.a}·${P.b}·G = ${(P.a * P.b) % ORD}·G. This is the shared secret.</span>` : '<span class="bad">Different?!</span>') +
      `\nThe purple path starts at B, the pink path starts at A. They end at the same point.`;
  };

  // ---------- real X25519 ----------
  $(text, '[data-id=real]').onclick = async () => {
    const out = $(text, '[data-id=realout]');
    try {
      const X = { name: 'X25519' };
      const ka = await crypto.subtle.generateKey(X, true, ['deriveBits']), kb = await crypto.subtle.generateKey(X, true, ['deriveBits']);
      const raw = async (k) => new Uint8Array(await crypto.subtle.exportKey('raw', k));
      const priv = async (k) => new Uint8Array(await crypto.subtle.exportKey('pkcs8', k)).slice(-32);
      const [a, A, b, B] = [await priv(ka.privateKey), await raw(ka.publicKey), await priv(kb.privateKey), await raw(kb.publicKey)];
      const sA = new Uint8Array(await crypto.subtle.deriveBits({ name: 'X25519', public: kb.publicKey }, ka.privateKey, 256));
      const sB = new Uint8Array(await crypto.subtle.deriveBits({ name: 'X25519', public: ka.publicKey }, kb.privateKey, 256));
      out.innerHTML = `<span class="c1">Alice  a = ${hex(a)}  (secret)\n       A = ${hex(A)}  (public, 32 B)</span>\n` +
        `<span class="c2">Bob    b = ${hex(b)}  (secret)\n       B = ${hex(B)}  (public, 32 B)</span>\n` +
        `<span class="cp">Alice: a·B = ${hex(sA)}</span>\n<span class="ck">Bob:   b·A = ${hex(sB)}</span>\n` +
        (bytesEqual(sA, sB) ? '<span class="ok">Same 32-byte shared secret.</span>' : '<span class="bad">Different.</span>');
    } catch (e) { out.innerHTML = `<span class="bad">${e.name}: ${e.message}</span>\nThis browser may not support X25519 in WebCrypto.`; }
  };
  setView('real');
  return st;
}
