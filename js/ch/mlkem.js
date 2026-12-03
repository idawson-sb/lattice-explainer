// Chapter 6: real (toy-speed) ML-KEM on the Z_q clock (Menezes §5–6, FIPS 203).
import { createStage, C, points, label } from '../stage.js';
import { KYBER, mlkemKeyGen, mlkemEncaps, mlkemDecaps, hex, centered, mod, compress, decompress, bytesEqual } from '../math.js';
import { $, bindSliders, legend, hint } from '../ui.js';
import { makeClock } from './clock.js';
import { createPipeline, withModes } from '../pipeline.js';
import { kemSteps } from './kemsteps.js';
import { mlkemTrace } from '../math.js';

export const id = 'mlkem';
export const title = 'ML-KEM';
export const glossary = {"x": "In Zq[x]: the polynomial variable. In Compress_d(x): one coefficient, a number mod q.", "s": "The secret: a vector of k polynomials with small coefficients.", "u": "Ciphertext part 1: a vector of k polynomials, compressed to d_u bits.", "v": "Ciphertext part 2: one polynomial, compressed to d_v bits. It carries 256 message bits."};
export const html = `
<h2>ML-KEM (Kyber)</h2>
<p class="src">Menezes §5 (MLWE, R<sub>q</sub>), §6 (Kyber / ML-KEM, Fig 6.3, Ex 6.9); NIST FIPS 203</p>
<h3>The idea in plain words</h3>
<p>ML-KEM is a way for two computers to agree on a secret key over an open network. It is the same trick as chapter 5, made larger and faster:</p>
<ol>
  <li>Alice publishes a big random-looking table (her public key). Inside it, a short secret is mixed with a little noise.</li>
  <li>Bob uses the table to make his own mask, and uses the mask to hide 256 random bits. He sends the result.</li>
  <li>Alice uses her short secret to make almost the same mask. She removes it and reads the 256 bits.</li>
  <li>Both hash those bits into the final 32-byte key.</li>
  <li>Alice also checks Bob's message: she makes it again herself and compares. A changed message gives a useless key.</li>
</ol>
<p>Nobody else can make either mask. To do it, they must find a short secret hidden in noise. That is the lattice problem from chapters 2–4.</p>
<div class="note">Press <b>Step by step</b> at the top-left of the picture to see all 17 steps of KeyGen, Encaps and Decaps, with the real numbers.</div>
<h3>What is different from chapter 5</h3>
<p>ML-KEM is chapter 5's scheme with three changes:</p>
<ol>
  <li><b>Polynomials in place of numbers.</b> Each entry is a polynomial in <code>R<sub>q</sub> = Z<sub>q</sub>[x]/(x²⁵⁶+1)</code>, q = 3329.
  One ciphertext carries 256 bits, one bit per coefficient. A is a k×k matrix of polynomials (Module-LWE).</li>
  <li><b>Compression.</b> The ciphertext drops low bits: u keeps d<sub>u</sub> bits and v keeps d<sub>v</sub> bits per coefficient. This adds a bit more noise but makes the ciphertext smaller.</li>
  <li><b>Fujisaki–Okamoto (FO) transform.</b> This turns the encryption scheme into a KEM that is secure against chosen-ciphertext attacks. The decapsulator re-encrypts and compares. On a mismatch it returns a pseudo-random key (<i>implicit rejection</i>).</li>
</ol>
<div class="ctl">
  <div class="row"><label>Set</label><select data-id="set"><option>ML-KEM-512</option><option selected>ML-KEM-768</option><option>ML-KEM-1024</option></select></div>
  <div class="row"><button class="act primary" data-id="kg">1. KeyGen</button><button class="act" data-id="enc" disabled>2. Encaps</button>
    <button class="act" data-id="dec" disabled>3. Decaps</button><button class="act" data-id="tamper" disabled>Tamper + Decaps</button></div>
  <div class="row"><label>noise ×</label><input type="range" data-k="amp" min="1" max="12" step="0.25" value="1"><output></output></div>
  <div class="out" data-id="info">Press KeyGen.</div>
</div>
<p>The clock shows all 256 coefficients of <code>w = v − sᵀu</code> after Decaps. Each dot is one coefficient. Dot i sits a little further inside the ring than dot i − 1, so the dots do not cover each other.
<span class="c1">Green</span> coefficients carry a 0 bit, <span class="cp">purple</span> carry a 1 bit.</p>
<p>The real noise is tiny compared with q/4 = 832. Move the <b>noise ×</b> slider to scale it. At about 6× some bits flip, the re-encryption no longer matches, and FO rejects.</p>
<h3>Sizes (bytes) and failure rates</h3>
<table class="t"><tr><th></th><th>k</th><th>ek</th><th>dk</th><th>ct</th><th>fail</th></tr>
<tr><td>ML-KEM-512</td><td>2</td><td>800</td><td>1632</td><td>768</td><td>2⁻¹³⁸·⁸</td></tr>
<tr><td>ML-KEM-768</td><td>3</td><td>1184</td><td>2400</td><td>1088</td><td>2⁻¹⁶⁴·⁸</td></tr>
<tr><td>ML-KEM-1024</td><td>4</td><td>1568</td><td>3168</td><td>1568</td><td>2⁻¹⁷⁴·⁸</td></tr></table>
<h3>Compression</h3>
<p><code>Compress_d(x) = ⌊(2ᵈ/q)·x⌉ mod 2ᵈ</code>. Decompress maps back. The round trip moves x by at most about <code>q/2^{d+1}</code>:</p>
<div class="out" data-id="comp"></div>
<div class="warnbox">This is a teaching copy. It uses SHA-2 in place of SHA-3/SHAKE and has no NTT. It is not constant-time. Its keys do not match FIPS 203 test vectors. Do not use it for real data.</div>
`;

export function init(text, el) {
  const st = createStage(el, { camPos: [0, -22, 36], up: [0, 0, 1] });
  
  legend(el, [['#4ade80', 'coefficient with bit 0'], ['#a78bfa', 'coefficient with bit 1'], ['#f87171', 'bit flipped']]);
  hint(el, 'Drag to rotate · scroll to zoom');
  const clock = makeClock(st.scene);
  clock.frame(KYBER.q);
  const P = bindSliders(text, () => drawW());
  const Q = KYBER.q;
  let p, kp, enc, dec, setName;
  const info = $(text, '[data-id=info]');
  const btn = (k) => $(text, `[data-id=${k}]`);

  // Compression table.
  const rows = [1, 4, 5, 10, 11].map((d) => {
    let mx = 0; for (let x = 0; x < Q; x++) mx = Math.max(mx, Math.abs(centered(decompress(compress(x, d), d) - x, Q)));
    return `d = ${String(d).padStart(2)}: max |error| = ${mx}`;
  });
  $(text, '[data-id=comp]').textContent = rows.join('\n') + '\nd = 1 is the decryption rule: 0 near 0, 1 near q/2.';

  function drawW() {
    clock.clearDyn();
    if (!dec) return;
    const half = decompress(1, 1), bits = [];
    for (let i = 0; i < 256; i++) bits.push((enc.m[i >> 3] >> (i & 7)) & 1);
    const amp = P.amp;
    const g0 = [], g1 = [], bad = [], h0 = [], h1 = [];
    let flips = 0;
    bits.forEach((b, i) => {
      const noise = centered(dec.w[i] - b * half, Q);
      const w = mod(Math.round(b * half + amp * noise), Q);
      const got = compress(w, 1);
      const pos = clock.at(w, Q, clock.R - 1.2 - i * 0.016, 0.3);
      if (got !== b) { flips++; bad.push(pos); } else (b ? g1 : g0).push(pos);
      (b ? h1 : h0).push(w);
    });
    if (g0.length) clock.dyn.add(points(g0, { color: C.good, r: 0.16 }));
    if (g1.length) clock.dyn.add(points(g1, { color: C.purple, r: 0.16 }));
    if (bad.length) clock.dyn.add(points(bad, { color: C.bad, r: 0.3 }));
    clock.bars(clock.histogram(h0, Q, 160), Q, C.good, { scale: 0.6 });
    clock.bars(clock.histogram(h1, Q, 160), Q, C.purple, { scale: 0.6 });
    let maxN = 0; bits.forEach((b, i) => { maxN = Math.max(maxN, Math.abs(centered(dec.w[i] - b * half, Q))); });
    clock.dyn.add(label(`max |noise| = ${maxN}×${amp} = ${Math.round(maxN * amp)}  (limit ${Math.floor(Q / 4)})`, [-clock.R - 2, clock.R + 3, 0], flips ? 'red' : 'b1'));
    $(text, '[data-id=flips]') && ($(text, '[data-id=flips]').innerHTML = flips ? `<span class="bad">${flips} of 256 bits flip at ${amp}× noise. Re-encryption would not match: FO returns the reject key.</span>` : `<span class="ok">No bit flips at ${amp}× noise.</span>`);
  }

  btn('kg').onclick = async () => {
    setName = btn('set').value; p = KYBER.sets[setName];
    kp = await mlkemKeyGen(p); enc = dec = null; drawW();
    info.innerHTML = `<b>${setName}</b>  k = ${p.k}, η₁ = ${p.eta1}, d<sub>u</sub> = ${p.du}, d<sub>v</sub> = ${p.dv}\n` +
      `ek (public)  ${kp.ek.length} bytes  ${hex(kp.ek, 16)}…\n` +
      `dk (private) ${kp.dk.length} bytes  ${hex(kp.dk, 16)}…\n` +
      `s[0] first coefficients (centered): ${Array.from(kp.view.s[0].slice(0, 12), (x) => centered(x, Q)).join(' ')} …`;
    btn('enc').disabled = false; btn('dec').disabled = btn('tamper').disabled = true;
  };
  btn('enc').onclick = async () => {
    enc = await mlkemEncaps(p, kp.ek); dec = null; drawW();
    info.innerHTML += `\n\n<b>Encaps</b>: random m (32 bytes) → (K, r) = G(m ‖ H(ek))\n` +
      `ct ${enc.c.length} bytes  ${hex(enc.c, 16)}…\n<span class="cy">K  = ${hex(enc.K)}</span>`;
    btn('dec').disabled = btn('tamper').disabled = false;
  };
  async function decaps(c, tag) {
    dec = await mlkemDecaps(p, kp.dk, c);
    const same = bytesEqual(dec.K, enc.K);
    info.innerHTML += `\n\n<b>${tag}</b>: w = v − sᵀu → m′ → re-encrypt → ${dec.ok ? '<span class="ok">ct matches</span>' : '<span class="bad">ct does not match: implicit rejection, K′ = J(z ‖ ct)</span>'}\n` +
      `<span class="${same ? 'ok' : 'bad'}">K′ = ${hex(dec.K)}</span>\n${same ? '<span class="ok">Both sides now share K.</span>' : '<span class="bad">K′ ≠ K. An attacker learns nothing from the reply.</span>'}\n<span data-id="flips"></span>`;
    drawW();
  }
  btn('dec').onclick = () => decaps(enc.c, 'Decaps');
  btn('tamper').onclick = () => { const c = enc.c.slice(); c[Math.floor(Math.random() * c.length)] ^= 1 << Math.floor(Math.random() * 8); decaps(c, 'Decaps of tampered ct (1 bit flipped)'); };
  btn('set').onchange = () => btn('kg').onclick();
  // Run the whole flow once so that the clock is not empty.
  (async () => { await btn('kg').onclick(); await btn('enc').onclick(); await decaps(enc.c, 'Decaps'); })();
  // Step-by-step view.
  const pipe = createPipeline(el, { onNew: () => runSteps(), newLabel: 'New keys' });
  async function runSteps() {
    const T = await mlkemTrace(KYBER.sets[btn('set').value]);
    pipe.setSteps(kemSteps(T));
  }
  return withModes(el, st, pipe, ['Noise ring', 'Step by step'], runSteps);
}
