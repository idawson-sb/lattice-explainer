// Chapter 3: lattice reduction. Gauss / LLL step by step (Menezes §10).
import { createStage, THREE, C, points, arrow, polygon, label, clear, latticePoints, axes, line } from '../stage.js';
import { v2, lllTrace, det2 } from '../math.js';
import { $, bindSliders, legend, hint, vec, fmt } from '../ui.js';

export const id = 'lll';
export const title = 'LLL';
export const glossary = {"β": "The BKZ block size: BKZ solves exact SVP in blocks of β vectors. A larger β finds shorter vectors but costs much more.", "n": "The lattice dimension.", "1.02": "The root Hermite factor of LLL. Each extra dimension multiplies the found length by about 1.02."};
export const html = `
<h2>Make a bad basis good: LLL</h2>
<p class="src">Menezes §10.1–10.3, Example 10.12</p>
<h3>The idea in plain words</h3>
<ol>
  <li>An attacker has only bad arrows. Can they make good arrows from them?</li>
  <li>Yes, a little: subtract one arrow from the other to make it shorter, and swap them when the second is much shorter. Repeat until nothing improves. This is the <b>LLL</b> algorithm.</li>
  <li>In 2 dimensions this finds very short arrows. With δ = 1 (Gauss's algorithm) it always finds the shortest pair. Press Step to watch it.</li>
  <li>In hundreds of dimensions, LLL and its stronger version BKZ improve the arrows only part of the way. To get arrows good enough to break ML-KEM, they would need more time than the age of the universe.</li>
</ol>
<h3>The details</h3>
<p>An attacker who gets a bad basis tries to <b>reduce</b> it: find a short, almost orthogonal basis of the same lattice.
In dimension 2, Gauss's algorithm does this exactly. LLL extends it to any dimension in polynomial time.</p>
<p>LLL uses the <b>Gram–Schmidt</b> vectors <code>b₁* = b₁</code>, <code>b₂* = b₂ − μ₂₁b₁</code>, with <code>μ₂₁ = ⟨b₂,b₁⟩/⟨b₁,b₁⟩</code>.
These are dashed in the picture. LLL repeats two moves:</p>
<ol>
  <li><b>Size reduction.</b> Replace b₂ with <code>b₂ − ⌊μ₂₁⌉·b₁</code>. Then |μ₂₁| ≤ ½. The lattice does not change.</li>
  <li><b>Lovász check.</b> If <code>(δ − μ₂₁²)·‖b₁*‖² &gt; ‖b₂*‖²</code>, swap b₁ and b₂. Then start again.</li>
</ol>
<div class="ctl">
  <div class="row"><label>Start</label>
    <select data-id="preset">
      <option value="ex">Example 10.12: (3,5), (4,7)</option>
      <option value="bad">(12,13), (7,10)</option>
      <option value="ugly">(201,37), (1648,297)</option>
      <option value="rand">random bad basis</option>
    </select></div>
  <div class="row"><label>δ</label><input type="range" data-k="delta" min="0.3" max="0.99" step="0.01" value="0.75"><output></output></div>
  <div class="row"><button class="act" data-id="prev">◀ Back</button><button class="act primary" data-id="next">Step ▶</button>
    <button class="act" data-id="play">Play</button><span class="mut" data-id="pos"></span></div>
  <div class="out" data-id="info"></div>
</div>
<p>Look at the purple parallelepiped. Its shape changes at each step, but its area (= vol L) does not change.</p>
<h3>From LLL to real attacks</h3>
<p>In high dimension, LLL finds a vector of length about <code>1.02ⁿ · vol(L)^{1/n}</code>. That is good enough to break small instances but not ML-KEM.
<b>BKZ</b> uses an exact SVP solver on blocks of size β. A stronger β gives a shorter vector, but the cost grows as about <code>2^{0.292·β}</code> classically.
Security estimates for ML-KEM and ML-DSA find the β that an attack needs and report this cost (the “core-SVP” hardness).</p>
`;

function randomBad() {
  let B = [[1 + Math.floor(Math.random() * 4), Math.floor(Math.random() * 3)], [Math.floor(Math.random() * 3) - 1, 2 + Math.floor(Math.random() * 3)]];
  if (det2(B) === 0) B = [[3, 1], [1, 3]];
  for (let i = 0; i < 6; i++) {
    const k = 1 + Math.floor(Math.random() * 2) * (Math.random() < .5 ? -1 : 1);
    const [a, b] = Math.random() < .5 ? [0, 1] : [1, 0];
    const nb = B.map((r) => [...r]); nb[a] = v2.add(nb[a], v2.scale(nb[b], k));
    if (Math.max(...nb.flat().map(Math.abs)) < 40) B = nb;
  }
  return B;
}
const PRE = { ex: [[3, 5], [4, 7]], bad: [[12, 13], [7, 10]], ugly: [[201, 37], [1648, 297]] };

export function init(text, el) {
  const st = createStage(el, { camPos: [0, 0, 60] });
  legend(el, [['#4ade80', 'b₁'], ['#60a5fa', 'b₂'], ['#2dd4bf', 'Gram–Schmidt b₂*'], ['#a78bfa', 'parallelepiped P(B)']]);
  hint(el, 'Drag to rotate · scroll to zoom');
  const bg = new THREE.Group(), g = new THREE.Group();
  st.scene.add(bg, g);
  const P = bindSliders(text, () => restart());
  let steps = [], k = 0, timer = null, start = PRE.ex;

  function restart() {
    steps = lllTrace(start, P.delta); k = 0;
    // Scale the view to the size of the start basis.
    const R = Math.max(8, ...start.flat().map(Math.abs), ...v2.add(start[0], start[1]).map(Math.abs)) * 1.1;
    const sc = 22 / R;
    g.scale.setScalar(sc); bg.scale.setScalar(sc);
    clear(bg); bg.add(axes(R));
    const lp = latticePoints(start, R, 400);
    if (lp.length < 15000) bg.add(points(lp, { r: 0.26 / sc }));
    draw();
  }
  function draw() {
    clear(g);
    const s = steps[k], B = s.B, sc = g.scale.x;
    const box = [[0, 0], B[0], v2.add(B[0], B[1]), B[1]];
    g.add(polygon(box, { color: C.purple, opacity: 0.2 }));
    g.add(arrow([0, 0, .05], [...B[0], .05], C.b1, 1.2 / sc), arrow([0, 0, .05], [...B[1], .05], C.b2, 1.2 / sc));
    g.add(line([[0, 0, .08], [...s.Bs[1], .08]], { color: C.teal, dashed: true }));
    g.add(line([[...s.Bs[1], .08], [...B[1], .08]], { color: C.dim, dashed: true }));
    g.add(label('b₁', [...v2.scale(B[0], 1.06), .3], 'b1'), label('b₂', [...v2.scale(B[1], 1.06), .3], 'b2'));
    g.add(label('b₂*', [...v2.scale(s.Bs[1], 1.1), .3], 'teal'));
    const mu = s.mu[1][0], n1 = v2.dot(s.Bs[0], s.Bs[0]), n2 = v2.dot(s.Bs[1], s.Bs[1]);
    const lhs = (P.delta - mu * mu) * n1;
    const what = {
      start: () => 'Start basis.',
      reduce: () => `<b>Size reduction:</b> μ₂₁ was ${fmt(s.muBefore, 3)}, so b₂ ← b₂ − ${s.r}·b₁.`,
      swap: () => `<b>Lovász check failed</b> (${fmt(s.lhs, 2)} > ${fmt(s.rhs, 2)}): swap b₁ and b₂.`,
      done: () => `<span class="ok"><b>Done.</b> The Lovász check holds and |μ₂₁| ≤ ½. The basis is LLL-reduced.</span>`,
    }[s.kind]();
    $(text, '[data-id=pos]').textContent = `step ${k + 1} / ${steps.length}`;
    $(text, '[data-id=info]').innerHTML = `${what}\n\n` +
      `<span class="c1">b₁ = ${vec(B[0])}  ‖b₁‖ = ${v2.len(B[0]).toFixed(3)}</span>\n` +
      `<span class="c2">b₂ = ${vec(B[1])}  ‖b₂‖ = ${v2.len(B[1]).toFixed(3)}</span>\n` +
      `<span class="ct">b₂* = ${vec(s.Bs[1], 3)}</span>\n` +
      `μ₂₁ = ${fmt(mu, 4)}  ${Math.abs(mu) <= 0.5 + 1e-9 ? '<span class="ok">|μ| ≤ ½</span>' : '<span class="warn">|μ| > ½</span>'}\n` +
      `Lovász: (δ − μ²)‖b₁*‖² = ${fmt(lhs, 3)}  vs  ‖b₂*‖² = ${fmt(n2, 3)}  ${lhs <= n2 + 1e-9 ? '<span class="ok">holds</span>' : '<span class="bad">fails</span>'}\n` +
      `|det B| = ${Math.abs(det2(B))}  (does not change)`;
    $(text, '[data-id=prev]').disabled = k === 0;
    $(text, '[data-id=next]').disabled = k === steps.length - 1;
  }
  const stopPlay = () => { clearInterval(timer); timer = null; $(text, '[data-id=play]').textContent = 'Play'; };
  $(text, '[data-id=next]').onclick = () => { if (k < steps.length - 1) { k++; draw(); } };
  $(text, '[data-id=prev]').onclick = () => { if (k > 0) { k--; draw(); } };
  $(text, '[data-id=play]').onclick = () => {
    if (timer) return stopPlay();
    if (k === steps.length - 1) { k = 0; draw(); }
    $(text, '[data-id=play]').textContent = 'Pause';
    timer = setInterval(() => { if (k >= steps.length - 1) return stopPlay(); k++; draw(); }, 900);
  };
  $(text, '[data-id=preset]').onchange = (e) => { stopPlay(); start = e.target.value === 'rand' ? randomBad() : PRE[e.target.value]; restart(); };
  restart();
  return st;
}
