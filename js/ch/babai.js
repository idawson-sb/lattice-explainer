// Chapter 2: CVP and Babai's rounding method (Menezes §2.4–2.5, Example 2.25).
import { createStage, THREE, C, points, arrow, polygon, label, clear, latticePoints, axes, ball, line } from '../stage.js';
import { v2, babaiRound, babaiNearestPlane, closestBrute } from '../math.js';
import { $, legend, hint, vec } from '../ui.js';

export const id = 'babai';
export const title = 'CVP & Babai';
export const glossary = {"t": "The target point. It is usually not a lattice point.", "x": "The lattice point that Babai rounding gives."};
export const html = `
<h2>The closest vector problem</h2>
<p class="src">Menezes §2.4–2.5, Example 2.25</p>
<h3>The idea in plain words</h3>
<ol>
  <li>Someone gives you a point <b>t</b> that is not on the grid. Which grid point is nearest? This is the <b>closest vector problem</b> (CVP).</li>
  <li>A simple method (Babai's rounding): measure t in units of the two arrows, and round each number to the nearest whole number.</li>
  <li>With short, square arrows, rounding gives the nearest point, or one very near it.</li>
  <li>With long, skewed arrows, rounding can give a point far away, although the grid is the same.</li>
  <li>So the quality of your arrows decides if you can solve the problem. In cryptography, only the key owner has good arrows.</li>
</ol>
<h3>The details</h3>
<p><b>CVP:</b> you get a basis B and a target point <b class="cr">t</b>. Find the lattice point nearest to t.
In high dimension (n ≈ 500 and more), no known algorithm, classical or quantum, solves CVP fast for a bad basis.</p>
<p><b>Babai's rounding method:</b> write t in the basis, <code>t = a₁b₁ + a₂b₂</code> with real aᵢ.
Round each aᵢ to the nearest integer. The result <b class="cy">x</b> is a lattice point.</p>
<p>The error <code>t − x</code> is always inside <code>P½(B) = { a₁b₁ + a₂b₂ : −½ ≤ aᵢ &lt; ½ }</code>, the purple cell around x.
For a good basis this cell is small and round, so x is near t.
For a bad basis this cell is long and thin, so x can be far from t.</p>
<div class="ctl">
  <div class="row"><label>Basis</label>
    <select data-id="basis">
      <option value="good">good B: (5,3), (2,7)</option>
      <option value="bad">bad B′ = U·B: (12,13), (7,10)</option>
    </select></div>
  <div class="row"><label>Method</label>
    <select data-id="method">
      <option value="round">Babai rounding</option>
      <option value="plane">Babai nearest plane</option>
    </select></div>
  <div class="row"><button class="act" data-id="ex">Example 2.25: t = (5, 6)</button>
    <button class="act" data-id="rand">Random t</button></div>
  <div class="out" data-id="info"></div>
</div>
<p><b>Click in the plane</b> to move t. Then change the basis. The lattice does not change, but the answer does.</p>
<h3>The link to cryptography</h3>
<p>Think of t as “a lattice point plus a small error”. With a good basis, the owner rounds and gets the exact point back.
With a bad basis, an attacker gets a wrong point. This is the <b>bounded distance decoding</b> (BDD) problem.
LWE (chapter 4) is BDD in disguise.</p>
<div class="note">The paper uses column vectors. This page writes bases as rows, so B′ = U·B here.</div>
`;

const BASES = { good: [[5, 3], [2, 7]], bad: [[12, 13], [7, 10]] };
const R = 22;

export function init(text, el) {
  const st = createStage(el, { camPos: [0, 0, 50], rotate: true });
  legend(el, [['#f87171', 'target t'], ['#facc15', 'Babai answer'], ['#4ade80', 'true closest point'], ['#a78bfa', 'P½(B) around Babai answer']]);
  hint(el, 'Click to place t · drag to rotate');
  st.scene.add(axes(R));
  st.scene.add(points(latticePoints(BASES.good, R, 40), { r: 0.28 }));
  const g = new THREE.Group(); st.scene.add(g);
  let t = [5, 6];

  function draw() {
    clear(g);
    const B = BASES[$(text, '[data-id=basis]').value];
    const plane = $(text, '[data-id=method]').value === 'plane';
    const res = plane ? babaiNearestPlane(B, t) : babaiRound(B, t);
    const x = res.point, best = closestBrute(B, t);
    // P½(B) cell centred on x: every t inside it rounds to x.
    const h = (a, b) => v2.add(x, v2.add(v2.scale(B[0], a), v2.scale(B[1], b)));
    if (!plane) g.add(polygon([h(-.5, -.5), h(.5, -.5), h(.5, .5), h(-.5, .5)], { color: C.purple, opacity: 0.22 }));
    g.add(arrow([0, 0, 0.05], [...B[0], 0.05], C.b1), arrow([0, 0, 0.05], [...B[1], 0.05], C.b2));
    g.add(ball([...t, 0.1], { color: C.target, r: 0.45 }), label('t', [t[0] + 0.8, t[1] + 0.8, 0.3], 'red'));
    g.add(ball([...best, 0.05], { color: C.good, r: 0.62, opacity: 0.45 }));
    g.add(ball([...x, 0.15], { color: C.babai, r: 0.42 }), label('x', [x[0] - 0.9, x[1] - 0.9, 0.3], 'yellow'));
    g.add(line([[...t, 0.1], [...x, 0.1]], { color: C.babai, dashed: true }));
    if (v2.len(v2.sub(best, x)) > 1e-9) g.add(line([[...t, 0.1], [...best, 0.1]], { color: C.good, dashed: true }));
    const dx = v2.len(v2.sub(t, x)), db = v2.len(v2.sub(t, best));
    $(text, '[data-id=info]').innerHTML =
      `<span class="cr">t = ${vec(t)}</span>\n` +
      (plane ? `nearest plane coefficients = ${vec(res.coeffs)}\n`
        : `t in basis: a = ${vec(res.real, 3)}\nrounded:    ⌊a⌉ = ${vec(res.coeffs)}\n`) +
      `<span class="cy">Babai x = ${vec(x)}   ‖t − x‖ = ${dx.toFixed(3)}</span>\n` +
      `<span class="c1">closest  = ${vec(best)}   ‖t − v‖ = ${db.toFixed(3)}</span>\n` +
      (dx - db < 1e-9 ? '<span class="ok">Babai found the closest point.</span>' : `<span class="bad">Babai missed by a factor of ${(dx / db).toFixed(2)}.</span>`);
  }
  st.onPlaneClick(([px, py]) => { t = [Math.round(px * 10) / 10, Math.round(py * 10) / 10]; draw(); });
  $(text, '[data-id=basis]').onchange = draw;
  $(text, '[data-id=method]').onchange = draw;
  $(text, '[data-id=ex]').onclick = () => { t = [5, 6]; draw(); };
  $(text, '[data-id=rand]').onclick = () => { t = [Math.round((Math.random() - .5) * 300) / 10, Math.round((Math.random() - .5) * 300) / 10]; draw(); };
  draw();
  return st;
}
