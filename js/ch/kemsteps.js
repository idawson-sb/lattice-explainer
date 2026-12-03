// The ML-KEM KeyGen / Encaps / Decaps steps for the step-by-step view.
// T is the result of mlkemTrace() in math.js.
import { S, GAP, T as TILE, row, op } from '../pipeline.js';
import { C } from '../stage.js';
import { hex, centered, compress } from '../math.js';

const Q = 3329;
const first = (p, n = 8, c = true) => Array.from(p.slice(0, n), (x) => (c ? centered(x, Q) : x)).join(', ') + ', …';
const transpose = (A) => A[0].map((_, j) => A.map((r) => r[j]));
const bitsOf = (bytes) => Array.from({ length: 256 }, (_, i) => (bytes[i >> 3] >> (i & 7)) & 1);

export function kemSteps(T) {
  const { p } = T, k = p.k;
  const vH = k * S - GAP, mW = k * S - GAP;
  const SMALL = { color: C.teal, neg: C.pink }, UNI = { color: C.purple, neg: C.orange };
  const name = `ML-KEM-${{ 2: 512, 3: 768, 4: 1024 }[k]}`;
  const steps = [];

  // ---------------- KeyGen ----------------
  const Y0 = 0;
  steps.push({
    title: `KeyGen 1 · Alice picks a random seed d`,
    text: `<p>Alice's computer gives 32 random bytes <b>d</b>. All of her key comes from d, so the private key can be stored as just 64 bytes (d and a second seed z).</p>
      <p>Each cube is one byte. The color shows its value.</p>`,
    detail: `d = ${hex(T.d)}`,
    add: [{ id: 'd', kind: 'bytes', data: T.d, at: [-8, Y0], name: 'd (secret seed)', cls: 'sec' }],
  });
  steps.push({
    title: 'KeyGen 2 · Hash d into two seeds: ρ (public) and σ (secret)',
    text: `<p>A hash function G (SHA3-512 in the standard; SHA-512 here) turns d into 64 bytes. The first 32 are <b>ρ</b> (rho), the last 32 are <b>σ</b> (sigma).</p>
      <p>ρ will be <b>public</b>: it makes the big matrix A. σ stays <b>secret</b>: it makes the small vectors s and e.</p>`,
    detail: `(ρ, σ) = G(d ‖ k)   with k = ${k}\nρ = ${hex(T.rho)}\nσ = ${hex(T.sigma)}`,
    add: [
      { id: 'rho', kind: 'bytes', data: T.rho, at: [8, Y0 + 1.6], name: 'ρ (public seed)', cls: 'pub' },
      { id: 'sigma', kind: 'bytes', data: T.sigma, at: [8, Y0 - 1.6], name: 'σ (secret seed)', cls: 'sec' },
      { kind: 'arrow', from: [-2.4, Y0], to: [2.4, Y0], text: 'G = hash' },
    ],
    use: ['d'],
  });
  const Y1 = Y0 - 6 - vH / 2;
  const kg = row([
    { id: 'A', kind: 'mat', data: T.A, opt: UNI, w: mW, name: `A (${k}×${k} polynomials, public)`, cls: 'pub' },
    op('op1', '·'),
    { id: 's', kind: 'vec', data: T.s, opt: SMALL, w: TILE, name: 's (secret)', cls: 'sec' },
    op('op2', '+'),
    { id: 'e', kind: 'vec', data: T.e, opt: SMALL, w: TILE, name: 'e (error)', cls: 'sec' },
    op('op3', '='),
    { id: 't', kind: 'vec', data: T.t, opt: UNI, w: TILE, name: 't (public)', cls: 'pub' },
  ], Y1);
  const rej = T.rej.slice(0, 6).map((r) => `${r.second ? '         ' : `bytes ${r.bytes.map((b) => b.toString(16).padStart(2, '0')).join(' ')} →`} ${String(r.d).padStart(4)}  ${r.ok ? '✓ keep (< 3329)' : '✗ too big, skip'}`).join('\n');
  steps.push({
    title: 'KeyGen 3 · Grow the matrix A from ρ',
    text: `<p>A is a ${k}×${k} grid. Each cell is a <b>polynomial with 256 coefficients</b>, each a number from 0 to 3328. So A holds ${k * k * 256} numbers.</p>
      <p>Each tile shows one polynomial. Its 256 bars are its 256 coefficients. <b>Tall bars = big numbers.</b> A looks like random noise. That is correct: A must be <b>uniformly random</b>.</p>
      <p>How: a stream of bytes comes from ρ (SHAKE-128 in the standard). Each 3 bytes give two 12-bit numbers (0…4095). Numbers below 3329 are kept, the others are skipped. This is <b>rejection sampling</b>; it makes every value 0…3328 equally likely.</p>
      <p>Anyone with ρ can make the same A. That is why A costs only 32 bytes in the public key.</p>`,
    detail: `First numbers for A[0][0]:\n${rej}\nA[0][0] = ${first(T.A[0][0], 8, false)}`,
    add: [kg[0]], frame: ['A'],
  });
  const cb = T.cbd.map((c, i) => `coefficient ${i}: bits (${c.xs.join(',')}) − bits (${c.ys.join(',')}) = ${c.xs.reduce((a, b) => a + b, 0)} − ${c.ys.reduce((a, b) => a + b, 0)} = ${c.v}`).join('\n');
  steps.push({
    title: 'KeyGen 4 · Pick the small secret s from σ',
    text: `<p>s is a column of ${k} polynomials. Its coefficients are <b>small</b>: only −${p.eta1} … ${p.eta1}. Compare the low bars with the tall bars of A.</p>
      <p>How (centered binomial distribution, CBD): take ${2 * p.eta1} random bits from a stream made from σ. Add the first ${p.eta1}, add the last ${p.eta1}, and subtract. Values near 0 are the most likely.</p>
      <p>Teal = positive, pink = negative.</p>`,
    detail: `${cb}\n…\ns[0] = ${first(T.s[0], 12)}`,
    add: [kg[1], kg[2]], use: ['A', 'sigma'], frame: ['A', 's'],
  });
  steps.push({
    title: 'KeyGen 5 · Pick the small error e from σ',
    text: `<p>e is made in the same way as s, from the next part of the σ stream. It is also small.</p>
      <p>e is the “noise” that makes LWE hard. Without it, anyone could solve A·s = t for s with linear algebra.</p>`,
    detail: `e[0] = ${first(T.e[0], 12)}`,
    add: [kg[3], kg[4]], frame: ['A', 's', 'e'],
  });
  steps.push({
    title: 'KeyGen 6 · Compute t = A·s + e',
    text: `<p>Multiply the matrix A by the vector s (each product is a polynomial product in R<sub>q</sub>, where x²⁵⁶ = −1), and add e.</p>
      <p>Look at the result: t has <b>tall random bars</b> again. The small s is now mixed into big random numbers, and the noise e hides the exact relation. This is a Module-LWE sample: <b>t does not show s</b>.</p>`,
    detail: `(A·s)[0] = ${first(T.As[0])}\n   + e[0] = ${first(T.e[0])}\n   = t[0] = ${first(T.t[0])}   (shown centered: −1664 … 1664)`,
    add: [kg[5], kg[6]], use: ['A', 's', 'e', 'op1', 'op2'], frame: ['A', 't'],
  });
  const Yk = Y1 - vH / 2 - 4;
  steps.push({
    title: 'KeyGen 7 · Pack the keys',
    text: `<p><b>Public key ek</b> = t (12 bits per coefficient: ${k}·256·12/8 = ${k * 384} bytes) + ρ (32 bytes) = <b>${T.ek.length} bytes</b>. Alice publishes it.</p>
      <p><b>Private key dk</b> = s, a copy of ek, H(ek) and a random z for implicit rejection = <b>${T.dk.length} bytes</b>.</p>
      <p>Note: ek holds ρ, not A. Bob grows the same A from ρ himself.</p>`,
    detail: `ek = ${hex(T.ek, 24)}… (${T.ek.length} B)\ndk = ${hex(T.dk, 24)}… (${T.dk.length} B)`,
    add: [
      { id: 'ek', kind: 'bytes', data: T.ek, at: [-6, Yk], name: `ek: ${T.ek.length} bytes (1 cube = 32 B)`, cls: 'pub' },
      { id: 'dk', kind: 'bytes', data: T.dk, at: [10, Yk], name: `dk: ${T.dk.length} bytes`, cls: 'sec' },
    ],
    use: ['t', 'rho', 's'],
  });

  // ---------------- Encaps ----------------
  const YE = Yk - 8;
  steps.push({
    title: 'Encaps 1 · Bob picks a random message m',
    text: `<p>Bob has Alice's ek. He picks 32 random bytes <b>m</b> (256 bits). m is not the final key; it is the “seed” that he will send to Alice under encryption.</p>`,
    detail: `m = ${hex(T.m)}`,
    add: [{ id: 'm', kind: 'bytes', data: T.m, at: [-8, YE], name: 'm (Bob’s secret)', cls: 'sec' }],
    use: ['ek'],
  });
  steps.push({
    title: 'Encaps 2 · Hash m into the shared key K and the randomness r',
    text: `<p>(K, r) = G(m ‖ H(ek)). <b>K</b> is the 32-byte shared key that Bob will use. <b>r</b> is a seed for all the random choices of the encryption.</p>
      <p>Because r comes from m, the encryption is <b>repeatable</b>: anyone who knows m and ek gets the same ciphertext. Alice uses this in the last step to check the ciphertext.</p>`,
    detail: `H(ek) = ${hex(T.h)}\nK = ${hex(T.K)}\nr = ${hex(T.r)}`,
    add: [
      { id: 'K', kind: 'bytes', data: T.K, at: [8, YE + 1.6], name: 'K (shared key)', cls: 'sec' },
      { id: 'r', kind: 'bytes', data: T.r, at: [8, YE - 1.6], name: 'r (randomness seed)', cls: 'sec' },
      { kind: 'arrow', from: [-2.4, YE], to: [2.4, YE], text: 'G = hash' },
    ],
    use: ['m'],
  });
  const Y2 = YE - 6 - vH / 2;
  const en = row([
    { id: 'AT', kind: 'mat', data: transpose(T.A), opt: UNI, w: mW, name: 'Aᵀ (from ρ in ek)', cls: 'pub' },
    op('op4', '·'),
    { id: 'y', kind: 'vec', data: T.y, opt: SMALL, w: TILE, name: 'y (Bob’s small secret)', cls: 'sec' },
    op('op5', '+'),
    { id: 'e1', kind: 'vec', data: T.e1, opt: SMALL, w: TILE, name: 'e₁', cls: 'sec' },
    op('op6', '='),
    { id: 'u', kind: 'vec', data: T.u, opt: UNI, w: TILE, name: 'u (sent)', cls: 'pub' },
  ], Y2);
  steps.push({
    title: 'Encaps 3 · Bob picks his own small vectors y, e₁, e₂ from r',
    text: `<p>Bob grows Aᵀ (A transposed) from ρ. From r he makes small vectors with CBD, as Alice did: <b>y</b> (his secret, like her s), <b>e₁</b> and <b>e₂</b> (errors).</p>`,
    detail: `y[0]  = ${first(T.y[0], 12)}\ne₁[0] = ${first(T.e1[0], 12)}\ne₂    = ${first(T.e2, 12)}`,
    add: [en[0], en[1], en[2], en[3], en[4]], use: ['r'], frame: ['AT', 'y', 'e1'],
  });
  steps.push({
    title: 'Encaps 4 · Compute u = Aᵀ·y + e₁',
    text: `<p>This is Bob's own LWE sample: it hides y in the same way that t hides s. Tall random bars again.</p>
      <p>u is the first part of the ciphertext.</p>`,
    detail: `u[0] = ${first(T.u[0])}`,
    add: [en[5], en[6]], use: ['AT', 'y', 'e1', 'op4', 'op5'], frame: ['AT', 'u'],
  });
  const Y3 = Y2 - vH - 6;
  const vrow = row([
    { id: 'tT', kind: 'mat', data: [T.t], opt: UNI, w: mW, name: 'tᵀ (from ek)', cls: 'pub' },
    op('op7', '·'), { id: 'y2', kind: 'vec', data: T.y, opt: SMALL, w: TILE, name: 'y' },
    op('op8', '+'), { id: 'e2', kind: 'poly', data: T.e2, opt: SMALL, w: TILE, name: 'e₂' },
    op('op9', '+'), { id: 'mu', kind: 'poly', data: T.mu, opt: { centered: false, max: 1665, color: C.babai }, w: TILE, name: 'μ = m as 0 / 1665' },
    op('op10', '='), { id: 'v', kind: 'poly', data: T.v, opt: UNI, w: TILE, name: 'v (sent)', cls: 'pub' },
  ], Y3);
  steps.push({
    title: 'Encaps 5 · Turn the 256 bits of m into a polynomial μ',
    text: `<p>Each bit of m becomes one coefficient: bit 0 → 0, bit 1 → 1665 (≈ q/2, half a turn of the ring in chapter 5). The yellow tile shows it: tall bar = bit 1, flat = bit 0.</p>`,
    detail: `m bits:  ${bitsOf(T.m).slice(0, 16).join(' ')} …\nμ:       ${Array.from(T.mu.slice(0, 16)).join(' ')} …`,
    add: [vrow[6]], use: ['m'], frame: ['mu'],
  });
  steps.push({
    title: 'Encaps 6 · Compute v = tᵀ·y + e₂ + μ',
    text: `<p><b>tᵀ·y</b> is Bob's <b>mask</b> (chapter 5): Alice's public t combined with Bob's secret y. Adding it to μ hides the bits completely: v has tall random bars.</p>
      <p>v is the second part of the ciphertext.</p>`,
    detail: `v = ${first(T.v)}`,
    add: [vrow[0], vrow[1], vrow[2], vrow[3], vrow[4], vrow[5], vrow[7], vrow[8]], use: ['mu'], frame: ['tT', 'v'],
  });
  const Yc = Y3 - vH / 2 - 4;
  const cu = Array.from(T.u[0].slice(0, 4)).map((x, i) => `${x} → ${compress(x, p.du)} → ${T.uc[0][i]}`).join('   ');
  steps.push({
    title: 'Encaps 7 · Compress and send the ciphertext c',
    text: `<p>To save space, Bob keeps only the top bits: <b>${p.du}</b> bits for each coefficient of u, <b>${p.dv}</b> bits for v. Rounding moves each value a little. That adds a bit more noise, but saves about ${Math.round(100 * (1 - (p.du * k + p.dv) / (12 * (k + 1))))}% of the size.</p>
      <p>Ciphertext <b>c = ${T.c.length} bytes</b>. Bob keeps K as the shared key and sends c to Alice.</p>`,
    detail: `u[0] compress/decompress: ${cu} …\nc = ${hex(T.c, 24)}… (${T.c.length} B)`,
    add: [{ id: 'c', kind: 'bytes', data: T.c, at: [0, Yc], name: `c = Compress(u) ‖ Compress(v): ${T.c.length} bytes`, cls: 'pub' }],
    use: ['u', 'v'],
  });

  // ---------------- Decaps ----------------
  const Y4 = Yc - 6 - vH / 2;
  const dr = row([
    { id: 'v2', kind: 'poly', data: T.vc, opt: UNI, w: TILE, name: 'v′ (from c)' },
    op('op11', '−'), { id: 'sT', kind: 'mat', data: [T.s], opt: SMALL, w: mW, name: 'sᵀ (Alice’s secret)', cls: 'sec' },
    op('op12', '·'), { id: 'u2', kind: 'vec', data: T.uc, opt: UNI, w: TILE, name: 'u′ (from c)' },
    op('op13', '='), { id: 'w', kind: 'poly', data: T.w, opt: { colorBy: (c) => (Math.abs(c) > Q / 4 ? C.babai : C.teal) }, w: TILE, name: 'w (teal ≈ 0, yellow ≈ q/2)' },
  ], Y4);
  const wl = Array.from(T.w.slice(0, 8)).map((x, i) => `${centered(x, Q)}→${(T.m2[i >> 3] >> (i & 7)) & 1}`).join('  ');
  steps.push({
    title: 'Decaps 1 · Alice computes w = v′ − sᵀ·u′',
    text: `<p><b>sᵀ·u′</b> is Alice's mask: her secret s combined with Bob's public u. It is almost equal to Bob's mask tᵀ·y, so the subtraction removes it.</p>
      <p>Look at w: each bar is now either <b>short</b> (near 0 → bit 0) or <b>tall</b> (near ±1665 → bit 1). The pattern of μ is back, plus a little noise.</p>`,
    detail: `w (centered) → bit:  ${wl} …`,
    add: dr, use: ['c'], frame: ['v2', 'w'],
  });
  const m2 = bitsOf(T.m2), m1 = bitsOf(T.m), same = m2.filter((b, i) => b === m1[i]).length;
  steps.push({
    title: 'Decaps 2 · Round each coefficient to a bit: m′',
    text: `<p>Each coefficient of w that is nearer to 0 than to q/2 gives bit 0, the others give 1 (the green and red halves of the ring in chapter 5).</p>
      <p><b>${same} of 256</b> bits match Bob's m. ${same === 256 ? 'Alice has m.' : 'Some bits are wrong!'}</p>`,
    detail: `m′ = ${hex(T.m2)}\nm  = ${hex(T.m)}`,
    add: [{ id: 'm2', kind: 'poly', data: m2, opt: { centered: false, max: 1, color: C.babai }, at: [dr[6].at[0] + TILE + 2, Y4], name: 'm′ (bits)' }],
    use: ['w'], frame: ['w', 'm2'],
  });
  const Yf = Y4 - vH / 2 - 5;
  steps.push({
    title: 'Decaps 3 · Check by encrypting again (Fujisaki–Okamoto)',
    text: `<p>Alice computes (K′, r′) = G(m′ ‖ H(ek)) and <b>encrypts m′ again</b> with r′, exactly as Bob did. If c′ = c, the ciphertext is honest, and she outputs K′.</p>
      <p>If c′ ≠ c (an attacker changed c), she outputs a random-looking key made from z instead (<b>implicit rejection</b>). Then an attacker learns nothing from her reaction. This stops chosen-ciphertext attacks.</p>
      <p>Result: <b>${T.ok ? 'c′ = c, so K′ = K. Alice and Bob now share the same 32-byte key.' : 'c′ ≠ c: rejected.'}</b></p>`,
    detail: `K′ = ${hex(T.K2)}\nK  = ${hex(T.K)}\n${T.ok ? 'equal ✓' : 'different ✗'}`,
    add: [{ id: 'K2', kind: 'bytes', data: T.K2, at: [0, Yf], name: 'K′ = K (shared key)', cls: 'pub' }],
    use: ['m2', 'c'],
  });
  steps.forEach((s, i) => { s.title = `${name} · ${s.title}`; s.i = i; });
  return steps;
}
