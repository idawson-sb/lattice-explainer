// Chapter 1: lattices, bases, unimodular change of basis, volume (Menezes §2.1–2.3).
import { createStage, THREE, C, points, arrow, polygon, label, clear, latticePoints, axes } from '../stage.js';
import { det2, v2 } from '../math.js';
import { $, legend, hint, vec } from '../ui.js';

export const id = 'lattice';
export const title = 'Lattices';
export const glossary = {};
export const html = `
<h2>A lattice is a grid of points</h2>
<p class="src">Menezes §2.1–2.3, Examples 2.8–2.10</p>
<h3>The idea in plain words</h3>
<ol>
  <li>Pick two arrows, b₁ and b₂. Start at 0 and take whole steps along them: forward, backward, as many as you like.</li>
  <li>All the places you can reach make a regular grid of points. That grid is a <b>lattice</b>.</li>
  <li>Many different pairs of arrows make the <b>same</b> grid. Some pairs are short and nearly square (a “good basis”). Others are long and nearly parallel (a “bad basis”).</li>
  <li>With a good basis, questions about the grid are easy. With only a bad basis, the same questions become very hard when the grid has hundreds of dimensions.</li>
  <li>Lattice cryptography gives the good basis (or a short secret) only to the key owner.</li>
</ol>
<h3>The details</h3>
<p>Take two independent vectors <b class="c1">b₁</b> and <b class="c2">b₂</b>.
The lattice <i>L</i> is the set of all <b>integer</b> combinations <code>x₁b₁ + x₂b₂</code>.
Real combinations give the whole plane. Integer combinations give only the grid points.</p>
<p>The pair (b₁, b₂) is a <b>basis</b>. One lattice has many bases.
Two bases give the same lattice if and only if <code>B′ = U·B</code>, where U is an integer matrix with <code>det U = ±1</code> (a <i>unimodular</i> matrix).</p>
<div class="ctl">
  <div class="row"><label>Basis</label>
    <select data-id="preset">
      <option value="good">good: b₁=(5,3), b₂=(2,7)</option>
      <option value="bad">bad: b₁=(12,13), b₂=(7,10)</option>
      <option value="sq">Z²: (1,0), (0,1)</option>
      <option value="hex">almost hexagonal: (4,0), (2,4)</option>
    </select></div>
  <div class="row"><button class="act primary" data-id="uni">Apply a random unimodular U</button>
    <button class="act" data-id="reset">Reset</button></div>
  <div class="row"><label><input type="checkbox" data-id="tile" checked> tile the plane with P(B)</label></div>
  <div class="out" data-id="info"></div>
</div>
<h3>What stays the same</h3>
<p>The <b>fundamental parallelepiped</b> <code>P(B) = { a₁b₁ + a₂b₂ : 0 ≤ aᵢ &lt; 1 }</code> changes shape with the basis.
Copies of P(B) at each lattice point tile the plane with no gaps.
So the area of P(B) is a property of the lattice. It is the <b>volume</b> <code>vol(L) = |det B|</code>.</p>
<p>Press the button a few times. The points stay in the same place, but the basis vectors become long and almost parallel.
The volume stays at 29.</p>
<h3>Why this matters</h3>
<p>A <b>short, almost orthogonal</b> basis makes lattice problems easy. A <b>long, skewed</b> basis of the same lattice makes them hard.
Lattice cryptography gives the good basis (or a short secret) to the key owner and a bad description to all other people.</p>
<p>The shortest nonzero vector length is λ₁(L). The Minkowski bound gives <code>λ₁ ≤ √n · vol(L)^{1/n}</code>.</p>
`;

const PRESETS = { good: [[5, 3], [2, 7]], bad: [[12, 13], [7, 10]], sq: [[1, 0], [0, 1]], hex: [[4, 0], [2, 4]] };
const R = 26;

export function init(text, el) {
  const st = createStage(el, { camPos: [0, -8, 58] });
  legend(el, [['#4ade80', 'b₁'], ['#60a5fa', 'b₂'], ['#facc15', 'shortest vector']]);
  hint(el, 'Drag to rotate · scroll to zoom · right-drag to pan');
  st.scene.add(axes(R));
  const g = new THREE.Group(); st.scene.add(g);
  let B = PRESETS.good, U = [[1, 0], [0, 1]];

  function draw() {
    clear(g);
    g.add(points(latticePoints(B, R, 60), { r: 0.28 }));
    const P = [[0, 0], B[0], v2.add(B[0], B[1]), B[1]];
    if ($(text, '[data-id=tile]').checked) {
      // A few copies of P(B) around the origin show the tiling.
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
        const o = v2.add(v2.scale(B[0], a), v2.scale(B[1], b));
        if (Math.abs(o[0]) > R || Math.abs(o[1]) > R) continue;
        const odd = (a + b) & 1;
        g.add(polygon(P.map((p) => v2.add(p, o)), { color: odd ? C.purple : C.teal, opacity: a === 0 && b === 0 ? 0.4 : 0.06 }));
      }
    } else g.add(polygon(P, { color: C.purple, opacity: 0.3 }));
    g.add(arrow([0, 0, 0.05], [...B[0], 0.05], C.b1), arrow([0, 0, 0.05], [...B[1], 0.05], C.b2));
    g.add(label('b₁', [...v2.scale(B[0], 1.08), 0.5], 'b1'), label('b₂', [...v2.scale(B[1], 1.08), 0.5], 'b2'));
    // Shortest nonzero vector by search: the point nearest to a tiny offset that is not 0.
    let sv = null, best = Infinity;
    for (let a = -12; a <= 12; a++) for (let b = -12; b <= 12; b++) {
      if (!a && !b) continue;
      const p = v2.add(v2.scale(B[0], a), v2.scale(B[1], b)), d = v2.len(p);
      if (d < best) { best = d; sv = p; }
    }
    g.add(arrow([0, 0, 0.1], [...sv, 0.1], C.babai, 0.6));
    const d = det2(B);
    const ang = Math.acos(Math.abs(v2.dot(B[0], B[1])) / (v2.len(B[0]) * v2.len(B[1]))) * 180 / Math.PI;
    $(text, '[data-id=info]').innerHTML =
      `<span class="c1">b₁ = ${vec(B[0])}</span>  ‖b₁‖ = ${v2.len(B[0]).toFixed(2)}\n` +
      `<span class="c2">b₂ = ${vec(B[1])}</span>  ‖b₂‖ = ${v2.len(B[1]).toFixed(2)}\n` +
      `angle(b₁,b₂) = ${ang.toFixed(1)}°\n` +
      `U = [${U[0].join(', ')}; ${U[1].join(', ')}]   det U = ${det2(U)}\n` +
      `<b>vol(L) = |det B| = ${Math.abs(d)}</b>\n` +
      `<span class="cy">λ₁(L) = ${best.toFixed(3)}</span>  (Minkowski bound √2·√vol = ${(Math.SQRT2 * Math.sqrt(Math.abs(d))).toFixed(2)})`;
  }
  const mul = (A, M) => [[A[0][0] * M[0][0] + A[0][1] * M[1][0], A[0][0] * M[0][1] + A[0][1] * M[1][1]],
    [A[1][0] * M[0][0] + A[1][1] * M[1][0], A[1][0] * M[0][1] + A[1][1] * M[1][1]]];
  $(text, '[data-id=preset]').onchange = (e) => { B = PRESETS[e.target.value]; U = [[1, 0], [0, 1]]; draw(); };
  $(text, '[data-id=reset]').onclick = () => { B = PRESETS[$(text, '[data-id=preset]').value]; U = [[1, 0], [0, 1]]; draw(); };
  $(text, '[data-id=tile]').onchange = draw;
  $(text, '[data-id=uni]').onclick = () => {
    // Elementary integer row moves: b_i += k·b_j, or a swap. Each has det ±1.
    const k = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2));
    const E = Math.random() < 0.5 ? [[1, k], [0, 1]] : [[1, 0], [k, 1]];
    const nb = mul(E, B);
    if (Math.max(...nb.flat().map(Math.abs)) > 60) return; // keep it on screen
    B = nb; U = mul(E, U); draw();
  };
  draw();
  return st;
}
