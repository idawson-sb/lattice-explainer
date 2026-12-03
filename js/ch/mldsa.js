// Chapter 7: ML-DSA (Dilithium). Fiat–Shamir with aborts (Menezes §7, FIPS 204).
import { createStage, THREE, C, points, ball, box, label, clear, arrow, line } from '../stage.js';
import { mldsaKeyGen, mldsaSign, mldsaVerify, hex, DSA, decomposeQ, randRange } from '../math.js';
import { $, bindSliders, legend, hint } from '../ui.js';
import { createPipeline, withModes } from '../pipeline.js';
import { dsaSteps } from './dsasteps.js';

export const id = 'mldsa';
export const title = 'ML-DSA';
export const glossary = {"t": "The public key vector t = A·s₁ + s₂.", "β": "The largest possible coefficient of c·s₁ (β = τ·η = 78 in ML-DSA-44). Rejection keeps z at least β away from the edge.", "r": "A number mod q that Decompose splits into high and low parts.", "q": "The modulus. ML-DSA uses q = 8380417. The small example uses q = 41."};
export const html = `
<h2>ML-DSA (Dilithium) signatures</h2>
<p class="src">Menezes §7 (Fiat–Shamir with aborts, Fig 7.2–7.4, 7.6); NIST FIPS 204</p>
<h3>The idea in plain words</h3>
<p>A signature proves that a message comes from the owner of a private key, and that nobody changed it. ML-DSA does it like this:</p>
<ol>
  <li>Alice's public key is a random-looking table with her short secret hidden inside (the same trick as ML-KEM).</li>
  <li>To sign, Alice picks a fresh random <b>mask</b>, and commits to a rough version of it.</li>
  <li>She hashes the message and the commitment. The hash gives her a random <b>challenge</b>. She cannot choose it.</li>
  <li>She answers: <b>mask + challenge × secret</b>. The large mask hides the small secret part.</li>
  <li>If the answer is near the edge (where it could show the secret), she throws it away and starts again.</li>
  <li>Bob uses only the public key to check that the answer fits the commitment and the challenge. Only someone who knows the short secret can make an answer that is short enough.</li>
</ol>
<div class="note">Press <b>Step by step</b> at the top-left of the picture to see all 11 steps of KeyGen, Sign and Verify, with the real numbers.</div>
<h3>The details</h3>
<p><b>Keys.</b> The public key is <code>(A, t = A·s₁ + s₂)</code> with short s₁, s₂. This is an MLWE instance, so t hides s₁.</p>
<p><b>Sign.</b></p>
<ol>
  <li>Choose a random mask y with coefficients in (−γ₁, γ₁]. Compute <code>w = A·y</code>, and keep its high bits <code>w₁</code>.</li>
  <li>Hash the message with w₁ to get a challenge c: a polynomial with τ = 39 coefficients equal to ±1.</li>
  <li>Compute <code>z = y + c·s₁</code>. The signature is (c, z).</li>
  <li><b>Abort</b> and start again if z or the low bits of <code>w − c·s₂</code> are too large.</li>
</ol>
<p><b>Verify.</b> Check that z is short, and that <code>HighBits(A·z − c·t)</code> gives the same c.
This works because <code>A·z − c·t = A·y − c·s₂</code>, and c·s₂ is too small to change the high bits.</p>

<h3>Why abort? (3D picture)</h3>
<p>Here z = y + c·s₁ is shown in 3 coordinates. Each dot is one signature. y is uniform in a cube of half-width γ, and c·s₁ moves the cube.</p>
<div class="ctl">
  <div class="row"><label><input type="checkbox" data-id="rej" checked> rejection sampling</label></div>
  <div class="row"><label>‖c·s₁‖∞ ≤ β</label><input type="range" data-k="beta" min="1" max="8" step="1" value="5"><output></output></div>
  <div class="row"><button class="act" data-id="newsec">New secret</button><button class="act" data-id="more">+2000 signatures</button></div>
  <div class="out" data-id="cloud"></div>
</div>
<p>Without rejection, the cloud is a shifted cube. The average of the z values is c·s₁, so many signatures leak the secret.
With rejection, only z inside the inner box <code>‖z‖∞ &lt; γ − β</code> is published. That box does not depend on s₁, so z leaks nothing.</p>

<h3>Real ML-DSA-44</h3>
<div class="ctl">
  <div class="row"><label>message</label><input data-id="msg" value="hello, lattices" style="flex:1;background:#0b0f17;color:#e2e8f0;border:1px solid #334155;border-radius:6px;padding:4px 6px"></div>
  <div class="row"><button class="act primary" data-id="kg">KeyGen</button><button class="act" data-id="sign" disabled>Sign</button>
    <button class="act" data-id="ver" disabled>Verify</button><button class="act" data-id="bad" disabled>Verify other message</button></div>
  <div class="out" data-id="log">Press KeyGen.</div>
</div>
<p>Each signature takes about 4 attempts on average for ML-DSA-44. The log shows why each attempt was rejected.</p>

<h3>HighBits on a small clock</h3>
<p>Decompose writes <code>r = r₁·α + r₀</code> with |r₀| ≤ α/2. Here q = 41, α = 8 (Fig 7.6). The colors show r₁.
A small change to r keeps r₁ the same, unless r is near a boundary. That is why the signer checks the low bits.</p>
<div data-id="hb"></div>
<div class="warnbox">This is a teaching copy. It uses SHA-2 in place of SHAKE, does not compress t (no t₁/t₀) and has no hint vector. It is not constant-time.</div>
`;

export function init(text, el) {
  const st = createStage(el, { camPos: [30, -28, 22], up: [0, 0, 1] });
  legend(el, [['#a78bfa', 'published z'], ['#475569', 'rejected z'], ['#f87171', 'c·s₁ (secret shift)'], ['#facc15', 'average of published z']]);
  hint(el, 'Drag to rotate · scroll to zoom');
  const g = new THREE.Group(); st.scene.add(g);
  const P = bindSliders(text, () => { newSecret(); });
  const GAM = 10;
  let shift = [0, 0, 0], zs = [];
  const rej = () => $(text, '[data-id=rej]').checked;

  function newSecret() { shift = [0, 0, 0].map(() => randRange(-P.beta, P.beta)); zs = []; more(); }
  function more() {
    for (let i = 0; i < 2000; i++) {
      const y = [0, 0, 0].map(() => (Math.random() * 2 - 1) * GAM);
      zs.push(y.map((v, j) => v + shift[j]));
    }
    draw();
  }
  function draw() {
    clear(g);
    const lim = GAM - P.beta;
    const inside = (z) => z.every((v) => Math.abs(v) < lim);
    const pub = rej() ? zs.filter(inside) : zs, out = rej() ? zs.filter((z) => !inside(z)) : [];
    g.add(points(pub, { color: C.purple, r: 0.09 }));
    if (out.length) g.add(points(out, { color: C.dim, r: 0.07, opacity: 0.35 }));
    g.add(box([2 * GAM, 2 * GAM, 2 * GAM], { wire: true, color: C.dim }));
    const outer = box([2 * GAM, 2 * GAM, 2 * GAM], { wire: true, color: C.target, opacity: 0.6 }); outer.position.set(...shift); g.add(outer);
    if (rej()) g.add(box([2 * lim, 2 * lim, 2 * lim], { wire: true, color: C.good }));
    const avg = [0, 1, 2].map((j) => pub.reduce((s, z) => s + z[j], 0) / Math.max(1, pub.length));
    if (shift.some((v) => v)) g.add(arrow([0, 0, 0], shift, C.target, 0.6));
    g.add(ball(avg, { color: C.babai, r: 0.45 }));
    g.add(label('c·s₁', shift.map((v) => v * 1.15 + 0.5), 'red'));
    g.add(label(rej() ? 'accept box γ−β' : 'y-cube moved by c·s₁', [lim, -lim, lim + 1], rej() ? 'b1' : 'red'));
    $(text, '[data-id=cloud]').innerHTML =
      `secret shift c·s₁ = (${shift.join(', ')})   γ = ${GAM}, β = ${P.beta}\n` +
      `signatures: ${zs.length} tried, ${pub.length} published (${(100 * pub.length / zs.length).toFixed(0)}%)\n` +
      `<span class="cy">average of published z = (${avg.map((v) => v.toFixed(2)).join(', ')})</span>\n` +
      (rej() ? '<span class="ok">The average is near (0,0,0): no leak.</span>' : '<span class="bad">The average is near c·s₁: the secret leaks.</span>');
  }
  $(text, '[data-id=rej]').onchange = draw;
  $(text, '[data-id=newsec]').onclick = newSecret;
  $(text, '[data-id=more]').onclick = more;
  newSecret();

  // Real ML-DSA-44.
  const log = $(text, '[data-id=log]'), btn = (k) => $(text, `[data-id=${k}]`);
  let kp = null, sig = null, signedMsg = '';
  btn('kg').onclick = () => {
    kp = mldsaKeyGen(); sig = null;
    log.innerHTML = `ML-DSA-44: q = ${DSA.q}, k = l = 4, η = 2, τ = 39, γ₁ = 2¹⁷, γ₂ = (q−1)/88, β = τη = ${DSA.beta}\n` +
      `pk = (A, t): A is 4×4 polynomials, t is 4 polynomials\nsk = (s₁, s₂) with coefficients in [−2, 2]`;
    btn('sign').disabled = false; btn('ver').disabled = btn('bad').disabled = true;
  };
  btn('sign').onclick = async () => {
    signedMsg = btn('msg').value;
    const lines = [];
    const r = await mldsaSign(kp.sk, signedMsg, (a) => lines.push(a.rejected
      ? `attempt ${a.attempt}: <span class="bad">reject</span>: ${a.rejected}\n   ‖z‖∞ = ${a.zNorm} (limit ${a.zBound}), ‖r₀‖∞ = ${a.r0Norm} (limit ${a.r0Bound})`
      : `attempt ${a.attempt}: <span class="ok">accept</span>  ‖z‖∞ = ${a.zNorm} &lt; ${a.zBound}, ‖r₀‖∞ = ${a.r0Norm} &lt; ${a.r0Bound}`));
    sig = r.sig;
    log.innerHTML = `Sign "${signedMsg}"\n${lines.join('\n')}\n\nc̃ = ${hex(sig.ctilde)}\nz[0] starts ${Array.from(sig.z[0].slice(0, 8), (x) => (x > DSA.q / 2 ? x - DSA.q : x)).join(' ')} …`;
    btn('ver').disabled = btn('bad').disabled = false;
  };
  btn('ver').onclick = async () => { const v = await mldsaVerify(kp.pk, signedMsg, sig); log.innerHTML += `\n\nVerify "${signedMsg}": <span class="${v.ok ? 'ok' : 'bad'}">${v.ok ? 'valid' : 'invalid'}</span> (${v.reason})`; };
  btn('bad').onclick = async () => { const m = signedMsg + '!'; const v = await mldsaVerify(kp.pk, m, sig); log.innerHTML += `\n\nVerify "${m}": <span class="${v.ok ? 'ok' : 'bad'}">${v.ok ? 'valid' : 'invalid'}</span> (${v.reason})`; };

  // HighBits clock (SVG) for q = 41, α = 8.
  const q = 41, al = 8, cx = 130, cy = 130, R = 100, cols = ['#4ade80', '#60a5fa', '#facc15', '#f472b6', '#fb923c', '#a78bfa'];
  let svg = `<svg viewBox="0 0 260 260" width="100%" style="max-width:300px">`;
  for (let r = 0; r < q; r++) {
    const [r1, r0] = decomposeQ(r, q, al), a = Math.PI / 2 - (2 * Math.PI * r) / q;
    const x = cx + R * Math.cos(a), y = cy - R * Math.sin(a), lx = cx + (R + 16) * Math.cos(a), ly = cy - (R + 16) * Math.sin(a);
    svg += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="${cols[r1 % cols.length]}"><title>r = ${r}: r₁ = ${r1}, r₀ = ${r0}</title></circle>`;
    svg += `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle">${r}</text>`;
  }
  svg += `<text x="${cx}" y="${cy - 4}" text-anchor="middle" style="font-size:12px;fill:#e2e8f0">q = 41, α = 8</text>`;
  svg += `<text x="${cx}" y="${cy + 12}" text-anchor="middle">color = r₁ = HighBits(r)</text></svg>`;
  $(text, '[data-id=hb]').innerHTML = svg + `<p class="mut">Note: r = 37…40 give r₁ = 0 and r₀ one less than normal. This is the special case <code>r − r₀ = q − 1</code> in Decompose.</p>`;
  // Step-by-step view.
  const pipe = createPipeline(el, { onNew: () => runSteps(), newLabel: 'New keys' });
  async function runSteps() {
    const kp2 = mldsaKeyGen(), msg = btn('msg').value || 'hello, lattices', alog = [];
    const sign = await mldsaSign(kp2.sk, msg, (a) => alog.push(a));
    const verify = await mldsaVerify(kp2.pk, msg, sign.sig);
    pipe.setSteps(dsaSteps({ kp: kp2, msg, sign, verify, log: alog }));
  }
  return withModes(el, st, pipe, ['Rejection cloud', 'Step by step'], runSteps);
}
