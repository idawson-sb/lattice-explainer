// Shared math for the explainer: modular arithmetic, polynomial rings,
// samplers, 2D lattice tools (LLL, Babai), a toy ML-KEM and a toy ML-DSA.
//
// IMPORTANT: This code is for teaching. It is NOT constant time and it is NOT
// FIPS 203 / FIPS 204 conformant. It uses SHA-2 from WebCrypto where the
// standards use SHA-3 / SHAKE, and it multiplies polynomials without the NTT.
// The ring, the parameters, the noise, the compression and the sizes are real.

export const mod = (a, q) => { const r = a % q; return r < 0 ? r + q : r; };
export const centered = (a, q) => { const r = mod(a, q); return r > q / 2 ? r - q : r; };

// ---------- randomness ----------
export function randomBytes(n) {
  const b = new Uint8Array(n);
  for (let i = 0; i < n; i += 65536) crypto.getRandomValues(b.subarray(i, Math.min(n, i + 65536)));
  return b;
}
const u32 = new Uint32Array(1);
export function randInt(n) { // uniform in [0, n)
  const lim = Math.floor(0x100000000 / n) * n;
  for (;;) { crypto.getRandomValues(u32); if (u32[0] < lim) return u32[0] % n; }
}
export function randRange(lo, hi) { return lo + randInt(hi - lo + 1); } // inclusive
export function gaussian(sigma) {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  v = Math.random();
  return sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
// Centered binomial distribution: sum of eta coin flips minus sum of eta coin flips.
export function cbd(eta) {
  let s = 0;
  for (let i = 0; i < eta; i++) s += randInt(2) - randInt(2);
  return s;
}

// ---------- hashing (async, WebCrypto) ----------
export const concat = (...arrs) => {
  const n = arrs.reduce((a, b) => a + b.length, 0);
  const out = new Uint8Array(n); let o = 0;
  for (const a of arrs) { out.set(a, o); o += a.length; }
  return out;
};
export const utf8 = (s) => new TextEncoder().encode(s);
export async function sha256(b) { return new Uint8Array(await crypto.subtle.digest('SHA-256', b)); }
export async function sha512(b) { return new Uint8Array(await crypto.subtle.digest('SHA-512', b)); }
// Counter-mode expansion of a seed: stands in for SHAKE128/SHAKE256 (XOF).
export async function expand(seed, label, n) {
  const out = new Uint8Array(n);
  const lab = typeof label === 'string' ? utf8(label) : label;
  const ctr = new Uint8Array(4);
  const jobs = [];
  for (let i = 0; i * 64 < n; i++) {
    ctr[0] = i & 255; ctr[1] = (i >> 8) & 255; ctr[2] = (i >> 16) & 255;
    jobs.push(sha512(concat(seed, lab, ctr)));
  }
  const blocks = await Promise.all(jobs);
  blocks.forEach((b, i) => out.set(b.subarray(0, Math.min(64, n - i * 64)), i * 64));
  return out;
}
export const hex = (b, max = Infinity) => {
  let s = ''; const n = Math.min(b.length, max);
  for (let i = 0; i < n; i++) s += b[i].toString(16).padStart(2, '0');
  return n < b.length ? s + '…' : s;
};
export const bytesEqual = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// ---------- polynomials in Z_q[X]/(X^n + 1) ----------
export function polyMul(a, b, q) {
  const n = a.length, acc = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const ai = a[i]; if (ai === 0) continue;
    for (let j = 0; j < n; j++) {
      const p = (ai * b[j]) % q, k = i + j;
      if (k < n) acc[k] += p; else acc[k - n] -= p; // X^n = -1 (negacyclic)
    }
  }
  const r = new Int32Array(n);
  for (let i = 0; i < n; i++) r[i] = mod(acc[i], q);
  return r;
}
export const polyAdd = (a, b, q) => a.map((x, i) => mod(x + b[i], q));
export const polySub = (a, b, q) => a.map((x, i) => mod(x - b[i], q));
export const polyZero = (n) => new Int32Array(n);
// A (rows × cols matrix of polys) times v (vector of polys)
export function matVec(A, v, q, transpose = false) {
  const rows = transpose ? A[0].length : A.length, cols = v.length, n = v[0].length;
  const out = [];
  for (let i = 0; i < rows; i++) {
    let acc = polyZero(n);
    for (let j = 0; j < cols; j++) acc = polyAdd(acc, polyMul(transpose ? A[j][i] : A[i][j], v[j], q), q);
    out.push(acc);
  }
  return out;
}
export function dot(u, v, q) {
  let acc = polyZero(u[0].length);
  for (let i = 0; i < u.length; i++) acc = polyAdd(acc, polyMul(u[i], v[i], q), q);
  return acc;
}
export const infNorm = (vec, q) => {
  let m = 0;
  for (const p of vec) for (const c of p) m = Math.max(m, Math.abs(centered(c, q)));
  return m;
};

// ---------- bit packing (FIPS 203 ByteEncode / ByteDecode) ----------
export function byteEncode(d, coeffs) {
  const out = new Uint8Array((coeffs.length * d) / 8);
  let bit = 0;
  for (const c of coeffs) for (let j = 0; j < d; j++, bit++) if ((c >> j) & 1) out[bit >> 3] |= 1 << (bit & 7);
  return out;
}
export function byteDecode(d, bytes, n = 256) {
  const out = new Int32Array(n);
  let bit = 0;
  for (let i = 0; i < n; i++) {
    let v = 0;
    for (let j = 0; j < d; j++, bit++) v |= ((bytes[bit >> 3] >> (bit & 7)) & 1) << j;
    out[i] = v;
  }
  return out;
}

// ======================================================================
// 2D lattice tools (paper §3.2–3.5). Basis vectors are rows: B = [b1, b2].
// ======================================================================
export const v2 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1]],
  scale: (a, k) => [a[0] * k, a[1] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1],
  len: (a) => Math.hypot(a[0], a[1]),
};
export const roundHalf = (x) => Math.round(x); // ⌊x⌉

export function gramSchmidt(B) {
  const Bs = [], mu = B.map(() => B.map(() => 0));
  for (let i = 0; i < B.length; i++) {
    let v = [...B[i]];
    for (let j = 0; j < i; j++) {
      mu[i][j] = v2.dot(B[i], Bs[j]) / v2.dot(Bs[j], Bs[j]);
      v = v2.sub(v, v2.scale(Bs[j], mu[i][j]));
    }
    Bs.push(v);
  }
  return { Bs, mu };
}

// LLL (paper Algorithm 1), recorded as a list of steps for the animation.
export function lllTrace(B0, delta = 0.75) {
  let B = B0.map((r) => [...r]);
  const steps = [{ kind: 'start', B: B.map((r) => [...r]), ...gramSchmidt(B) }];
  for (let guard = 0; guard < 200; guard++) {
    // size reduction
    for (let i = 1; i < B.length; i++) {
      for (let j = i - 1; j >= 0; j--) {
        const { mu } = gramSchmidt(B);
        const r = roundHalf(mu[i][j]);
        if (r !== 0) {
          B[i] = v2.sub(B[i], v2.scale(B[j], r));
          steps.push({ kind: 'reduce', i, j, r, muBefore: mu[i][j], B: B.map((x) => [...x]), ...gramSchmidt(B) });
        }
      }
    }
    // Lovász condition
    const { Bs, mu } = gramSchmidt(B);
    let swapped = false;
    for (let i = 0; i < B.length - 1; i++) {
      const lhs = (delta - mu[i + 1][i] ** 2) * v2.dot(Bs[i], Bs[i]);
      const rhs = v2.dot(Bs[i + 1], Bs[i + 1]);
      if (lhs > rhs) {
        [B[i], B[i + 1]] = [B[i + 1], B[i]];
        steps.push({ kind: 'swap', i, lhs, rhs, B: B.map((x) => [...x]), ...gramSchmidt(B) });
        swapped = true; break;
      }
    }
    if (!swapped) {
      const lhs = (delta - mu[1][0] ** 2) * v2.dot(Bs[0], Bs[0]);
      steps.push({ kind: 'done', lhs, rhs: v2.dot(Bs[1], Bs[1]), B: B.map((x) => [...x]), Bs, mu });
      return steps;
    }
  }
  return steps;
}

// Babai's nearest plane (paper Algorithm 2), without the reduction step,
// so that the page can show what a bad basis does.
export function babaiNearestPlane(B, t) {
  const { Bs } = gramSchmidt(B);
  let b = [...t];
  const c = new Array(B.length).fill(0);
  for (let i = B.length - 1; i >= 0; i--) {
    c[i] = roundHalf(v2.dot(b, Bs[i]) / v2.dot(Bs[i], Bs[i]));
    b = v2.sub(b, v2.scale(B[i], c[i]));
  }
  return { point: v2.sub(t, b), coeffs: c };
}
// Babai's rounding method (Menezes §2.5.3): write t in basis B, round each
// coefficient. The error t − x lies in the parallelepiped P_1/2(B).
export function babaiRound(B, t) {
  const inv = inv2(B);
  const c = [t[0] * inv[0][0] + t[1] * inv[1][0], t[0] * inv[0][1] + t[1] * inv[1][1]];
  const r = c.map(roundHalf);
  return { point: v2.add(v2.scale(B[0], r[0]), v2.scale(B[1], r[1])), coeffs: r, real: c };
}
// Exact closest vector by search (fine in 2D for a picture).
export function closestBrute(B, t, R = 12) {
  let best = null, bd = Infinity;
  const inv = inv2(B);
  const c0 = [Math.round(t[0] * inv[0][0] + t[1] * inv[1][0]), Math.round(t[0] * inv[0][1] + t[1] * inv[1][1])];
  for (let a = c0[0] - R; a <= c0[0] + R; a++) for (let b = c0[1] - R; b <= c0[1] + R; b++) {
    const p = v2.add(v2.scale(B[0], a), v2.scale(B[1], b));
    const d = v2.len(v2.sub(p, t));
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}
export function inv2(B) { // inverse of row matrix B (2×2)
  const [[a, b], [c, d]] = B, det = a * d - b * c;
  return [[d / det, -b / det], [-c / det, a / det]];
}
export const det2 = (B) => B[0][0] * B[1][1] - B[0][1] * B[1][0];

// ======================================================================
// Lindner-Peikert public-key encryption (Menezes §4.2, Algorithm 4.13).
// Encrypts one bit. Secrets and errors are uniform in [−B, B].
// ======================================================================
const small = (n, B) => Array.from({ length: n }, () => randRange(-B, B));
const matT = (A) => A[0].map((_, j) => A.map((row) => row[j]));
const mv = (A, x, q) => A.map((row) => mod(row.reduce((s, a, j) => s + a * x[j], 0), q));
const vdot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
export const roundQ = (x, q) => (Math.abs(centered(x, q)) < q / 4 ? 0 : 1); // Definition 4.12

export function lpKeyGen(q, n, B, fixed) {
  const A = fixed?.A ?? Array.from({ length: n }, () => Array.from({ length: n }, () => randInt(q)));
  const s = fixed?.s ?? small(n, B), e = fixed?.e ?? small(n, B);
  const b = mv(A, s, q).map((x, i) => mod(x + e[i], q));
  return { A, s, e, b };
}
export function lpEncrypt(q, key, m, fixed) {
  const n = key.A.length, B = fixed?.B ?? 1;
  const r = fixed?.r ?? small(n, B), e1 = fixed?.e1 ?? small(n, B), e2 = fixed?.e2 ?? randRange(-B, B);
  const u = mv(matT(key.A), r, q).map((x, i) => mod(x + e1[i], q));
  const half = Math.round(q / 2);
  const v = mod(vdot(key.b, r) + e2 + half * m, q);
  return { u, v, r, e1, e2 };
}
export function lpDecrypt(q, key, ct) {
  const w = mod(ct.v - vdot(key.s, ct.u), q);
  return { w, m: roundQ(w, q) };
}

// ======================================================================
// Toy ML-KEM (Kyber). Ring R_q = Z_q[X]/(X^256 + 1), q = 3329.
// ======================================================================
export const KYBER = {
  n: 256, q: 3329,
  sets: {
    'ML-KEM-512': { k: 2, eta1: 3, eta2: 2, du: 10, dv: 4 },
    'ML-KEM-768': { k: 3, eta1: 2, eta2: 2, du: 10, dv: 4 },
    'ML-KEM-1024': { k: 4, eta1: 2, eta2: 2, du: 11, dv: 5 },
  },
};
const KQ = KYBER.q, KN = KYBER.n;
export const compress = (x, d) => mod(Math.round((x * (1 << d)) / KQ), 1 << d);
export const decompress = (y, d) => Math.round((y * KQ) / (1 << d));

function cbdFromBytes(bytes, eta) { // FIPS 203 SamplePolyCBD
  const f = new Int32Array(KN);
  const bit = (i) => (bytes[i >> 3] >> (i & 7)) & 1;
  for (let i = 0; i < KN; i++) {
    let x = 0, y = 0;
    for (let j = 0; j < eta; j++) { x += bit(2 * i * eta + j); y += bit(2 * i * eta + eta + j); }
    f[i] = mod(x - y, KQ);
  }
  return f;
}
async function sampleUniformPoly(rho, i, j) { // rejection sampling of 12-bit values < q
  const buf = await expand(rho, new Uint8Array([j, i]), 1536);
  const a = new Int32Array(KN);
  let c = 0, p = 0;
  while (c < KN) {
    if (p + 3 > buf.length) throw new Error('sampler ran out of bytes');
    const d1 = buf[p] | ((buf[p + 1] & 15) << 8), d2 = (buf[p + 1] >> 4) | (buf[p + 2] << 4);
    p += 3;
    if (d1 < KQ) a[c++] = d1;
    if (d2 < KQ && c < KN) a[c++] = d2;
  }
  return a;
}
async function genMatrix(rho, k) {
  const A = [];
  for (let i = 0; i < k; i++) { A.push([]); for (let j = 0; j < k; j++) A[i].push(await sampleUniformPoly(rho, i, j)); }
  return A;
}
async function prfPoly(seed, N, eta) { return cbdFromBytes(await expand(seed, new Uint8Array([N]), 64 * eta), eta); }

export async function kpkeKeyGen(p, d) {
  const g = await sha512(concat(d, new Uint8Array([p.k])));
  const rho = g.slice(0, 32), sigma = g.slice(32);
  const A = await genMatrix(rho, p.k);
  let N = 0; const s = [], e = [];
  for (let i = 0; i < p.k; i++) s.push(await prfPoly(sigma, N++, p.eta1));
  for (let i = 0; i < p.k; i++) e.push(await prfPoly(sigma, N++, p.eta1));
  const As = matVec(A, s, KQ);
  const t = As.map((x, i) => polyAdd(x, e[i], KQ));
  const ek = concat(...t.map((x) => byteEncode(12, x)), rho);
  const dk = concat(...s.map((x) => byteEncode(12, x)));
  return { ek, dk, view: { A, s, e, t, rho } };
}
export async function kpkeEncrypt(p, ek, m, r) {
  const t = []; for (let i = 0; i < p.k; i++) t.push(byteDecode(12, ek.subarray(384 * i, 384 * (i + 1))));
  const rho = ek.subarray(384 * p.k);
  const A = await genMatrix(rho, p.k);
  let N = 0; const y = [], e1 = [];
  for (let i = 0; i < p.k; i++) y.push(await prfPoly(r, N++, p.eta1));
  for (let i = 0; i < p.k; i++) e1.push(await prfPoly(r, N++, p.eta2));
  const e2 = await prfPoly(r, N++, p.eta2);
  const u = matVec(A, y, KQ, true).map((x, i) => polyAdd(x, e1[i], KQ));
  const mu = new Int32Array(KN);
  for (let i = 0; i < KN; i++) mu[i] = ((m[i >> 3] >> (i & 7)) & 1) * decompress(1, 1); // bit × ⌈q/2⌋ = 1665
  const v = polyAdd(polyAdd(dot(t, y, KQ), e2, KQ), mu, KQ);
  const c1 = concat(...u.map((x) => byteEncode(p.du, x.map((c) => compress(c, p.du)))));
  const c2 = byteEncode(p.dv, v.map((c) => compress(c, p.dv)));
  return { c: concat(c1, c2), view: { y, e1, e2, u, v, mu } };
}
export function kpkeDecrypt(p, dk, c) {
  const s = []; for (let i = 0; i < p.k; i++) s.push(byteDecode(12, dk.subarray(384 * i, 384 * (i + 1))));
  const ulen = 32 * p.du;
  const u = []; for (let i = 0; i < p.k; i++) u.push(byteDecode(p.du, c.subarray(ulen * i, ulen * (i + 1))).map((x) => decompress(x, p.du)));
  const v = byteDecode(p.dv, c.subarray(ulen * p.k)).map((x) => decompress(x, p.dv));
  const w = polySub(v, dot(s, u, KQ), KQ);
  const m = new Uint8Array(32);
  for (let i = 0; i < KN; i++) if (compress(w[i], 1)) m[i >> 3] |= 1 << (i & 7);
  return { m, w };
}
// ML-KEM (FIPS 203 §7) with the Fujisaki–Okamoto transform.
// H = SHA-256 (real: SHA3-256), G = SHA-512 (real: SHA3-512), J = SHA-256 (real: SHAKE256).
export async function mlkemKeyGen(p) {
  const d = randomBytes(32), z = randomBytes(32);
  const { ek, dk: dkp, view } = await kpkeKeyGen(p, d);
  const h = await sha256(ek);
  return { ek, dk: concat(dkp, ek, h, z), view };
}
export async function mlkemEncaps(p, ek) {
  const m = randomBytes(32);
  const g = await sha512(concat(m, await sha256(ek)));
  const K = g.slice(0, 32), r = g.slice(32);
  const { c, view } = await kpkeEncrypt(p, ek, m, r);
  return { K, c, m, view };
}
export async function mlkemDecaps(p, dk, c) {
  const k384 = 384 * p.k;
  const dkp = dk.subarray(0, k384), ek = dk.subarray(k384, 2 * k384 + 32);
  const h = dk.subarray(2 * k384 + 32, 2 * k384 + 64), z = dk.subarray(2 * k384 + 64);
  const { m, w } = kpkeDecrypt(p, dkp, c);
  const g = await sha512(concat(m, h));
  const Kp = g.slice(0, 32), rp = g.slice(32);
  const Kbar = await sha256(concat(z, c));
  const { c: c2 } = await kpkeEncrypt(p, ek, m, rp);
  const ok = bytesEqual(c, c2);
  return { K: ok ? Kp : Kbar, ok, m, w };
}

// ======================================================================
// Toy ML-DSA-44 (Dilithium). q = 8380417, n = 256.
// Simplified: t is not split into t1/t0 and there is no hint vector.
// ======================================================================
export const DSA = { q: 8380417, n: 256, k: 4, l: 4, eta: 2, tau: 39, gamma1: 1 << 17, gamma2: (8380417 - 1) / 88 };
DSA.beta = DSA.tau * DSA.eta;
const DQ = DSA.q, DN = DSA.n;
export const dsaHighBits = (p) => p.map((c) => decompose(c)[0]);

export function decompose(r) { // FIPS 204 Decompose with α = 2γ2
  const a = 2 * DSA.gamma2;
  const rp = mod(r, DQ);
  let r0 = mod(rp, a); if (r0 > a / 2) r0 -= a;
  if (rp - r0 === DQ - 1) return [0, r0 - 1];
  return [(rp - r0) / a, r0];
}
// Same Decompose for any (q, α), used by the small q = 41, α = 8 picture (Fig 7.6).
export function decomposeQ(r, q, a) {
  const rp = mod(r, q);
  let r0 = mod(rp, a); if (r0 > a / 2) r0 -= a;
  if (rp - r0 === q - 1) return [0, r0 - 1];
  return [(rp - r0) / a, r0];
}
const highBits = (p) => p.map((c) => decompose(c)[0]);
const lowBits = (p) => p.map((c) => decompose(c)[1]);
const smallPoly = (eta) => Int32Array.from({ length: DN }, () => mod(randRange(-eta, eta), DQ));

async function sampleInBall(seed) { // FIPS 204 SampleInBall
  const buf = await expand(seed, 'ball', 512);
  const c = new Int32Array(DN);
  let signs = 0n; for (let i = 0; i < 8; i++) signs |= BigInt(buf[i]) << BigInt(8 * i);
  let p = 8;
  for (let i = DN - DSA.tau; i < DN; i++) {
    let j; do { j = buf[p++]; } while (j > i);
    c[i] = c[j];
    c[j] = (signs & 1n) ? DQ - 1 : 1;
    signs >>= 1n;
  }
  return c;
}
const w1Bytes = (w1) => concat(...w1.map((p) => new Uint8Array(Int32Array.from(p).buffer)));

export function mldsaKeyGen() {
  const A = Array.from({ length: DSA.k }, () => Array.from({ length: DSA.l }, () => Int32Array.from({ length: DN }, () => randInt(DQ))));
  const s1 = Array.from({ length: DSA.l }, () => smallPoly(DSA.eta));
  const s2 = Array.from({ length: DSA.k }, () => smallPoly(DSA.eta));
  const t = matVec(A, s1, DQ).map((x, i) => polyAdd(x, s2[i], DQ));
  return { pk: { A, t }, sk: { A, s1, s2, t } };
}
export async function mldsaSign(sk, msg, onAttempt = () => {}) {
  const mu = await sha512(concat(utf8('pk'), utf8(msg)));
  const g1 = DSA.gamma1, b = DSA.beta;
  for (let attempt = 1; attempt <= 100; attempt++) {
    const y = Array.from({ length: DSA.l }, () => Int32Array.from({ length: DN }, () => mod(randRange(-g1 + 1, g1), DQ)));
    const w = matVec(sk.A, y, DQ);
    const w1 = w.map(highBits);
    const ctilde = await sha256(concat(mu, w1Bytes(w1)));
    const c = await sampleInBall(ctilde);
    const cs1 = sk.s1.map((s) => polyMul(c, s, DQ));
    const z = y.map((p, i) => polyAdd(p, cs1[i], DQ));
    const zn = infNorm(z, DQ);
    const r0 = w.map((p, i) => lowBits(polySub(p, polyMul(c, sk.s2[i], DQ), DQ)));
    const r0n = Math.max(...r0.map((p) => Math.max(...p.map(Math.abs))));
    const info = { attempt, zNorm: zn, zBound: g1 - b, r0Norm: r0n, r0Bound: DSA.gamma2 - b };
    if (zn >= g1 - b) { onAttempt({ ...info, rejected: 'z too large: it could leak s1' }); continue; }
    if (r0n >= DSA.gamma2 - b) { onAttempt({ ...info, rejected: 'low bits of w − c·s2 too large: verify would see other high bits' }); continue; }
    onAttempt({ ...info, rejected: null });
    return { sig: { ctilde, z }, attempts: attempt, c, mu, view: { y, w, w1, cs1, z, c, ctilde } };
  }
  throw new Error('too many attempts');
}
export async function mldsaVerify(pk, msg, sig) {
  const mu = await sha512(concat(utf8('pk'), utf8(msg)));
  const zn = infNorm(sig.z, DQ);
  if (zn >= DSA.gamma1 - DSA.beta) return { ok: false, reason: 'z norm too large' };
  const c = await sampleInBall(sig.ctilde);
  const Az = matVec(pk.A, sig.z, DQ);
  const wp = Az.map((p, i) => polySub(p, polyMul(c, pk.t[i], DQ), DQ)); // = A·y − c·s2
  const w1 = wp.map(highBits);
  const ct2 = await sha256(concat(mu, w1Bytes(w1)));
  return { ok: bytesEqual(ct2, sig.ctilde), reason: bytesEqual(ct2, sig.ctilde) ? 'challenge matches' : 'challenge does not match', view: { Az, wp, w1, ct2, c } };
}

// ======================================================================
// TLS 1.3 key schedule pieces (RFC 8446 §7.1) for the hybrid chapter.
// ======================================================================
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', key.length ? key : new Uint8Array(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}
export const hkdfExtract = (salt, ikm) => hmac(salt, ikm);
export async function hkdfExpandLabel(secret, label, context, len) {
  const full = utf8('tls13 ' + label);
  const info = concat(new Uint8Array([len >> 8, len & 255, full.length]), full, new Uint8Array([context.length]), context);
  const out = new Uint8Array(len); let prev = new Uint8Array(0);
  for (let i = 0, o = 0; o < len; i++) {
    prev = await hmac(secret, concat(prev, info, new Uint8Array([i + 1])));
    out.set(prev.subarray(0, Math.min(32, len - o)), o); o += 32;
  }
  return out;
}
export async function tlsHandshakeSecret(sharedSecret) {
  const early = await hkdfExtract(new Uint8Array(32), new Uint8Array(32));
  const derived = await hkdfExpandLabel(early, 'derived', await sha256(new Uint8Array(0)), 32);
  return hkdfExtract(derived, sharedSecret);
}

// ======================================================================
// Full ML-KEM trace for the step-by-step view. Same math as above, but
// it keeps every intermediate value, plus small examples of the samplers.
// ======================================================================
export async function mlkemTrace(p, opts = {}) {
  const T = { p };
  T.d = randomBytes(32); T.z = randomBytes(32);
  const g = await sha512(concat(T.d, new Uint8Array([p.k])));
  T.rho = g.slice(0, 32); T.sigma = g.slice(32);
  T.A = await genMatrix(T.rho, p.k);
  // Rejection sampling, first candidates for A[0][0].
  const buf = await expand(T.rho, new Uint8Array([0, 0]), 1536);
  T.rej = [];
  for (let q = 0; T.rej.length < 8; q += 3) {
    const b0 = buf[q], b1 = buf[q + 1], b2 = buf[q + 2];
    T.rej.push({ bytes: [b0, b1, b2], d: b0 | ((b1 & 15) << 8), ok: (b0 | ((b1 & 15) << 8)) < KQ });
    T.rej.push({ bytes: [b0, b1, b2], d: (b1 >> 4) | (b2 << 4), ok: ((b1 >> 4) | (b2 << 4)) < KQ, second: true });
  }
  let N = 0; T.s = []; T.e = [];
  const prfBytes = await expand(T.sigma, new Uint8Array([0]), 64 * p.eta1);
  T.cbd = []; // first 4 coefficients of s[0]
  for (let i = 0; i < 4; i++) {
    const bit = (j) => (prfBytes[j >> 3] >> (j & 7)) & 1;
    const xs = [], ys = [];
    for (let j = 0; j < p.eta1; j++) { xs.push(bit(2 * i * p.eta1 + j)); ys.push(bit(2 * i * p.eta1 + p.eta1 + j)); }
    T.cbd.push({ xs, ys, v: xs.reduce((a, b) => a + b, 0) - ys.reduce((a, b) => a + b, 0) });
  }
  for (let i = 0; i < p.k; i++) T.s.push(await prfPoly(T.sigma, N++, p.eta1));
  for (let i = 0; i < p.k; i++) T.e.push(await prfPoly(T.sigma, N++, p.eta1));
  T.As = matVec(T.A, T.s, KQ);
  T.t = T.As.map((x, i) => polyAdd(x, T.e[i], KQ));
  T.ek = concat(...T.t.map((x) => byteEncode(12, x)), T.rho);
  T.h = await sha256(T.ek);
  T.dk = concat(...T.s.map((x) => byteEncode(12, x)), T.ek, T.h, T.z);
  // Encaps
  T.m = randomBytes(32);
  const g2 = await sha512(concat(T.m, T.h));
  T.K = g2.slice(0, 32); T.r = g2.slice(32);
  const enc = await kpkeEncrypt(p, T.ek, T.m, T.r);
  Object.assign(T, { y: enc.view.y, e1: enc.view.e1, e2: enc.view.e2, u: enc.view.u, v: enc.view.v, mu: enc.view.mu, c: enc.c });
  T.uc = T.u.map((x) => x.map((c) => decompress(compress(c, p.du), p.du)));
  T.vc = T.v.map((c) => decompress(compress(c, p.dv), p.dv));
  // Decaps
  const cDec = opts.tamper ? (() => { const c = T.c.slice(); c[5] ^= 4; return c; })() : T.c;
  const dec = await mlkemDecaps(p, T.dk, cDec);
  T.w = dec.w; T.m2 = dec.m; T.ok = dec.ok; T.K2 = dec.K;
  T.su = dot(T.s, T.uc, KQ);
  return T;
}
