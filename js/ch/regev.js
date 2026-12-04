// Chapter 5: Lindner–Peikert public-key encryption, step by step (Menezes §4.2).
// Part 1 walks through one encryption with small numbers on the Z_q clock.
// Part 2 runs many encryptions to show when decryption fails.
import { createStage, THREE, C, label, line, ball, clear, REDUCED_MOTION } from '../stage.js';
import { lpKeyGen, lpEncrypt, lpDecrypt, centered, mod } from '../math.js';
import { $, bindSliders, legend, hint } from '../ui.js';
import { makeClock } from './clock.js';
import { addTips } from '../tips.js';

export const id = 'regev';
export const title = 'LWE encryption';
export const glossary = {
  B: 'The noise bound: the entries of s, e, r, e₁ and e₂ are in [−B, B].',
  n: 'The length of the secret s (A is n×n).',
  '2nB²': '2 × n × B²: the largest possible value of |eᵀr − sᵀe₁|, because each of the 2n products is at most B².',
};
export const html = `
<h2>Encrypt one bit with LWE</h2>
<p class="src">Menezes §4.2, Algorithm 4.13 (Lindner–Peikert), Figure 4.3</p>

<h3>The idea in plain words</h3>
<p>Alice wants to receive a secret bit (0 or 1) from Bob. They have never met.</p>
<ol>
  <li>Alice and Bob each compute a <b>mask</b>: a number that looks random.</li>
  <li>The two masks are <b>almost equal</b>. They differ by a few units only.</li>
  <li>Nobody else can compute either mask.</li>
  <li>Bob adds his mask to the message and sends the result.</li>
  <li>Alice subtracts her mask. The masks almost cancel, and the message stays, with a small error.</li>
</ol>
<p>The small error is not a problem, because the message is coded as a <b>large</b> step: bit 0 is the number 0, and bit 1 is the number q/2.</p>

<h3>How to read the ring</h3>
<p>The ring at the right shows the numbers 0, 1, 2, …, 96 (here q = 97). It works like the hours on a clock face:</p>
<ul>
  <li>0 is at the top. Each tick clockwise is +1. Labels show every tenth number.</li>
  <li>After 96 comes 0 again. So 97 is at the same place as 0, 100 is at the same place as 3, and −1 is at the same place as 96.
  This is what “mod 97” means: keep only the remainder after division by 97.</li>
  <li>Addition is a turn clockwise. Subtraction is a turn counter-clockwise.</li>
  <li>⌊q/2⌉ = 49 is at the bottom, exactly opposite 0. Adding 49 is a half turn.</li>
</ul>
<p>The ring has two colored halves, split by the dashed line:</p>
<ul>
  <li>The <span class="c1">green top half</span> holds the numbers that are near 0 (closer than 24 steps). Alice reads them as bit 0.</li>
  <li>The <span class="cr">red bottom half</span> holds the numbers that are near 49. Alice reads them as bit 1.</li>
</ul>
<p>Why a ring and not a number line? Because with “mod q”, 95 and 2 are only 4 steps apart (95 → 96 → 0 → 1 → 2). On the ring you can see that at once.</p>
<div class="ctl"><button class="act" data-id="count">Show counting on the ring: 85, 86, … 110</button></div>

<h3>Part 1: one message, step by step</h3>
<div class="ctl">
  <div class="row"><label>bit m</label><select data-id="m"><option>0</option><option selected>1</option></select>
    <button class="act" data-id="new">New example</button></div>
  <div class="row"><button class="act primary" data-id="s1">1. Alice makes keys</button>
    <button class="act" data-id="s2" disabled>2. Bob encrypts</button></div>
  <div class="row"><button class="act" data-id="s3" disabled>3. Alice decrypts</button>
    <button class="act" data-id="s4" disabled>4. What an attacker sees</button></div>
</div>
<div class="steps">
  <section class="stepcard" data-step="1" tabindex="-1"><h4>Step 1. Alice makes her keys</h4><div class="body mut"></div></section>
  <section class="stepcard" data-step="2" tabindex="-1"><h4>Step 2. Bob encrypts the bit</h4><div class="body mut"></div></section>
  <section class="stepcard" data-step="3" tabindex="-1"><h4>Step 3. Alice decrypts</h4><div class="body mut"></div></section>
  <section class="stepcard" data-step="4" tabindex="-1"><h4>Step 4. What an attacker (Eve) sees</h4><div class="body mut"></div></section>
</div>
<p class="mut">This example uses q = 97, n = 4 and noise in [−1, 1], so that the numbers are small. Real schemes use n in the hundreds.</p>

<h3>Part 2: when does decryption fail?</h3>
<p>Alice's mask and Bob's mask differ by the <b>noise</b> <code>eᵀr + e₂ − sᵀe₁</code>.
If the noise is more than q/4, w falls into the wrong half of the clock, and Alice reads the wrong bit.</p>
<p>Press the button to encrypt 2000 random bits. Each bar counts how many values of w fell at that place on the clock.
<span class="c1">Green bars</span> are encryptions of 0. <span class="cp">Purple bars</span> are encryptions of 1.</p>
<div class="ctl">
  <div class="row"><label>q</label><select data-id="q"><option>97</option><option>257</option><option selected>997</option><option>3329</option></select></div>
  <div class="row"><label>n</label><input type="range" data-k="n" min="2" max="96" step="1" value="8"><output></output></div>
  <div class="row"><label>B (noise)</label><input type="range" data-k="B" min="1" max="8" step="1" value="1"><output></output></div>
  <div class="row"><button class="act primary" data-id="many">Encrypt 2000 bits</button></div>
  <div class="out" data-id="info">Press the button.</div>
</div>
<p>Make n or B larger. The bars spread out. When they cross the line at q/4 or 3q/4, some bits decrypt wrongly.</p>
<div class="note">Worst case: <code>|eᵀr + e₂ − sᵀe₁| ≤ 2nB² + B</code>. If that is below q/4, decryption never fails.
Real schemes accept a tiny failure rate so that the noise can be larger and the attack harder. ML-KEM-768 fails with probability about 2⁻¹⁶⁴.</div>
`;

const Q1 = 97, N1 = 4, B1 = 1;
const ORANGE = '#fb923c', TEAL = '#2dd4bf';

// Text helpers for the worked numbers.
const p = (x) => (x < 0 ? `(${x})` : String(x));
const vecS = (v) => `(${v.join(', ')})`;
const dotS = (a, b) => a.map((x, i) => `${p(x)}·${p(b[i])}`).join(' + ');
const dotV = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const matS = (A) => A.map((r) => '  [' + r.map((x) => String(x).padStart(3)).join(' ') + ' ]').join('\n');

export function init(text, el) {
  const st = createStage(el, { camPos: [0, 0, 50] });
  legend(el, [[ORANGE, 'Bob’s mask'], ['#facc15', 'v (sent)'], [TEAL, 'Alice’s mask'], ['#f472b6', 'w = v − Alice’s mask'],
    ['#4ade80', 'bars: bit 0'], ['#a78bfa', 'bars: bit 1']]);
  hint(el, 'Drag to rotate · scroll to zoom');
  const clock = makeClock(st.scene);
  const P = bindSliders(text, () => many());
  const btn = (k) => $(text, `[data-id=${k}]`);
  const cards = [...text.querySelectorAll('.stepcard')];
  const PH = ['Press “1. Alice makes keys” to run this step.', 'Press “2. Bob encrypts” to run this step.',
    'Press “3. Alice decrypts” to run this step.', 'Press “4. What an attacker sees” to run this step.'];
  const NEXT = ['2. Bob encrypts', '3. Alice decrypts', '4. What an attacker sees'];
  function resetCards(from) {
    for (let i = from; i <= 4; i++) { const b = cards[i - 1].querySelector('.body'); b.className = 'body mut'; b.textContent = PH[i - 1]; cards[i - 1].classList.remove('on', 'done'); }
  }
  // Put the text of step n in its card, clear the later cards, and move the focus to the card.
  function fill(n, html) {
    const card = cards[n - 1], body = card.querySelector('.body');
    body.className = 'body'; body.innerHTML = html;
    addTips(body, glossary);
    if (n < 4) {
      // A "next" button at the end of the card, so the reader does not have to scroll back up.
      const nx = document.createElement('button');
      nx.className = 'act primary'; nx.textContent = `Next: ${NEXT[n - 1]} ▶`;
      nx.onclick = () => [step2, step3, step4][n - 1]();
      body.appendChild(nx);
    }
    resetCards(n + 1);
    cards.forEach((c, i) => { c.classList.toggle('on', c === card); if (i < n - 1) c.classList.add('done'); });
    card.scrollIntoView({ behavior: REDUCED_MOTION ? 'auto' : 'smooth', block: 'start' });
    card.focus({ preventScroll: true });
    return body;
  }
  let ex = null, anim = null;

  // ---------- clock drawing helpers ----------
  const dot = (x, q, color, r = 0.55, rad = clock.R - 0.3) => clock.dyn.add(ball(clock.at(x, q, rad, 0.4), { color: new THREE.Color(color).getHex(), r }));
  const tag = (txt, x, q, cls, rad = clock.R + 2.6) => clock.dyn.add(label(txt, clock.at(x, q, rad, 0.4), cls));
  const arc = (x0, len, q, color, rad) => {
    const pts = []; for (let i = 0; i <= 64; i++) pts.push(clock.at(x0 + (len * i) / 64, q, rad, 0.3));
    clock.dyn.add(line(pts, { color: new THREE.Color(color).getHex() }));
  };

  // ---------- part 1: walkthrough ----------
  function newExample() {
    const key = lpKeyGen(Q1, N1, B1);
    ex = { key, m: +btn('m').value, step: 0 };
    btn('s2').disabled = btn('s3').disabled = btn('s4').disabled = true;
    resetCards(1);
    anim = null; clock.frame(Q1); clock.clearDyn();
  }
  function step1() {
    if (!ex || ex.step > 0) newExample();
    ex.step = 1;
    const { A, s, e, b } = ex.key;
    clock.frame(Q1); clock.clearDyn();
    fill(1, `
<p>Alice chooses a <b>secret</b> s: ${N1} small numbers, each −1, 0 or 1. She keeps s private.</p>
<p>She chooses a random 4×4 matrix A (any numbers from 0 to 96) and a small <b>error</b> e. Then she computes <code>b = A·s + e</code> (mod 97).</p>
<div class="out">A =\n${matS(A)}\n<span class="ct">s = ${vecS(s)}   (private)</span>\ne = ${vecS(e)}   (Alice discards it)\n\nb₁ = ${dotS(A[0], s)} + ${p(e[0])} = ${dotV(A[0], s) + e[0]} → mod 97 = ${b[0]}\n<b>b = ${vecS(b)}</b></div>
<p><b>Public key:</b> A and b. Alice publishes them. <b>Private key:</b> s.</p>
<p>Why the error e? Without e, anyone could solve <code>b = A·s</code> for s with school algebra (4 equations, 4 unknowns).
With e, the equations are all a little wrong, and the problem becomes LWE (chapter 4). With large n, nobody knows a fast way to find s.</p>`);
    btn('s2').disabled = false;
  }
  function step2() {
    ex.step = 2; ex.m = +btn('m').value;
    const { A, b } = ex.key;
    const ct = lpEncrypt(Q1, ex.key, ex.m, { B: B1 });
    ex.ct = ct;
    const half = Math.round(Q1 / 2);
    const maskRaw = dotV(b, ct.r) + ct.e2, mask = mod(maskRaw, Q1);
    ex.maskB = mask;
    const ur = A.map((_, j) => A.reduce((s, row, i) => s + row[j] * ct.r[i], 0)); // (Aᵀr)
    clock.frame(Q1); clock.clearDyn();
    dot(mask, Q1, ORANGE); tag(`Bob’s mask ${mask}`, mask, Q1, '', clock.R + 2.6);
    if (ex.m) arc(mask, half, Q1, '#facc15', clock.R - 1.2);
    dot(ct.v, Q1, '#facc15', 0.5, clock.R - 1.2); tag(`v = ${ct.v}`, ct.v, Q1, 'yellow', clock.R - 3.2);
    fill(2, `
<p>Bob encrypts the bit <b>m = ${ex.m}</b>.</p>
<p>Bob takes Alice's public key (A, b). He chooses <b>his own</b> small secret r, and two small errors e₁ and e₂. He uses them for this one message only.</p>
<div class="out">r = ${vecS(ct.r)}   e₁ = ${vecS(ct.e1)}   e₂ = ${ct.e2}</div>
<p><b>(a) Bob's “public half”</b>: <code>u = Aᵀr + e₁</code>. It hides r in the same way that b hides s.</p>
<div class="out">u₁ = ${dotS(A.map((row) => row[0]), ct.r)} + ${p(ct.e1[0])} = ${ur[0] + ct.e1[0]} → mod 97 = ${ct.u[0]}\n<b>u = ${vecS(ct.u)}</b></div>
<p><b>(b) Bob's mask</b>: <code>bᵀr + e₂</code>. He combines Alice's public b with his secret r.</p>
<div class="out"><span class="co">mask = ${dotS(b, ct.r)} + ${p(ct.e2)} = ${maskRaw} → mod 97 = <b>${mask}</b></span></div>
<p><b>(c) Hide the bit</b>: <code>v = mask + m·⌊q/2⌉</code>. Bit 0 adds 0. Bit 1 adds ⌊97/2⌉ = ${half}, which is half a turn of the clock.</p>
<div class="out"><span class="cy">v = ${mask} + ${ex.m}·${half} = ${mask + ex.m * half} → mod 97 = <b>${ct.v}</b></span></div>
<p>Bob sends the ciphertext <b>(u, v)</b> to Alice. On the clock: the <span class="co">orange</span> dot is Bob's mask${ex.m ? ', and the <span class="cy">yellow</span> arc is the half turn for bit 1' : ''}. The <span class="cy">yellow</span> dot is v.</p>`);
    btn('s3').disabled = false; btn('s4').disabled = true;
  }
  function step3() {
    ex.step = 3;
    const { s } = ex.key, ct = ex.ct;
    const half = Math.round(Q1 / 2);
    const aRaw = dotV(s, ct.u), maskA = mod(aRaw, Q1);
    const dec = lpDecrypt(Q1, ex.key, ct);
    const diff = centered(ex.maskB - maskA, Q1);
    const cw = centered(dec.w, Q1), dist0 = Math.abs(cw), distH = Math.abs(centered(dec.w - half, Q1));
    ex.dec = dec;
    clock.frame(Q1); clock.clearDyn();
    dot(ex.maskB, Q1, ORANGE); tag(`Bob ${ex.maskB}`, ex.maskB, Q1, '', clock.R + 2.6);
    dot(maskA, Q1, TEAL, 0.45, clock.R + 0.6); tag(`Alice ${maskA}`, maskA, Q1, 'teal', clock.R + 4.6);
    dot(ct.v, Q1, '#facc15', 0.5, clock.R - 1.2);
    // Animate: turn the clock back from v by Alice's mask.
    anim = { from: ct.v, len: -maskA, t0: performance.now(), w: dec.w, done: false, mover: null };
    fill(3, `
<p>Alice gets (u, v). She computes <b>her mask</b> <code>sᵀu</code> with her private s and Bob's u:</p>
<div class="out"><span class="ct">Alice’s mask = ${dotS(s, ct.u)} = ${aRaw} → mod 97 = <b>${maskA}</b></span>\n<span class="co">Bob’s mask   = ${ex.maskB}</span>\ndifference   = ${diff}   ← small!</div>
<p><b>Why are the two masks almost equal?</b> Put in b = A·s + e and u = Aᵀr + e₁:</p>
<div class="out">Bob:   bᵀr + e₂ = <b>sᵀAᵀr</b> + eᵀr + e₂\nAlice: sᵀu      = <b>sᵀAᵀr</b> + sᵀe₁</div>
<p>Both contain the same large part <b>sᵀAᵀr</b>. Only the small parts are different. Alice and Bob never sent sᵀAᵀr; each built it from their own secret and the other's public value.</p>
<p>Now Alice subtracts: <code>w = v − sᵀu</code>. On the clock, the <span class="ck">pink</span> dot turns back from v by her mask.</p>
<div class="out">w = ${ct.v} − ${maskA} = ${ct.v - maskA} → mod 97 = <b class="ck">${dec.w}</b>\ndistance from w to 0:  ${dist0}\ndistance from w to ${half}: ${distH}</div>
<p>w is nearer to <b>${dec.m ? half : 0}</b>, so the bit is <b>${dec.m}</b>. ${dec.m === ex.m ? '<span class="ok">Correct: Bob sent ' + ex.m + '.</span>' : '<span class="bad">Wrong: the noise was too large.</span>'}</p>
<p>The rule: the green half (distance to 0 less than q/4 ≈ 24) gives 0, the red half gives 1. Here the noise was ${Math.abs(centered(dec.w - ex.m * half, Q1))}, far below 24.</p>`);
    btn('s4').disabled = false;
  }
  function step4() {
    anim = null;
    const { A, b } = ex.key, ct = ex.ct, half = Math.round(Q1 / 2);
    // Where v lands for many messages, as Eve sees it (same public key, new r each time).
    const v0 = [], v1 = [];
    for (let i = 0; i < 4000; i++) { const m = i & 1; (m ? v1 : v0).push(lpEncrypt(Q1, ex.key, m, { B: B1 }).v); }
    clock.frame(Q1); clock.clearDyn();
    clock.bars(clock.histogram(v0, Q1, 97), Q1, C.good, { scale: 0.5, widthFrac: 0.42, shift: -0.22 });
    clock.bars(clock.histogram(v1, Q1, 97), Q1, C.purple, { scale: 0.5, widthFrac: 0.42, shift: 0.22 });
    // This message: v, and the two masks that would explain it.
    const m0 = ct.v, m1 = mod(ct.v - half, Q1);
    dot(ct.v, Q1, '#facc15', 0.6, clock.R - 0.3); tag(`v = ${ct.v}  (Eve sees this)`, ct.v, Q1, 'yellow big', clock.R + 6.5);
    dot(m0, Q1, ORANGE, 0.42, clock.R - 2.2); tag(`mask ${m0} if bit = 0 ?`, m0, Q1, '', clock.R - 4.3);
    dot(m1, Q1, ORANGE, 0.42, clock.R - 2.2); tag(`mask ${m1} if bit = 1 ?`, m1, Q1, '', clock.R - 4.3);
    arc(m1, half, Q1, ORANGE, clock.R - 2.2);
    const eve = fill(4, `
<p>Eve sees everything that was sent: A, b, u and v. She does not see s, r or any of the errors.</p>
<p><b>The picture now shows Eve's view.</b></p>
<ul>
  <li>The <span class="cy">yellow</span> dot is v = ${ct.v}, the number that Bob sent.</li>
  <li>To read the bit, Eve must know the mask. Two masks fit (orange dots, joined by a half turn):
  mask ${m0} if the bit is 0, or mask ${m1} if the bit is 1. She cannot tell which, because she cannot compute the mask.</li>
  <li>The bars count where v lands for <b>2000 encryptions of 0</b> (<span class="c1">green</span>) and <b>2000 encryptions of 1</b> (<span class="cp">purple</span>), with this public key.
  Both colors are spread over the <b>whole ring</b>, mixed together. So the place of v tells Eve nothing about the bit.</li>
</ul>
<p>Compare with Part 2 below: <b>after</b> Alice subtracts her mask, the green bars all go to the top and the purple bars all go to the bottom. Only the private key s does that.</p>
<p><b>Why can Eve not compute the mask?</b></p>
<ul><li>Bob's way (bᵀr + e₂) needs r. But r is hidden in u = Aᵀr + e₁: an LWE problem.</li>
<li>Alice's way (sᵀu) needs s. But s is hidden in b = A·s + e: also an LWE problem.</li></ul>
<p><b>But this example is tiny.</b> s has only 4 numbers, each −1, 0 or 1. That is 3⁴ = 81 choices, so Eve can try them all:</p>
<button class="act" data-id="brute">Let Eve try all 81 secrets</button>
<div class="out" data-id="bruteout" style="display:none"></div>`);
    eve.querySelector('[data-id=brute]').onclick = () => {
      const out = eve.querySelector('[data-id=bruteout]'); out.style.display = 'block';
      const vals = [-1, 0, 1], hits = []; let tried = 0;
      for (const a of vals) for (const b2 of vals) for (const c of vals) for (const d of vals) {
        const sg = [a, b2, c, d]; tried++;
        const err = b.map((bi, i) => centered(bi - dotV(A[i], sg), Q1));
        if (err.every((x) => Math.abs(x) <= B1)) hits.push({ sg, err });
      }
      const lines = hits.map((h) => `s = ${vecS(h.sg)}: b − A·s = ${vecS(h.err)}  ← all small, so this is the secret`);
      const sg = hits[0]?.sg;
      const w = sg ? mod(ct.v - dotV(sg, ct.u), Q1) : null;
      out.innerHTML = `Eve tries each s and checks if b − A·s is small (it must be equal to e).
Tried ${tried} values of s. ${hits.length} fit:
${lines.join('\n')}
` +
        (sg ? `
With this s: w = v − sᵀu = ${w}, which is ${Math.abs(centered(w, Q1)) < Q1 / 4 ? 'near 0 → bit 0' : 'near 49 → bit 1'}.
<span class="bad">Eve read the bit.</span> ` : '') +
        `

<b>Why this fails for real ML-KEM:</b> there, s has 768 numbers, each from −2 to 2. Trying all of them means 5⁷⁶⁸ ≈ 10⁵³⁷ choices. ` +
        `The best known attacks (lattice reduction, chapter 3) are much faster than that, but still need about 2¹⁸⁰ steps. A computer doing 10¹⁸ steps per second would need far longer than the age of the universe.`;
      out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
  }
  function countDemo() {
    clock.frame(Q1); clock.clearDyn();
    anim = { kind: 'count', t0: performance.now(), mover: null, txt: null };
  }
  st.onTick((t) => {
    if (anim && anim.kind === 'count') {
      const k = REDUCED_MOTION ? 25 : Math.min(25, Math.floor((t - anim.t0) / 260)), x = 85 + k;
      if (anim.k === k) return; anim.k = k;
      if (anim.mover) clock.dyn.remove(anim.mover);
      if (anim.txt) { clock.dyn.remove(anim.txt); anim.txt.element.remove(); }
      anim.mover = ball(clock.at(x, Q1, clock.R - 0.3, 0.4), { color: C.babai, r: 0.6 });
      anim.txt = label(x < Q1 ? `${x}` : `${x} mod 97 = <b>${x - Q1}</b>`, clock.at(x, Q1, clock.R - 2.6, 0.4), 'yellow big');
      clock.dyn.add(anim.mover, anim.txt);
      if (k === 25) anim = null;
      return;
    }
    if (!anim || anim.done) return;
    const f = REDUCED_MOTION ? 1 : Math.min(1, (t - anim.t0) / 1800), e = f * f * (3 - 2 * f);
    if (anim.mover) { clock.dyn.remove(anim.mover); }
    anim.mover = ball(clock.at(anim.from + anim.len * e, Q1, clock.R - 2.2, 0.5), { color: C.pink, r: 0.6 });
    clock.dyn.add(anim.mover);
    if (f >= 1) {
      anim.done = true;
      arc(anim.from, anim.len, Q1, '#f472b6', clock.R - 2.2);
      clock.hand(anim.w, Q1, C.pink);
      tag(`w = ${anim.w}  →  bit ${ex.dec.m}`, anim.w, Q1, 'big', clock.R - 4.6);
    }
  });

  // ---------- part 2: many encryptions ----------
  function many() {
    anim = null;
    const Q = +btn('q').value;
    const key = lpKeyGen(Q, P.n, P.B);
    const w0 = [], w1 = []; let fail = 0;
    for (let i = 0; i < 2000; i++) {
      const m = i & 1, d = lpDecrypt(Q, key, lpEncrypt(Q, key, m, { B: P.B }));
      (m ? w1 : w0).push(d.w); if (d.m !== m) fail++;
    }
    clock.frame(Q); clock.clearDyn();
    clock.bars(clock.histogram(w0, Q), Q, C.good);
    clock.bars(clock.histogram(w1, Q), Q, C.purple, { z: 0.6 });
    const nb = 2 * P.n * P.B * P.B + P.B;
    $(text, '[data-id=info]').innerHTML =
      `q = ${Q}, n = ${P.n}, B = ${P.B}\n2000 encryptions: <span class="${fail ? 'bad' : 'ok'}">${fail} wrong bits</span> (${(fail / 20).toFixed(2)}%)\n` +
      `worst case noise 2nB²+B = ${nb} ${nb < Q / 4 ? '&lt;' : '≥'} q/4 = ${(Q / 4).toFixed(1)}`;
  }

  btn('new').onclick = () => { newExample(); step1(); };
  btn('m').onchange = () => { if (ex && ex.step >= 2) { step2(); } };
  btn('s1').onclick = step1;
  btn('s2').onclick = step2;
  btn('s3').onclick = step3;
  btn('s4').onclick = step4;
  btn('many').onclick = many;
  btn('count').onclick = countDemo;
  btn('q').onchange = many;
  newExample();
  return st;
}
