// The ML-DSA KeyGen / Sign / Verify steps for the step-by-step view.
// R = { kp, msg, sign, verify, log } from mldsaKeyGen / mldsaSign / mldsaVerify.
import { S, GAP, T as TILE, row, op } from '../pipeline.js';
import { C } from '../stage.js';
import { hex, centered, DSA, polyMul } from '../math.js';

const Q = DSA.q;
const first = (p, n = 8, c = true) => Array.from(p.slice(0, n), (x) => (c ? centered(x, Q) : x)).join(', ') + ', …';

export function dsaSteps(R) {
  const { kp, msg, sign, verify, log } = R;
  const { A, s1, s2, t } = kp.sk, V = sign.view;
  const k = DSA.k, l = DSA.l, vH = k * S - GAP, mW = l * S - GAP;
  const UNI = { q: Q, color: C.purple, neg: C.orange };
  const SMALL = { q: Q, color: C.teal, neg: C.pink };
  const MID = { q: Q, color: C.b2, neg: C.orange };
  const W1 = { q: Q, centered: false, max: 43, color: C.babai };
  const steps = [];

  // ---------------- KeyGen ----------------
  const Y1 = 0;
  const kg = row([
    { id: 'A', kind: 'mat', data: A, opt: UNI, w: mW, name: 'A (4×4 polynomials, public)', cls: 'pub' },
    op('o1', '·'), { id: 's1', kind: 'vec', data: s1, opt: SMALL, w: TILE, name: 's₁ (secret)', cls: 'sec' },
    op('o2', '+'), { id: 's2', kind: 'vec', data: s2, opt: SMALL, w: TILE, name: 's₂ (secret)', cls: 'sec' },
    op('o3', '='), { id: 't', kind: 'vec', data: t, opt: UNI, w: TILE, name: 't (public)', cls: 'pub' },
  ], Y1);
  steps.push({
    title: 'KeyGen 1 · The public matrix A',
    text: `<p>A is a 4×4 grid of polynomials. Each has 256 coefficients, uniform in 0 … q−1 with q = ${Q} (about 2²³). Tall random bars.</p>
      <p>In the standard, A is grown from a 32-byte public seed ρ by rejection sampling, as in ML-KEM. This teaching copy simply picks random numbers.</p>`,
    detail: `A[0][0] = ${first(A[0][0], 8, false)}`,
    add: [kg[0]], frame: ['A'],
  });
  steps.push({
    title: 'KeyGen 2 · The short secrets s₁ and s₂',
    text: `<p>s₁ (4 polynomials) and s₂ (4 polynomials) have coefficients in −2 … 2 only. Low bars. These are the signing key.</p>`,
    detail: `s₁[0] = ${first(s1[0], 14)}\ns₂[0] = ${first(s2[0], 14)}`,
    add: [kg[1], kg[2], kg[3], kg[4]], frame: ['A', 's1', 's2'],
  });
  steps.push({
    title: 'KeyGen 3 · The public key t = A·s₁ + s₂',
    text: `<p>Same idea as ML-KEM: the short s₁ mixed by A, plus the short s₂ as noise. t looks random, so it does not show s₁. This is a Module-LWE sample.</p>
      <p><b>Public key</b> = (ρ, t). <b>Private key</b> = s₁, s₂ (and t). The real standard also splits t into t₁ (public) and t₀ to make the key smaller; this copy skips that.</p>`,
    detail: `t[0] = ${first(t[0])}`,
    add: [kg[5], kg[6]], use: ['A', 's1', 's2', 'o1', 'o2'], frame: ['A', 't'],
  });

  // ---------------- Sign ----------------
  const YS = Y1 - vH / 2 - 5;
  steps.push({
    title: 'Sign 1 · Hash the message: μ',
    text: `<p>Alice wants to sign the message <b>“${msg}”</b>. She hashes it together with her public key into 64 bytes μ (SHAKE-256 in the standard, SHA-512 here).</p>
      <p>Mixing in the public key makes a signature valid for this key only.</p>`,
    detail: `μ = H(pk ‖ "${msg}")\n  = ${hex(sign.mu)}`,
    add: [{ id: 'mu', kind: 'bytes', data: sign.mu, at: [0, YS], name: 'μ = H(public key ‖ message)' }],
  });
  const Y2 = YS - 5 - vH / 2;
  const sr = row([
    { id: 'A2', kind: 'mat', data: A, opt: UNI, w: mW, name: 'A' },
    op('o4', '·'), { id: 'y', kind: 'vec', data: V.y, opt: MID, w: TILE, name: 'y (random mask)', cls: 'sec' },
    op('o5', '='), { id: 'w', kind: 'vec', data: V.w, opt: UNI, w: TILE, name: 'w' },
    op('o6', '→'), { id: 'w1', kind: 'vec', data: V.w1, opt: W1, w: TILE, name: 'w₁ = HighBits(w)', cls: 'pub' },
  ], Y2);
  steps.push({
    title: 'Sign 2 · Pick a random mask y',
    text: `<p>y is 4 polynomials with coefficients in (−2¹⁷, 2¹⁷]. That is <b>medium size</b>: much larger than s₁ (≤ 2), much smaller than q (≈ 2²³). Compare the blue bars with the teal bars of s₁ and the purple bars of A.</p>
      <p>y is new for every attempt and is never shown. Its job: hide s₁ inside the signature, like a one-time pad.</p>`,
    detail: `y[0] = ${first(V.y[0])}\n(this is attempt ${sign.attempts}; the earlier attempts used other y values)`,
    add: [sr[2]], use: ['s1'], frame: ['y', 's1'],
  });
  steps.push({
    title: 'Sign 3 · Commitment: w = A·y, and its high bits w₁',
    text: `<p>w = A·y looks uniformly random (tall bars). Alice keeps only the <b>high bits</b> w₁: she cuts the range 0 … q−1 into 44 buckets of width 2γ₂ = ${2 * DSA.gamma2}, and w₁ says which bucket each coefficient is in (0 … 43).</p>
      <p>Why only the high bits? The verifier cannot compute w exactly (it lacks s₂), but it can compute something very close to w. The bucket number is the same for both, except near a bucket edge.</p>`,
    detail: `w[0]  = ${first(V.w[0], 6, false)}\nw₁[0] = ${first(V.w1[0], 12, false)}\n(each w₁ = ⌊(w + γ₂) / 2γ₂⌋ roughly)`,
    add: [sr[0], sr[1], sr[3], sr[4], sr[5], sr[6]], use: ['y'], frame: ['A2', 'w1'],
  });
  const Y3 = Y2 - vH / 2 - 6 - TILE / 2;
  steps.push({
    title: 'Sign 4 · The challenge c = SampleInBall(H(μ ‖ w₁))',
    text: `<p>Alice hashes μ and w₁ into 32 bytes c̃, and turns c̃ into a polynomial <b>c</b> with exactly <b>${DSA.tau}</b> coefficients equal to +1 or −1. All other ${256 - DSA.tau} coefficients are 0. See the ${DSA.tau} spikes on the tile.</p>
      <p>This is the <b>Fiat–Shamir</b> trick: in an interactive proof, a verifier asks a random question after it sees the commitment. Here the hash plays the verifier. Alice cannot choose c, because c depends on w₁.</p>`,
    detail: `c̃ = ${hex(V.ctilde)}\nnonzero positions of c: ${Array.from(V.c).map((x, i) => (x ? `${i}:${centered(x, Q) > 0 ? '+' : '−'}` : '')).filter(Boolean).slice(0, 14).join(' ')} …`,
    add: [{ id: 'c', kind: 'poly', data: V.c, opt: { q: Q, max: 1, colorBy: (x) => (x > 0 ? C.babai : x < 0 ? C.pink : 0x334155) }, at: [0, Y3], name: `c (${DSA.tau} entries ±1)` }],
    use: ['mu', 'w1'], frame: ['c', 'w1'],
  });
  const Y4 = Y3 - TILE / 2 - 6 - vH / 2;
  const zr = row([
    { id: 'y2', kind: 'vec', data: V.y, opt: MID, w: TILE, name: 'y' },
    op('o7', '+'), { id: 'cs1', kind: 'vec', data: V.cs1, opt: SMALL, w: TILE, name: 'c·s₁ (≤ β = 78)', cls: 'sec' },
    op('o8', '='), { id: 'z', kind: 'vec', data: V.z, opt: MID, w: TILE, name: 'z (signature)', cls: 'pub' },
  ], Y4);
  const cs1max = Math.max(...V.cs1.map((p) => Math.max(...Array.from(p, (x) => Math.abs(centered(x, Q))))));
  steps.push({
    title: 'Sign 5 · The response z = y + c·s₁',
    text: `<p>c·s₁ is small: each coefficient is a sum of at most ${DSA.tau} values of ±2, so at most β = ${DSA.beta} (here max ${cs1max}). Adding it to the much larger y hardly changes the picture: <b>z looks like y</b>.</p>
      <p>That is how y hides s₁: z gives no direct view of the secret. But near the edges of y's range, z can leak (chapter picture: “Rejection cloud”). The next step fixes that.</p>`,
    detail: `c·s₁[0] = ${first(V.cs1[0], 10)}\ny[0]    = ${first(V.y[0], 5)}\nz[0]    = ${first(V.z[0], 5)}`,
    add: zr, use: ['c', 's1'], frame: ['y2', 'z'],
  });
  const lg = log.map((a) => a.rejected ? `attempt ${a.attempt}: ✗ ${a.rejected}  (‖z‖∞ = ${a.zNorm}, limit ${a.zBound}; low bits ${a.r0Norm}, limit ${a.r0Bound})` : `attempt ${a.attempt}: ✓ accepted  (‖z‖∞ = ${a.zNorm} < ${a.zBound}; low bits ${a.r0Norm} < ${a.r0Bound})`).join('\n');
  const Y5 = Y4 - vH / 2 - 4;
  steps.push({
    title: 'Sign 6 · Check, and start again if needed (“aborts”)',
    text: `<p>Alice <b>rejects</b> the attempt and starts again from Sign 2 with a new y if:</p>
      <ul><li>any coefficient of z is ≥ γ₁ − β = ${DSA.gamma1 - DSA.beta}. Such a z could show which way c·s₁ pushed y.</li>
      <li>the low bits of w − c·s₂ are too near a bucket edge. Then the verifier could get a different w₁.</li></ul>
      <p>This time it took <b>${sign.attempts}</b> attempt(s). On average ML-DSA-44 needs about 4. The signature is <b>(c̃, z)</b>: 2420 bytes in the real standard (z packed in 18 bits per coefficient, plus a hint).</p>`,
    detail: lg,
    add: [{ id: 'sig', kind: 'bytes', data: new Uint8Array(2420).map((_, i) => (i < 32 ? V.ctilde[i] : Number(V.z[(i >> 8) & 3][i & 255]) & 255)), at: [0, Y5], name: 'signature (c̃, z): 2420 bytes in FIPS 204', cls: 'pub' }],
    use: ['z'],
  });

  // ---------------- Verify ----------------
  const Y6 = Y5 - 5 - vH / 2;
  const vr = row([
    { id: 'A3', kind: 'mat', data: A, opt: UNI, w: mW, name: 'A' },
    op('o9', '·'), { id: 'z2', kind: 'vec', data: V.z, opt: MID, w: TILE, name: 'z' },
    op('o10', '−'), { id: 'ct', kind: 'vec', data: t.map((p) => polyMul(verify.view.c, p, Q)), opt: UNI, w: TILE, name: 'c·t' },
    op('o11', '='), { id: 'wp', kind: 'vec', data: verify.view.wp, opt: UNI, w: TILE, name: 'w′' },
  ], Y6);
  steps.push({
    title: 'Verify 1 · Bob computes w′ = A·z − c·t',
    text: `<p>Bob has the public key (A, t), the message and the signature (c̃, z). He rebuilds c from c̃ and computes w′ = A·z − c·t.</p>
      <p>Why does this work? Put in z = y + c·s₁ and t = A·s₁ + s₂:</p>
      <p><code>A·z − c·t = A·y + c·A·s₁ − c·A·s₁ − c·s₂ = w − c·s₂</code></p>
      <p>The secret parts cancel. w′ differs from Alice's w only by the small c·s₂.</p>`,
    detail: `w′[0] = ${first(verify.view.wp[0], 6, false)}\nw[0]  = ${first(V.w[0], 6, false)}   (close, not equal)`,
    add: vr, use: ['sig'], frame: ['A3', 'wp'],
  });
  const w1p = verify.view.w1;
  let same = 0; w1p.forEach((p, i) => p.forEach((x, j) => { if (x === V.w1[i][j]) same++; }));
  const Y7 = Y6 - vH / 2 - 6 - vH / 2;
  steps.push({
    title: 'Verify 2 · Compare the high bits, and hash again',
    text: `<p>Bob takes HighBits(w′). Because c·s₂ is small and Alice's check kept w away from the bucket edges, the result equals Alice's w₁: <b>${same} of ${k * 256}</b> coefficients match.</p>
      <p>Bob computes H(μ ‖ w₁′) and compares it with c̃. ${verify.ok ? '<b class="ok">They match: the signature is valid.</b>' : '<b class="bad">They differ: the signature is not valid.</b>'}</p>
      <p>A forger without s₁ cannot make a short z that passes this check: that would mean solving a short-vector problem (Module-SIS) in a lattice.</p>`,
    detail: `H(μ ‖ w₁′) = ${hex(verify.view.ct2)}\nc̃          = ${hex(V.ctilde)}\n${verify.ok ? 'equal ✓' : 'different ✗'}`,
    add: [
      { id: 'w1p', kind: 'vec', data: w1p, opt: W1, at: [-5, Y7], name: 'w₁′ (Bob)' },
      { id: 'w1c', kind: 'vec', data: V.w1, opt: W1, at: [5, Y7], name: 'w₁ (Alice)' },
    ],
    use: ['wp'], frame: ['w1p', 'w1c', 'wp'],
  });
  steps.forEach((s) => { s.title = `ML-DSA-44 · ${s.title}`; });
  return steps;
}
