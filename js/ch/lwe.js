// Chapter 4: LWE seen as a noisy q-ary lattice (Menezes §3–4).
import { createStage, THREE, C, points, ball, line, label, clear, box } from '../stage.js';
import { mod, gaussian, randInt } from '../math.js';
import { $, bindSliders, legend, hint } from '../ui.js';

export const id = 'lwe';
export const title = 'LWE';
export const glossary = {"s": "The secret. Here n = 1, so s is one number mod q.", "A": "The public matrix. Here it is one column of 3 numbers (m = 3, n = 1)."};
export const html = `
<h2>Learning With Errors</h2>
<p class="src">Menezes §3 (SIS, LWE) and §4.1</p>
<h3>The idea in plain words</h3>
<ol>
  <li>Take a secret number s. Give people many equations like “3·s = 7 (mod 23)”. With exact equations, school algebra finds s at once.</li>
  <li>Now make each equation <b>a little wrong</b>: add a small random error to each answer.</li>
  <li>Suddenly the problem is very hard: this is <b>Learning With Errors</b> (LWE).</li>
  <li>Why? The exact answers form a lattice (grey points). The errors move each answer a little away from its lattice point (red). To find s, you must find the nearest lattice point: the hard problem of chapter 2.</li>
  <li>LWE is the base of ML-KEM and ML-DSA.</li>
</ol>
<h3>The details</h3>
<p><b>LWE:</b> you get a public random matrix <code>A</code> (m × n, entries mod q) and a vector
<code>b = A·s + e (mod q)</code>. The secret <code>s</code> is random. The error <code>e</code> is <b>small</b>. Find s.</p>
<p>Without e, Gaussian elimination finds s at once. With e, the problem is believed to be hard, also for quantum computers.</p>
<h3>The picture</h3>
<p>The vectors <code>A·s mod q</code>, for all s, and all their shifts by multiples of q, make a <b>q-ary lattice</b> Λ<sub>q</sub>(A).
Here n = 1 and m = 3, so each grey point in the q×q×q cube is one value of s.
(The cube wraps around at the edges.)</p>
<p>The LWE sample <b class="cr">b</b> is the true point <b class="c1">A·s</b> plus a small move. So LWE is a BDD instance: find the lattice point near b.</p>
<div class="ctl">
  <div class="row"><label>q</label><input type="range" data-k="q" min="11" max="41" step="2" value="23"><output></output></div>
  <div class="row"><label>σ (noise)</label><input type="range" data-k="sigma" min="0" max="4" step="0.1" value="0.8"><output></output></div>
  <div class="row"><button class="act primary" data-id="sample">New sample</button><button class="act" data-id="newA">New A</button></div>
  <div class="out" data-id="info"></div>
</div>
<p>Increase σ. The noise ball (red, radius 2σ) starts to touch other lattice points. Then the nearest point is often the wrong one, and the attacker gets the wrong s.</p>
<h3>Why real LWE is hard</h3>
<p>In this toy the attacker simply tries all q values of s. In ML-KEM, s has 256·k coefficients, so there are about 3329^768 values.
The lattice has dimension in the hundreds, and LLL/BKZ (chapter 3) cannot find the close point in time.</p>
<p>A scheme designer chooses the noise like this:</p>
<ul><li>large enough to make the lattice problem hard,</li>
<li>small enough that the key owner, who knows s, can remove it (chapter 5).</li></ul>
`;

export function init(text, el) {
  const st = createStage(el, { camPos: [31, -28, 25], up: [0, 0, 1] });
  legend(el, [['#94a3b8', 'lattice points A·s mod q'], ['#4ade80', 'true A·s'], ['#f87171', 'b = A·s + e'], ['#facc15', 'nearest point to b']]);
  hint(el, 'Drag to rotate · scroll to zoom');
  const g = new THREE.Group(); st.scene.add(g);
  let a = null, s = 0, e = [0, 0, 0];
  const P = bindSliders(text, (k) => { if (k === 'q') newA(); else { newE(); draw(); } });

  function newA() { const q = P.q; a = [1, 1 + randInt(q - 1), 1 + randInt(q - 1)]; s = randInt(q); newE(); draw(); }
  function newE() { e = [0, 0, 0].map(() => Math.round(gaussian(P.sigma || 1e-9))); }
  const pt = (sv) => a.map((ai) => mod(ai * sv, P.q));
  const tdist = (x, y, q) => Math.hypot(...x.map((xi, i) => { const d = Math.abs(xi - y[i]) % q; return Math.min(d, q - d); }));
  function decode(b, q) { let best = 0, bd = Infinity; for (let v = 0; v < q; v++) { const d = tdist(pt(v), b, q); if (d < bd) { bd = d; best = v; } } return best; }

  function draw() {
    clear(g);
    const q = P.q, o = -q / 2;
    const at = (p) => [p[0] + o, p[1] + o, p[2] + o];
    const cube = box([q, q, q], { wire: true, color: C.dim }); g.add(cube);
    const all = []; for (let v = 0; v < q; v++) all.push(at(pt(v)));
    g.add(points(all, { r: 0.32 }));
    const As = pt(s), b = As.map((x, i) => mod(x + e[i], q));
    const guess = decode(b, q);
    g.add(ball(at(As), { color: C.good, r: 0.5 }));
    g.add(ball(at(b), { color: C.target, r: 0.42 }));
    if (P.sigma > 0) g.add(ball(at(As), { color: C.target, r: 2 * P.sigma, opacity: 0.12 }));
    g.add(ball(at(pt(guess)), { color: C.babai, r: 0.62, opacity: 0.55 }));
    // Draw the error as a line (no wrap: only when it does not cross the cube edge).
    const raw = As.map((x, i) => x + e[i]);
    if (raw.every((x) => x >= 0 && x < q)) g.add(line([at(As), at(b)], { color: C.target }));
    g.add(label('A·s', at(As).map((x, i) => x + (i === 2 ? 1.2 : 0)), 'b1'), label('b', at(b).map((x, i) => x - (i === 2 ? 1.2 : 0)), 'red'));
    // Monte Carlo: how often is the nearest point the true one at this σ?
    let ok = 0; const T = 400;
    for (let t = 0; t < T; t++) {
      const ss = randInt(q), ee = [0, 0, 0].map(() => Math.round(gaussian(P.sigma || 1e-9)));
      const bb = pt(ss).map((x, i) => mod(x + ee[i], q));
      if (decode(bb, q) === ss) ok++;
    }
    $(text, '[data-id=info]').innerHTML =
      `A = (${a.join(', ')})ᵀ   q = ${q}\n` +
      `secret s = ${s}\n` +
      `<span class="c1">A·s mod q = (${As.join(', ')})</span>\n` +
      `e = (${e.join(', ')})\n` +
      `<span class="cr">b = A·s + e = (${b.join(', ')})</span>\n` +
      `nearest point gives s′ = ${guess}  ${guess === s ? '<span class="ok">correct</span>' : '<span class="bad">wrong</span>'}\n\n` +
      `${T} random samples at σ = ${P.sigma}: nearest point correct ${(100 * ok / T).toFixed(0)}%`;
  }
  $(text, '[data-id=sample]').onclick = () => { s = randInt(P.q); newE(); draw(); };
  $(text, '[data-id=newA]').onclick = newA;
  newA();
  return st;
}
