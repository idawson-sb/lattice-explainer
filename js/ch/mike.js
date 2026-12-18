// Chapter: MIKE (Module Isogeny Key-Exchange), an isogeny-based post-quantum NIKE.
// Source: "MIKE for Beginners" (Meyer & Reijnders, 2026, CC BY 4.0) and the MIKE site.
// Picture 1: the change from Diffie–Hellman to MIKE, as four commutative squares.
// Picture 2: the real supersingular 2-isogeny graph for p = 127, with key-generation walks.
// Picture 3: the toy key exchange of §3.5 of the paper, step by step.
import { createStage, THREE, C, label, line, ball, arrow, clear, REDUCED_MOTION } from '../stage.js';
import { $, legend, hint } from '../ui.js';
import { addTips } from '../tips.js';
import * as M from '../mikemath.js';

const { F, fs, pstr, PAPER } = M;

export const id = 'mike';
export const title = 'MIKE';

const SITE = 'https://mike.isogeni.es/';
const BEGIN = 'https://eprint.iacr.org/2026/2967';
const PAPER_URL = 'https://eprint.iacr.org/2026/2377';
const BLOG = 'https://giacomopope.com/mike/';
const PY = 'https://github.com/tensor-mike/mike_py';
const a = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;

// This chapter has its own sources, so it replaces the default (Menezes) credit.
export const credit = `<div class="credit">This chapter is based on
  ${a(BEGIN, '<b>“MIKE for Beginners”</b>')} by <b>Michael Meyer</b> (University of Regensburg) and <b>Krijn Reijnders</b>
  (COSIC, KU Leuven, and Radboud University Nijmegen), licensed under CC BY 4.0. The toy numbers for p = 127 come from its §3.5.
  MIKE itself is by Andrea Basso, Pierrick Dartois, Max Duparc, Jonathan Komada Eriksen, Sabrina Kunzweiler, Michael Meyer,
  Giacomo Pope, Krijn Reijnders, Damien Robert, Ryan Rueger and Sina Schaeffler:
  ${a(PAPER_URL, '“MIKE: a fast and compact post-quantum NIKE”')} (${a(SITE, 'mike.isogeni.es')}).
  The module action is from Damien Robert, ${a('https://eprint.iacr.org/2024/1556', '“The module action for isogeny based cryptography”')}.
  Also see the implementer's guide by Giacomo Pope, ${a(BLOG, '“A String Theorist’s Guide to Implementing MIKE”')}.
  Please read the originals. The authors did not make or review this site; any errors are ours.</div>`;

export const glossary = {
  p: 'The prime. The toy uses p = 127 = 2⁷ − 1. MIKE (fast, level I) uses p = 633·2³⁰⁸ − 1.',
  e: 'The number of 2-isogeny steps in key generation. The toy uses e = 5. MIKE (fast, level I) uses e = 228.',
  'F_p²': 'The numbers a + b·i with a, b mod p and i² = −1. Like complex numbers, but mod p.',
  'E′₀': 'The public starting curve y² = x³ − x. Everybody starts here.',
  'E_A': 'Alice’s public curve, given by one number A in F_p² (its Montgomery coefficient).',
  'E_B': 'Bob’s public curve, given by one number B in F_p².',
  'P₀': 'A fixed public point on E′₀ of order 2ᵉ. With Q₀ it makes every point of order 2ᵉ.',
  'Q₀': 'A second fixed public point on E′₀ of order 2ᵉ.',
  x_A: 'Alice’s secret number. MIKE requires x_A ≡ 3 (mod 8).',
  x_B: 'Bob’s secret number. MIKE requires x_B ≡ 3 (mod 8).',
  K_A: 'Alice’s secret kernel point. It sets which isogeny (which walk) she takes.',
  'φ_A': 'Alice’s secret isogeny: a chain of e steps of degree 2, from E′₀ to E_A.',
  'Φ_A': 'Alice’s 4-dimensional isogeny in the shared-secret step. Its kernel comes from x_A and E_B.',
  'W(E_B)': 'The Weil restriction of E_B: write x = x₀ + i·x₁ and keep only F_p numbers. It is a surface (dimension 2) over F_p.',
  'Y_B': 'W(E_B) × W(E_B): an abelian variety of dimension 4 over F_p.',
  'X_AB': 'The shared abelian variety of dimension 4. Alice and Bob reach it from different sides.',
  j: 'The j-invariant: one number that is equal for curves that are the same up to a change of coordinates.',
  J: 'The MIKE invariants (J₂, J₃, J₄, J₅): four numbers that are equal for the same X_AB. They are the shared secret.',
  'T₃': 'A kernel point on E_B × E_B, made from Bob’s public basis and Alice’s secret.',
  'T₄': 'A second kernel point on E_B × E_B.',
  M_A: 'Alice’s secret module: a lattice of rank 2 over Z[(1+√−p)/2]. In practice she uses only x_A.',
};

export const html = `
<h2>MIKE: a key exchange from isogenies</h2>
<p class="src">Meyer &amp; Reijnders, “MIKE for Beginners” (2026), Levels 1–3 · ${a(SITE, 'mike.isogeni.es')}</p>

<h3>The idea in plain words</h3>
<p>MIKE does the same job as X25519 (chapter 8): two people publish one public key each, and then each computes the same shared secret.
No message is sent after the public keys. This is a <b>non-interactive key exchange</b> (NIKE).
ML-KEM cannot do this: Bob must send a ciphertext that he made for Alice’s key.</p>
<ol>
  <li>There is a large, public map of elliptic curves. A line joins two curves when a simple map (an <b>isogeny</b>) goes from one to the other.</li>
  <li>Everybody starts at the same curve, <b>E′₀</b>.</li>
  <li>Alice’s secret number tells her which roads to take. She walks along the map and publishes only the curve where she stops.</li>
  <li>Bob does the same with his secret.</li>
  <li>Then each person does a second walk that starts from the curve of the other person. These walks happen in <b>4 dimensions</b>.</li>
  <li>Both walks end at the same place. A short fingerprint of that place is the shared secret.</li>
</ol>
<p>If you see only the end curve, it is very hard to find the walk. That is the hard problem.
A MIKE public key is only <b>80 bytes</b>, which is much smaller than the public key of any lattice scheme.</p>

<h3>Picture 1: from Diffie–Hellman to MIKE</h3>
<p>Each step below keeps the same square: Alice’s secret goes across, Bob’s secret goes down, and both paths meet in the corner at the bottom right.
Each step removes structure that the key exchange does not need. Less structure gives attackers fewer tools.</p>
<table class="t">
  <tr><th>Scheme</th><th>Secrets act on</th><th>Best attack</th></tr>
  <tr><td>Diffie–Hellman</td><td>numbers mod p</td><td>index calculus; Shor</td></tr>
  <tr><td>ECDH, X25519</td><td>points on a curve</td><td>Shor (quantum)</td></tr>
  <tr><td>CSIDH</td><td>curves (a group acts)</td><td>Kuperberg (quantum, subexponential)</td></tr>
  <tr><td>MIKE</td><td>abelian varieties (modules act, no inverses)</td><td>only exponential attacks known</td></tr>
</table>
<div class="ctl"><div class="row">
  <button class="act" data-sq="0">Diffie–Hellman</button><button class="act" data-sq="1">ECDH</button>
  <button class="act" data-sq="2">CSIDH</button><button class="act primary" data-sq="3">MIKE</button></div>
  <div class="out" data-id="sqout"></div></div>
<p>In MIKE, a secret is a <b>module</b> of rank 2. When a module of rank 2 acts on an object of dimension g, the result has dimension 2g.
So Alice’s public object has dimension 2 and the shared object has dimension 4. The rings in the picture count the dimension:
one ring for a curve, two for a surface, four for a fourfold. The rings are a symbol, not the real shape.</p>
<p>Modules multiply, but the product of two modules of rank 2 has rank 4. So there is no module that “undoes” another one: no inverses.
That is why MIKE has a <b>monoid action</b>, not a group action, and Kuperberg’s algorithm does not apply.</p>

<h3>Picture 2: the walk in key generation</h3>
<p>An <b>isogeny</b> is a map from one elliptic curve to another that keeps addition: <code>φ(P + Q) = φ(P) + φ(Q)</code>.
Each isogeny has a <b>kernel</b>: the points that it sends to zero. The kernel fixes the isogeny (paper, Theorem 1).
An isogeny of degree 2 has a kernel of 2 points, and each curve has exactly 3 of them. So the map is a graph where every curve has 3 roads.</p>
<p>The picture shows the complete graph for the toy prime p = 127. It has 11 curves. Each ball is one curve, with its j-invariant as the label.
The teal balls have j in F_p; the purple balls have j in F_p² only.</p>
<ol>
  <li>Alice picks a secret <code>x_A</code> with <code>x_A ≡ 3 (mod 8)</code>.</li>
  <li>She computes the point <code>K_A = P₀ + [x_A]Q₀</code> on <code>E′₀</code>. It has order 2⁵ = 32.</li>
  <li><code>K_A</code> fixes a walk of e = 5 steps. At each step, she doubles the point until it has order 2, uses that point as the kernel, and moves to the next curve.</li>
  <li>Her public key is the last curve, <code>E_A</code>: one number A in <code>F_p²</code>.</li>
</ol>
<div class="ctl">
  <div class="row"><label>x_A (Alice)</label><select data-id="xa"><option>3</option><option>11</option><option>19</option><option>27</option></select>
    <label>x_B (Bob)</label><select data-id="xb"><option>3</option><option>11</option><option selected>19</option><option>27</option></select></div>
  <div class="row"><button class="act" data-id="wa">Alice walks</button><button class="act" data-id="wb">Bob walks</button></div>
  <div class="out" data-id="walkout">Press “Alice walks”. The browser computes each step.</div>
</div>
<div class="note">With e = 5 and x ≡ 3 (mod 8), there are only 4 possible secrets, and the first 3 steps are the same for all of them.
Real MIKE (fast, level I) uses e = 228, so there are about 2²²⁵ secrets. Its prime has 318 bits, so the graph has about 2³¹⁴ curves.</div>

<h3>Picture 3: the full toy exchange, step by step</h3>
<p>These steps use the example of the paper: p = 127, e = 5, Alice’s secret is 3 and Bob’s secret is 19.
The browser computes steps 1–5 and 7. Step 6 (the 4-dimensional isogeny) is too large to write here, so its result comes from the paper,
which computed it with ${a(PY, 'mike_py')}.</p>
<div class="ctl"><div class="row"><button class="act primary" data-id="t1">1. Public setup</button></div></div>
<div class="steps">
  <section class="stepcard" data-step="1" tabindex="-1"><h4>Step 1. Public setup</h4><div class="body mut"></div></section>
  <section class="stepcard" data-step="2" tabindex="-1"><h4>Step 2. Alice makes her key</h4><div class="body mut"></div></section>
  <section class="stepcard" data-step="3" tabindex="-1"><h4>Step 3. Bob makes his key</h4><div class="body mut"></div></section>
  <section class="stepcard" data-step="4" tabindex="-1"><h4>Step 4. Go up to dimension 4</h4><div class="body mut"></div></section>
  <section class="stepcard" data-step="5" tabindex="-1"><h4>Step 5. Make the kernel from the secret</h4><div class="body mut"></div></section>
  <section class="stepcard" data-step="6" tabindex="-1"><h4>Step 6. The 4-dimensional isogeny</h4><div class="body mut"></div></section>
  <section class="stepcard" data-step="7" tabindex="-1"><h4>Step 7. The shared secret</h4><div class="body mut"></div></section>
</div>

<h3>Real MIKE</h3>
<p>The MIKE site gives two parameter sets, <b>fast</b> and <b>conservative</b>. Times are for one core of an AMD Ryzen 7 PRO 7840U, from a constant-time C implementation.</p>
<table class="t">
  <tr><th>Set</th><th>NIST level</th><th>Public key</th><th>Secret key</th><th>Key gen</th><th>Shared key</th></tr>
  <tr><td>fast</td><td>I</td><td>80 B</td><td>29 B</td><td>0.651 ms</td><td>4.86 ms</td></tr>
  <tr><td>fast</td><td>III</td><td>122 B</td><td>43 B</td><td>2.11 ms</td><td>15.0 ms</td></tr>
  <tr><td>fast</td><td>V</td><td>160 B</td><td>57 B</td><td>4.16 ms</td><td>28.6 ms</td></tr>
  <tr><td>conservative</td><td>I</td><td>96 B</td><td>47 B</td><td>1.49 ms</td><td>10.5 ms</td></tr>
  <tr><td>conservative</td><td>III</td><td>144 B</td><td>71 B</td><td>4.55 ms</td><td>31.3 ms</td></tr>
  <tr><td>conservative</td><td>V</td><td>192 B</td><td>95 B</td><td>11.2 ms</td><td>69.9 ms</td></tr>
</table>
<p>The public key is the number A of the end curve: two numbers mod p of 40 bytes each, so 80 bytes.
For comparison, an X25519 public key is 32 bytes (not quantum-safe), and an ML-KEM-768 exchange sends 1184 + 1088 bytes.
MIKE is slower than ML-KEM, but it is the only one of these that is both quantum-safe and non-interactive with small keys.</p>

<h3>Why the known attacks do not work</h3>
<ul>
  <li><b>Shor’s algorithm</b> needs a group of the objects that are published (numbers or points). MIKE publishes curves, and curves do not form such a group.</li>
  <li><b>Kuperberg’s algorithm</b> needs a commutative <i>group</i> action, as in CSIDH. MIKE has a monoid action with no inverses.</li>
  <li><b>The 2022 attack on SIDH</b> used the images of extra points that SIDH published. Key generation in MIKE uses the same kind of isogeny as SIDH,
  but MIKE publishes only the end curve, not the images of points (Pope, blog).</li>
</ul>
<div class="note">MIKE is very new (2026). Its authors say that it needs much more cryptanalysis before anybody uses it in practice.
The MIKE team also says that its parameters can change because of new attacks on the isogeny problem.</div>
`;

// ---------- shapes ----------
const torusGeo = new THREE.TorusGeometry(1, 0.13, 10, 48);
// One ring per dimension: 1 ring = curve, 2 rings = surface, 4 rings = fourfold.
function glyph(dim, color, s = 1.6) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.1, transparent: true, opacity: 1 });
  const offs = dim === 1 ? [[0, 0]] : dim === 2 ? [[-0.55, 0], [0.55, 0]] : [[-0.55, 0.55], [0.55, 0.55], [-0.55, -0.55], [0.55, -0.55]];
  offs.forEach(([x, y], i) => {
    const m = new THREE.Mesh(torusGeo, mat);
    m.position.set(x * s, y * s, 0);
    m.scale.setScalar(s * (dim === 1 ? 1 : 0.62));
    if (dim === 2) m.rotation.set(i ? Math.PI / 2.4 : 0.25, i ? 0 : 0.35, 0); // two linked rings
    else m.rotation.set(i % 2 ? -0.35 : 0.35, i < 2 ? 0.4 : -0.4, 0);
    g.add(m);
  });
  g.userData.mat = mat;
  return g;
}
// A color for a value mod p, so equal values have equal colors.
// Scene labels: write X_AB as X with a subscript AB.
const lab = (t, p, cls) => label(t.replace(/_(AB|A|B|p²|p|103|0)/g, '<sub>$1</sub>'), p, cls);
const valColor = (v) => new THREE.Color().setHSL(((v * 0.61803) % 1), 0.65, 0.58);

export function init(text, el) {
  const st = createStage(el, { camPos: [0, 0, 70] }); 
  const lg = legend(el, []);
  hint(el, 'Drag to rotate · scroll to zoom');
  const root = new THREE.Group(); st.scene.add(root);
  const out = (k) => $(text, `[data-id=${k}]`);

  // ---------- mode bar ----------
  const NAMES = ['DH → MIKE', 'Isogeny graph', 'Toy exchange'];
  const bar = document.createElement('div'); bar.className = 'modes';
  bar.innerHTML = NAMES.map((n, i) => `<button data-m="${i}">${n}</button>`).join('');
  el.appendChild(bar);
  let mode = -1;
  const CAMS = [[0, -2, 62], [0, 0, 46], [-1.5, -6, 72]];
  const TGT = [[0, 0, 0], [0, 0, 0], [-1.5, -6, 0]];
  let tween = null;
  function camTo(pos, target = [0, 0, 0]) {
    const p1 = new THREE.Vector3(...pos), t1 = new THREE.Vector3(...target);
    if (REDUCED_MOTION) { st.camera.position.copy(p1); st.controls.target.copy(t1); return; }
    tween = { p0: st.camera.position.clone(), t0: st.controls.target.clone(), p1, t1, s: performance.now() };
  }
  st.onTick((t) => {
    if (!tween) return;
    const k = Math.min(1, (t - tween.s) / 700), u = k * k * (3 - 2 * k);
    st.camera.position.lerpVectors(tween.p0, tween.p1, u);
    st.controls.target.lerpVectors(tween.t0, tween.t1, u);
    if (k >= 1) tween = null;
  });
  function setMode(m, { cam = true } = {}) {
    if (m === mode) return;
    mode = m;
    bar.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === m));
    [sqG, grG, exG].forEach((g, i) => { g.visible = i === m; });
    const LEG = [
      [['#e2e8f0', 'public'], ['#4ade80', 'Alice'], ['#60a5fa', 'Bob'], ['#a78bfa', 'shared']],
      [['#2dd4bf', 'j in F_p'], ['#a78bfa', 'j in F_p² only'], ['#facc15', 'E′₀ (start)'], ['#4ade80', 'Alice'], ['#60a5fa', 'Bob']],
      [['#e2e8f0', 'public'], ['#4ade80', 'Alice'], ['#60a5fa', 'Bob'], ['#a78bfa', 'shared'], ['#475569', 'rings = dimension']],
    ];
    lg.innerHTML = LEG[m].map(([c, t]) => `<div><i style="background:${c}"></i>${t}</div>`).join('');
    if (cam) camTo(m === 0 ? sqCam(sqSel) : CAMS[m], m === 0 ? [sqPos(sqSel), 0, 0] : TGT[m]);
  }
  bar.querySelectorAll('button').forEach((b) => (b.onclick = () => setMode(+b.dataset.m)));

  // =====================================================================
  // Picture 1: four commutative squares
  // =====================================================================
  const sqG = new THREE.Group(); root.add(sqG);
  const SQ = [
    { name: 'Diffie–Hellman', dims: [0, 0, 0, 0], n: ['g', 'gᵃ', 'gᵇ', 'gᵃᵇ'], s: ['a', 'b'], on: 'numbers mod p',
      txt: 'Diffie–Hellman (1976). The secrets are exponents a and b. Alice publishes gᵃ, Bob publishes gᵇ, and both compute gᵃᵇ.\nThe numbers mod p have extra structure (you can also add them). Index calculus uses that structure, so p must be very large.' },
    { name: 'ECDH', dims: [0, 0, 0, 0], n: ['P', '[a]P', '[b]P', '[ab]P'], s: ['a', 'b'], on: 'points on a curve',
      txt: 'ECDH (1985), for example X25519. The secrets are numbers that multiply a point.\nPoints on a curve have only addition, so index calculus does not work. But the points form a group, and Shor’s quantum algorithm breaks every such group.' },
    { name: 'CSIDH', dims: [1, 1, 1, 1], n: ['E₀', 'a∗E₀', 'b∗E₀', 'ab∗E₀'], s: ['ideal a', 'ideal b'], on: 'curves',
      txt: 'CSIDH (2018). The secrets are ideals a, b of a ring. An ideal acts on a curve through an isogeny, and the result is another curve.\nCurves are not a group, so Shor does not apply. But the ideals form a group, and Kuperberg’s quantum algorithm attacks group actions in subexponential time. So the parameters must be large, and CSIDH is slow.' },
    { name: 'MIKE', dims: [1, 2, 2, 4], n: ['E′₀', 'X_A', 'X_B', 'X_AB'], s: ['module M_A', 'module M_B'], on: 'abelian varieties',
      txt: 'MIKE (2026). The secrets are modules M_A, M_B of rank 2. A module of rank 2 doubles the dimension:\n  X_A = M_A ∗ E′₀ has dimension 2,  X_AB = M_A ∗ X_B = M_B ∗ X_A has dimension 4.\nModules have no inverses, so this is a monoid action. Kuperberg needs a group, so it does not apply. The known attacks are all exponential.' },
  ];
  const SQX = 26, sqPos = (i) => (i - 1.5) * SQX;
  const sqItems = [];
  SQ.forEach((q, i) => {
    const g = new THREE.Group(); g.position.x = sqPos(i); sqG.add(g);
    const H = 7, corners = [[-H, H], [H, H], [-H, -H], [H, -H]];
    const col = [C.white, C.good, C.b2, C.purple];
    corners.forEach(([x, y], k) => {
      const d = q.dims[k];
      const o = d ? glyph(d, col[k], d === 4 ? 1.5 : 1.6) : ball([0, 0], { color: col[k], r: 0.9 });
      o.position.set(x, y, 0); g.add(o);
      g.add(lab(q.n[k], [x, y + (y > 0 ? 3.3 : -3.4), 0], `pname ${k === 1 ? 'b1' : k === 2 ? 'b2' : k === 3 ? 'purple' : ''}`));
      if (d) g.add(lab(`dim ${d}`, [x + (x > 0 ? 3.6 : -3.6), y, 0], 'small'));
    });
    const A = (f, t, c, s, off) => {
      g.add(arrow([f[0] + off[0], f[1] + off[1], 0], [t[0] - off[0], t[1] - off[1], 0], c, 1));
      g.add(lab(s, [(f[0] + t[0]) / 2 + (off[1] ? 0 : (f[0] < 0 ? -2.2 : 2.2)), (f[1] + t[1]) / 2 + (off[1] ? 0 : 0) + (off[0] ? 1.1 : 0), 0], 'arrowtxt'));
    };
    A(corners[0], corners[1], C.good, q.s[0], [2.6, 0]);
    A(corners[2], corners[3], C.good, q.s[0], [2.6, 0]);
    A(corners[0], corners[2], C.b2, q.s[1], [0, -2.6]);
    A(corners[1], corners[3], C.b2, q.s[1], [0, -2.6]);
    g.add(lab(q.name, [0, H + 6.5, 0], 'big'));
    g.add(lab(`secrets act on ${q.on}`, [0, -H - 6.2, 0], 'small'));
    sqItems.push(g);
  });
  let sqSel = 3;
  const sqCam = (i) => [sqPos(i), -1, 44];
  function pickSquare(i) {
    sqSel = i;
    setMode(0, { cam: false });
    camTo(sqCam(i), [sqPos(i), 0, 0]);
    sqItems.forEach((g, k) => g.traverse((o) => {
      if (o.material) { o.material.transparent = true; o.material.opacity = k === i ? 1 : 0.18; }
      if (o.isCSS2DObject) o.element.style.opacity = k === i ? 1 : 0.25;
    }));
    text.querySelectorAll('[data-sq]').forEach((b) => b.classList.toggle('primary', +b.dataset.sq === i));
    out('sqout').textContent = SQ[i].txt;
  }
  text.querySelectorAll('[data-sq]').forEach((b) => (b.onclick = () => pickSquare(+b.dataset.sq)));

  // =====================================================================
  // Picture 2: the supersingular 2-isogeny graph for p = 127
  // =====================================================================
  const grG = new THREE.Group(); root.add(grG);
  const graph = M.isogenyGraph();
  const keys = [...graph.nodes.keys()];
  const pos = new Map();
  {
    // A small spring layout in 3D, with a fixed seed so the picture is the same every time.
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
    keys.forEach((k) => pos.set(k, new THREE.Vector3(rnd() * 20, rnd() * 20, rnd() * 20)));
    const E = graph.edges.filter(([u, v]) => u !== v);
    for (let it = 0; it < 600; it++) {
      const f = new Map(keys.map((k) => [k, new THREE.Vector3()]));
      for (const u of keys) for (const v of keys) if (u < v) {
        const d = pos.get(u).clone().sub(pos.get(v)); const L = Math.max(0.5, d.length());
        const rep = d.multiplyScalar(140 / (L * L * L));
        f.get(u).add(rep); f.get(v).sub(rep);
      }
      for (const [u, v] of E) {
        const d = pos.get(v).clone().sub(pos.get(u)); const L = d.length();
        const att = d.multiplyScalar((L - 9) * 0.06 / Math.max(L, 1e-6));
        f.get(u).add(att); f.get(v).sub(att);
      }
      const cen = new THREE.Vector3(); keys.forEach((k) => cen.add(pos.get(k))); cen.divideScalar(keys.length);
      keys.forEach((k) => pos.get(k).add(f.get(k).clampLength(0, 2)).sub(cen.clone().multiplyScalar(0.1)));
    }
    // Flatten a little, so the labels stay readable from the front.
    keys.forEach((k) => pos.get(k).z *= 0.45);
    // Scale the layout so that it fits the view.
    const cen = new THREE.Vector3(); keys.forEach((k) => cen.add(pos.get(k))); cen.divideScalar(keys.length);
    keys.forEach((k) => pos.get(k).sub(cen));
    const R = Math.max(...keys.map((k) => pos.get(k).length()));
    keys.forEach((k) => pos.get(k).multiplyScalar(15 / R));
  }
  const START = M.jkey(F.of(1728));
  const loopPos = (k) => { const v = pos.get(k).clone(); const dir = v.clone().setZ(0).normalize(); if (!isFinite(dir.x)) dir.set(1, 0, 0); return v.add(dir.multiplyScalar(1.9)); };
  for (const [u, v] of graph.edges) {
    if (u === v) {
      const c = loopPos(u), pts = [];
      for (let t = 0; t <= 40; t++) { const w = (t / 40) * Math.PI * 2; pts.push([c.x + Math.cos(w) * 1.5, c.y + Math.sin(w) * 1.5, c.z]); }
      grG.add(line(pts, { color: C.dim }));
    } else grG.add(line([pos.get(u).toArray(), pos.get(v).toArray()], { color: C.dim }));
  }
  for (const k of keys) {
    const j = graph.nodes.get(k), isFp = j[1] === 0;
    grG.add(ball(pos.get(k).toArray(), { color: k === START ? C.babai : isFp ? C.teal : C.purple, r: k === START ? 0.95 : 0.75 }));
    grG.add(lab(`j = ${fs(j)}${k === START ? '<br>E′₀' : ''}`, pos.get(k).clone().add(new THREE.Vector3(0, -1.7, 0)).toArray(), k === START ? 'yellow' : 'small'));
  }
  const walkG = new THREE.Group(); grG.add(walkG);
  let walks = [];
  const walkText = { A: '', B: '' };
  const e = M.e;
  function walkPts(steps, off) {
    // The 3D points of a walk: along each edge, or around the loop for a step from a curve to itself.
    const pts = [];
    for (let s = 1; s < steps.length; s++) {
      const u = M.jkey(steps[s - 1].j), v = M.jkey(steps[s].j), seg = [];
      if (u === v) {
        const c = loopPos(u), p0 = pos.get(u), a0 = Math.atan2(p0.y - c.y, p0.x - c.x);
        for (let t = 0; t <= 24; t++) { const w = a0 + (t / 24) * Math.PI * 2; seg.push(new THREE.Vector3(c.x + Math.cos(w) * 1.5, c.y + Math.sin(w) * 1.5, c.z)); }
      } else for (let t = 0; t <= 24; t++) seg.push(pos.get(u).clone().lerp(pos.get(v), t / 24));
      seg.forEach((q) => q.add(off));
      pts.push(seg);
    }
    return pts;
  }
  function drawWalks(now) {
    clear(walkG);
    for (const w of walks) {
      const k = REDUCED_MOTION ? 1e9 : (now - w.t0) / 650; // steps done
      w.segs.forEach((seg, s) => {
        if (k < s) return;
        const n = Math.max(1, Math.min(seg.length, Math.floor((k - s) * seg.length)));
        walkG.add(line(seg.slice(0, n).map((q) => q.toArray()), { color: w.color }));
        if (k < s + 1) walkG.add(ball(seg[n - 1].toArray(), { color: w.color, r: 0.5 }));
      });
      if (k >= w.segs.length) {
        const endp = w.segs.at(-1).at(-1);
        walkG.add(ball(endp.toArray(), { color: w.color, r: 0.55 }));
        walkG.add(lab(`${w.who}: ${fs(w.kg.A)}`, endp.clone().add(new THREE.Vector3(0, w.who === 'A' ? 2 : 3.3, 0)).toArray(), `pname ${w.who === 'A' ? 'b1' : 'b2'}`));
      }
      w.done = k >= w.segs.length;
    }
  }
  st.onTick((t) => { if (mode === 1 && walks.some((w) => !w.done)) drawWalks(t); });
  function walk(who) {
    setMode(1);
    const xs = +out(who === 'A' ? 'xa' : 'xb').value;
    const kg = M.keygen(xs);
    walks = walks.filter((w) => w.who !== who);
    const off = who === 'A' ? new THREE.Vector3(-0.3, 0.3, 0.3) : new THREE.Vector3(0.3, -0.3, -0.3); // keep the two walks apart
    walks.push({ who, kg, segs: walkPts(kg.steps, off), color: who === 'A' ? C.good : C.b2, t0: performance.now(), done: false });
    drawWalks(performance.now());
    const name = who === 'A' ? 'Alice' : 'Bob', cls = who === 'A' ? 'c1' : 'c2', X = who === 'A' ? 'x_A' : 'x_B';
    const rows = kg.steps.map((s, i) => i === 0
      ? `  start: A = 103 (E′₀)   j = ${fs(s.j)}`
      : `  ${i}: α = ${fs(s.alpha).padEnd(8)} A = ${fs(s.A).padEnd(9)} j = ${fs(s.j)}`).join('\n');
    walkText[who] = `<span class="${cls}">${name}: ${X} = ${xs} (secret)\n  K = P₀ + [${xs}]Q₀ = ${pstr(kg.K)}  (order 32)</span>\n` +
      `<span class="mut">  step: kernel x (α), new curve A, its j</span>\n${rows}\n<span class="${cls}">  public key: ${who} = ${fs(kg.A)}</span>`;
    let msg = [walkText.A, walkText.B].filter(Boolean).join('\n\n');
    if (walkText.A && walkText.B) {
      const ka = M.keygen(+out('xa').value), kb = M.keygen(+out('xb').value);
      let n = 0; while (n < e && F.eq(ka.steps[n + 1].A, kb.steps[n + 1].A)) n++;
      msg += `\n\nThe two walks share their first ${n} step${n === 1 ? '' : 's'}.`;
    }
    out('walkout').innerHTML = msg + `\n<span class="mut">E′₀ : y² = x³ − x is first moved to y² = x³ + 103x² + x (the same curve in new coordinates). ` +
      `Step 1 is a loop, because both curves have j = 1728 = 77 (mod 127).</span>`;
    addTips(out('walkout'), glossary);
  }
  out('wa').onclick = () => walk('A');
  out('wb').onclick = () => walk('B');

  // =====================================================================
  // Picture 3: the toy exchange (layout of Figure 4 in the paper)
  // =====================================================================
  const exG = new THREE.Group(); root.add(exG);
  const N = {
    E0: { at: [-24, 14], dim: 1, color: C.white, name: 'E′₀', sub: 'dim 1 over F_p²' },
    EA: { at: [-9, 14], dim: 1, color: C.good, name: 'E_A', sub: 'A = 86 + 77i' },
    WA: { at: [5, 14], dim: 2, color: C.good, name: 'W(E_A)', sub: 'dim 2 over F_p' },
    YA: { at: [21, 14], dim: 4, color: C.good, name: 'Y_A = W(E_A)²', sub: 'dim 4' },
    EB: { at: [-24, 1], dim: 1, color: C.b2, name: 'E_B', sub: 'B = 115 + 34i' },
    WB: { at: [-24, -12], dim: 2, color: C.b2, name: 'W(E_B)', sub: 'dim 2 over F_p' },
    YB: { at: [-24, -26], dim: 4, color: C.b2, name: 'Y_B = W(E_B)²', sub: 'dim 4' },
    XAB: { at: [21, -26], dim: 4, color: C.purple, name: 'X_AB', sub: 'shared, dim 4' },
  };
  for (const [k, n] of Object.entries(N)) {
    const g = new THREE.Group(); g.position.set(n.at[0], n.at[1], 0);
    g.add(glyph(n.dim, n.color, n.dim === 4 ? 1.7 : 1.8));
    g.add(lab(n.name, [0, n.dim === 4 ? 4.2 : 3.4, 0], `pname ${n.color === C.good ? 'b1' : n.color === C.b2 ? 'b2' : n.color === C.purple ? 'purple' : ''}`));
    g.add(lab(n.sub, [0, n.dim === 4 ? -4.1 : -3.2, 0], 'small'));
    n.g = g; exG.add(g);
  }
  const L = {};
  const mkArrow = (id, f, t, color, txt, { dashed = false, lo = [0, 1.2] } = {}) => {
    const g = new THREE.Group();
    const A = N[f].at, B = N[t].at, d = new THREE.Vector2(B[0] - A[0], B[1] - A[1]).normalize();
    const pad = (k) => (N[k].dim === 4 ? 4.2 : 3.2);
    const p0 = [A[0] + d.x * pad(f), A[1] + d.y * pad(f), 0], p1 = [B[0] - d.x * pad(t), B[1] - d.y * pad(t), 0];
    if (dashed) g.add(line([p0, p1], { color, dashed: true }));
    else g.add(arrow(p0, p1, color, 1));
    g.add(lab(txt, [(p0[0] + p1[0]) / 2 + lo[0], (p0[1] + p1[1]) / 2 + lo[1], 0], 'arrowtxt'));
    L[id] = g; exG.add(g);
  };
  mkArrow('phiA', 'E0', 'EA', C.good, 'φ_A: 5 steps of degree 2');
  mkArrow('phiB', 'E0', 'EB', C.b2, 'φ_B', { lo: [-2.2, 0] });
  mkArrow('wA', 'EA', 'WA', C.dim, 'Weil restriction', { dashed: true });
  mkArrow('yA', 'WA', 'YA', C.dim, 'square', { dashed: true });
  mkArrow('wB', 'EB', 'WB', C.dim, 'Weil restriction', { dashed: true, lo: [-5, 0] });
  mkArrow('yB', 'WB', 'YB', C.dim, 'square', { dashed: true, lo: [-3, 0] });
  mkArrow('PhiA', 'YB', 'XAB', C.good, 'Φ_A: Alice, with x_A', { lo: [0, 1.3] });
  mkArrow('PhiB', 'YA', 'XAB', C.b2, 'Φ_B: Bob, with x_B', { lo: [4.6, 0] });

  // The middle of the square holds the numbers of each step.
  const mid = new THREE.Group(); exG.add(mid);
  const VIS = [
    ['E0'], ['E0', 'EA', 'phiA'], ['E0', 'EA', 'phiA', 'EB', 'phiB'],
    ['E0', 'EA', 'phiA', 'EB', 'phiB', 'WA', 'YA', 'wA', 'yA', 'WB', 'YB', 'wB', 'yB'],
    ['E0', 'EA', 'phiA', 'EB', 'phiB', 'WA', 'YA', 'wA', 'yA', 'WB', 'YB', 'wB', 'yB'],
    ['E0', 'EA', 'phiA', 'EB', 'phiB', 'WA', 'YA', 'wA', 'yA', 'WB', 'YB', 'wB', 'yB', 'XAB', 'PhiA', 'PhiB'],
    ['E0', 'EA', 'phiA', 'EB', 'phiB', 'WA', 'YA', 'wA', 'yA', 'WB', 'YB', 'wB', 'yB', 'XAB', 'PhiA', 'PhiB'],
  ];
  const NEW = [['E0'], ['EA', 'phiA'], ['EB', 'phiB'], ['WA', 'YA', 'wA', 'yA', 'WB', 'YB', 'wB', 'yB'], ['YA', 'YB'], ['XAB', 'PhiA', 'PhiB'], ['XAB']];
  function showStep(n) {
    const vis = new Set(VIS[n - 1]), hot = new Set(NEW[n - 1]);
    for (const [k, o] of [...Object.entries(N).map(([k, v]) => [k, v.g]), ...Object.entries(L)]) {
      o.visible = vis.has(k);
      o.traverse((c) => {
        if (c.material) { c.material.transparent = true; c.material.opacity = hot.has(k) ? 1 : 0.35; }
        if (c.isCSS2DObject) c.element.style.opacity = hot.has(k) ? 1 : 0.45;
      });
    }
    clear(mid);
  }
  // A row of value bars: height = value / p, color = value (equal values have equal colors).
  function bars(vals, x0, y0, { w = 1.1, h = 6, title, cls = '', gap = 0.25 } = {}) {
    vals.forEach((v, i) => {
      const H = Math.max(0.15, (v / M.p) * h);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, H, 0.6), new THREE.MeshStandardMaterial({ color: valColor(v), roughness: 0.4 }));
      m.position.set(x0 + i * (w + gap), y0 + H / 2, 0); mid.add(m);
      mid.add(lab(String(v), [x0 + i * (w + gap), y0 - 0.8, 0], 'small'));
    });
    if (title) mid.add(lab(title, [x0 + ((vals.length - 1) * (w + gap)) / 2, y0 + h + 1.4, 0], cls));
  }
  function grid16(t, x0, y0, title, cls) {
    // A theta null point: 16 numbers, drawn as a 4 × 4 block of colored tiles.
    const S = 2.3;
    t.forEach((v, i) => {
      const r = Math.floor(i / 4), c = i % 4;
      const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 0.3), new THREE.MeshStandardMaterial({ color: valColor(v), roughness: 0.5 }));
      m.position.set(x0 + c * S, y0 - r * S, 0); mid.add(m);
      mid.add(lab(String(v), [x0 + c * S, y0 - r * S, 0.4], ''));
    });
    mid.add(lab(title, [x0 + 1.5 * S, y0 + 2.4, 0], cls));
  }

  // ---------- step cards ----------
  const cards = [...text.querySelectorAll('.stepcard')];
  const NEXT = ['2. Alice makes her key', '3. Bob makes his key', '4. Go up to dimension 4', '5. Make the kernel', '6. The 4D isogeny', '7. The shared secret'];
  const PH = cards.map((c, i) => (i === 0 ? 'Press “1. Public setup” to start.' : `Press “Next” in step ${i} to run this step.`));
  function resetCards(from) {
    for (let i = from; i <= cards.length; i++) { const b = cards[i - 1].querySelector('.body'); b.className = 'body mut'; b.textContent = PH[i - 1]; cards[i - 1].classList.remove('on', 'done'); }
  }
  resetCards(1);
  const STEPS = [];
  function fill(n, html) {
    setMode(2);
    showStep(n);
    const card = cards[n - 1], body = card.querySelector('.body');
    body.className = 'body'; body.innerHTML = html;
    addTips(body, glossary);
    if (n < cards.length) {
      const nx = document.createElement('button');
      nx.className = 'act primary'; nx.textContent = `Next: ${NEXT[n - 1]} ▶`;
      nx.onclick = () => STEPS[n]();
      body.appendChild(nx);
    }
    resetCards(n + 1);
    cards.forEach((c, i) => { c.classList.toggle('on', c === card); if (i < n - 1) c.classList.add('done'); });
    card.scrollIntoView({ behavior: REDUCED_MOTION ? 'auto' : 'smooth', block: 'start' });
    card.focus({ preventScroll: true });
  }
  const ok = (b) => (b ? '<span class="ok">✓ same as the paper</span>' : '<span class="bad">✗ differs from the paper</span>');
  const eqPt = (P, Q) => (!P && !Q) || (P && Q && F.eq(P[0], Q[0]) && F.eq(P[1], Q[1]));
  const kA = M.keygen(PAPER.xA), kB = M.keygen(PAPER.xB);
  const tA = M.kernelT(PAPER.xA, kB.A, PAPER.PB, PAPER.QB), tB = M.kernelT(PAPER.xB, kA.A, PAPER.PA, PAPER.QA);
  const iA = M.invariants(PAPER.tA), iB = M.invariants(PAPER.tB);
  const chain = (kg) => kg.steps.map((s) => `E_${fs(s.A).replace(/ /g, '')}`).join(' → ');

  STEPS[0] = () => {
    fill(1, `<p>Everybody uses the same public values:</p>
<ul><li>The prime <code>p</code> = 127 = 2⁷ − 1, and the field <code>F_p²</code> of numbers a + b·i (a, b mod 127, i² = −1).</li>
<li>The start curve <code>E′₀</code>: y² = x³ − x. Over <code>F_p²</code> it has (p + 1)² = 16384 points.</li>
<li>Two points of order 2⁵ = 32 on it: <code>P₀</code> = ${pstr(M.P0)} and <code>Q₀</code> = ${pstr(M.Q0)}.</li></ul>
<div class="out">order of P₀ = ${M.E0p.order(M.P0)}   (computed: add P₀ to itself until ∞)
order of Q₀ = ${M.E0p.order(M.Q0)}</div>
<p>The number of walk steps is e = 5. Real MIKE uses the same kind of values, with a prime of 318 bits and e = 228.</p>`);
  };
  STEPS[1] = () => {
    const rows = kA.steps.slice(1).map((s, i) => `  step ${i + 1}: kernel point x = ${fs(s.alpha).padEnd(9)} new curve A = ${fs(s.A)}`).join('\n');
    fill(2, `<p>Alice picks her secret <code>x_A</code> = 3. MIKE requires <code>x_A ≡ 3 (mod 8)</code>.</p>
<ol><li>She computes her secret kernel point <code>K_A = P₀ + [x_A]Q₀</code>.</li>
<li>She takes 5 isogeny steps of degree 2. At each step she doubles the point until it has order 2. The x of that point (α) gives the next curve:
<code>A′ = 2(1 − 2α²)</code>. Then she maps her point to the new curve.</li>
<li>Her public key is the number A of the last curve.</li></ol>
<div class="out"><span class="c1">x_A = 3  (secret)
K_A = P₀ + [3]Q₀ = ${pstr(kA.K)}</span>
${rows}
${chain(kA)}
<span class="c1">public key A = ${fs(kA.A)}</span>  ${ok(F.eq(kA.A, PAPER.A))}</div>
<p>The point and the walk stay secret. Only the end curve is published. A real public key is A as two numbers of 40 bytes: 80 bytes.</p>`);
  };
  STEPS[2] = () => {
    fill(3, `<p>Bob does the same with his secret <code>x_B</code> = 19.</p>
<div class="out"><span class="c2">x_B = 19  (secret)
K_B = P₀ + [19]Q₀ = ${pstr(kB.K)}</span>
${chain(kB)}
<span class="c2">public key B = ${fs(kB.A)}</span>  ${ok(F.eq(kB.A, PAPER.B))}</div>
<p>The first four steps of Bob are the same as those of Alice. The rule x ≡ 3 (mod 8) fixes the first three steps, and here 19 ≡ 3 (mod 16) also fixes the fourth.
Real MIKE adds a few bits to e for this loss.</p>
<p>Now each person has the public key of the other. No more messages are necessary.</p>`);
  };
  STEPS[3] = () => {
    fill(4, `<p>Alice now works with Bob’s curve <code>E_B</code>. It has dimension 1, over <code>F_p²</code>. She makes an object of dimension 4 from it, in two simple steps. No secret is used here.</p>
<ol><li><b>Weil restriction.</b> Write every number of F_p² as two numbers of F_p: x = x₀ + i·x₁ and y = y₀ + i·y₁.
The one equation of the curve becomes two equations in four F_p unknowns. That is a surface <code>W(E_B)</code> of dimension 2 over F_p.
In practice, <code>W(E_B)</code> is the pair <code>E_B × E_B⁽ᵖ⁾</code>, where E_B⁽ᵖ⁾ has the conjugate coefficient ${fs(F.conj(kB.A))}.</li>
<li><b>Square.</b> <code>Y_B = W(E_B) × W(E_B)</code>. This has dimension 2 + 2 = 4.</li></ol>
<p>Bob does the same with <code>E_A</code> and gets Y_A. Why dimension 4? A module of rank 2 doubles the dimension, so the secret module acts on pairs of surfaces.</p>`);
  };
  STEPS[4] = () => {
    const sp = (P) => pstr(P);
    fill(5, `<p>The secret is used only to choose the kernel of the 4-dimensional isogeny (paper, Theorem 3). Alice needs only Bob’s public curve and her own <code>x_A</code>.</p>
<ol><li>She finds two points <code>P_B</code>, <code>Q_B</code> of order 2⁷ = 128 on <code>E_B</code> (from the paper).</li>
<li>She computes (1 + x_A)/2 = ${tA.a} and (1 − x_A)/2 = ${tA.b}.</li>
<li>She makes two points on <code>E_B × E_B</code>:
<code>T₃ = (−[(1+x_A)/2]P_B, [(1−x_A)/2]P_B)</code> and <code>T₄ = ([(1+x_A)/2]Q_B, −[(1−x_A)/2]Q_B)</code>.</li></ol>
<div class="out"><span class="c1">Alice, on E_B (B = ${fs(kB.A)})</span>
P_B = ${sp(PAPER.PB)}  order ${tA.order[0]}
Q_B = ${sp(PAPER.QB)}  order ${tA.order[1]}
T₃ = (${sp(tA.T3[0])}, ${sp(tA.T3[1])})  ${ok(eqPt(tA.T3[0], PAPER.T3[0]) && eqPt(tA.T3[1], PAPER.T3[1]))}
T₄ = (${sp(tA.T4[0])}, ${sp(tA.T4[1])})  ${ok(eqPt(tA.T4[0], PAPER.T4[0]) && eqPt(tA.T4[1], PAPER.T4[1]))}
<span class="c2">Bob, on E_A (A = ${fs(kA.A)}), with (1 + 19)/2 = ${tB.a} and (1 − 19)/2 = ${tB.b}</span>
T′₃ = (${sp(tB.T3[0])}, ${sp(tB.T3[1])})  ${ok(eqPt(tB.T3[0], PAPER.T3b[0]) && eqPt(tB.T3[1], PAPER.T3b[1]))}
T′₄ = (${sp(tB.T4[0])}, ${sp(tB.T4[1])})  ${ok(eqPt(tB.T4[0], PAPER.T4b[0]) && eqPt(tB.T4[1], PAPER.T4b[1]))}</div>
<p>The 2nd and 4th parts of the kernel points on <code>Y_B</code> are −π(T₃) and −π(T₄), where π is the Frobenius map. Points of order 128 give the kernel points of order 32 after two doublings.
After this step, the computation does not use the secret any more. This makes MIKE easy to write in constant time.</p>`);
  };
  STEPS[5] = () => {
    fill(6, `<p>Alice computes the isogeny <code>Φ_A</code> from <code>Y_B</code> with the kernel of step 5. The kernel has 32⁴ points, so the isogeny has degree 2²⁰.
She splits it into small steps of degree 2, as in key generation, but in dimension 4. Each point has 16 coordinates.</p>
<p>The result is the variety <code>X_AB</code>, given by its <b>theta null point</b>: 16 numbers mod p. Bob computes his own isogeny from Y_A.</p>
<div class="out"><span class="c1">Alice: t_A = (${PAPER.tA.join(' : ')})</span>
<span class="c2">Bob:   t_B = (${PAPER.tB.join(' : ')})</span>
<span class="mut">These values are from the paper (§3.5), computed with mike_py. This page does not compute them.</span></div>
<p>The two lists are <b>different</b>. Both describe the same variety X_AB, but in different coordinates.
The same thing happens with curves: y² = x³ + 5x² + x and y² = x³ + 12x² + x over F₁₇ are the same curve in different coordinates (both have j = 10).</p>`);
    grid16(PAPER.tA, -13, 3, 't_A (Alice)', 'b1 big');
    grid16(PAPER.tB, 3, 3, 't_B (Bob)', 'b2 big');
  };
  STEPS[6] = () => {
    const same = iA.J.every((v, i) => v === iB.J[i]);
    fill(7, `<p>To get the same value from different coordinates, both compute the <b>MIKE invariants</b> (paper, Definitions 2 and 3):</p>
<ol><li>Ten numbers from the 16 coordinates, for example I₀ = (a₀ + a₆ + a₉ + a₁₅)² and I₄ = 4(a₂ + a₁₁)².</li>
<li>Divide by I₀: I′ₖ = Iₖ / I₀ for k = 1…9.</li>
<li>Sums of powers: J₂ = Σ I′ₖ², J₃ = Σ I′ₖ³, J₄ = Σ I′ₖ⁴, J₅ = Σ I′ₖ⁵. The order of the I′ₖ does not change the sums.</li></ol>
<div class="out"><span class="c1">Alice: I  = (${iA.I.join(', ')})
       I′ = (${iA.In.join(', ')})
       J  = (${iA.J.join(', ')})</span>
<span class="c2">Bob:   I  = (${iB.I.join(', ')})
       I′ = (${iB.In.join(', ')})
       J  = (${iB.J.join(', ')})</span>
${same ? `<span class="ok">Same J = (${iA.J.join(', ')}). This is the shared secret.</span>` : '<span class="bad">Different J.</span>'}  ${ok(iA.J.every((v, i) => v === PAPER.J[i]))}</div>
<p>In the picture, equal numbers have equal colors. Bob’s I′ is the same nine numbers as Alice’s I′, in a different order. So the sums J are equal.
Real MIKE then hashes the invariants with SHA3-256 to get a 32-byte key (mike_py).</p>`);
    bars(iA.In, -13, 1, { title: 'I′ (Alice)', cls: 'b1', h: 5 });
    bars(iB.In, -13, -9, { title: 'I′ (Bob)', cls: 'b2', h: 5 });
    // Join each value of Alice to the same value of Bob.
    iA.In.forEach((v, i) => {
      const k = iB.In.indexOf(v);
      mid.add(line([[-13 + i * 1.35, 0.1, 0], [-13 + k * 1.35, -2.4, 0]], { color: valColor(v).getHex(), opacity: 0.8 }));
    });
    bars(iA.J, 6, -4, { title: 'J: the shared secret', cls: 'purple big', h: 6, w: 1.6 });
  };
  out('t1').onclick = STEPS[0];

  setMode(0, { cam: false });
  pickSquare(3);
  st.camera.position.set(...sqCam(3)); st.controls.target.set(sqPos(3), 0, 0); tween = null;
  return {
    start: st.start, stop: st.stop,
    // The walk graph and step view are already made; nothing more to start.
  };
}
