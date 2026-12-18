// Toy MIKE arithmetic for p = 127, from "MIKE for Beginners" (Meyer & Reijnders, 2026), §3.5.
// F_p² = F_p(i) with i² = −1. An element is [re, im] with 0 ≤ re, im < p.
// Only the parts that are small enough to run in a browser are here:
//   - key generation (a chain of five 2-isogenies, x-only Montgomery formulas),
//   - the supersingular 2-isogeny graph (with the modular polynomial Φ₂),
//   - the kernel points T3, T4 of the shared-secret step,
//   - the MIKE invariants I, I′ and J of a theta null point.
// The 4-dimensional isogeny itself is not here: its output (the theta null points)
// is copied from the paper, which computed it with mike_py.

export const p = 127, e = 5;
const md = (x) => ((x % p) + p) % p;
export const F = {
  of: (a, b = 0) => [md(a), md(b)],
  add: (x, y) => [md(x[0] + y[0]), md(x[1] + y[1])],
  sub: (x, y) => [md(x[0] - y[0]), md(x[1] - y[1])],
  neg: (x) => [md(-x[0]), md(-x[1])],
  mul: (x, y) => [md(x[0] * y[0] - x[1] * y[1]), md(x[0] * y[1] + x[1] * y[0])],
  sq: (x) => F.mul(x, x),
  eq: (x, y) => x[0] === y[0] && x[1] === y[1],
  zero: (x) => x[0] === 0 && x[1] === 0,
  conj: (x) => [x[0], md(-x[1])], // Frobenius: (a + bi)^p = a − bi
  inv(x) {
    const n = md(x[0] * x[0] + x[1] * x[1]);
    let r = 1, b = n, k = p - 2;
    while (k) { if (k & 1) r = (r * b) % p; b = (b * b) % p; k >>= 1; }
    return [md(x[0] * r), md(-x[1] * r)];
  },
  div: (x, y) => F.mul(x, F.inv(y)),
  str(x) {
    const [a, b] = x;
    if (!b) return String(a);
    const im = b === 1 ? 'i' : `${b}i`;
    return a ? `${a} + ${im}` : im;
  },
};
export const fs = F.str;

// ---------- full points on a curve y² = x³ + a2·x² + a4·x (null = point at infinity) ----------
export function curve(a2, a4) {
  const on = (P) => !P || F.eq(F.sq(P[1]), F.add(F.mul(F.add(F.add(F.sq(P[0]), F.mul(a2, P[0])), a4), P[0]), [0, 0]));
  function add(P, Q) {
    if (!P) return Q; if (!Q) return P;
    const [x1, y1] = P, [x2, y2] = Q;
    let m;
    if (F.eq(x1, x2)) {
      if (F.zero(F.add(y1, y2))) return null;
      const num = F.add(F.add(F.mul(F.of(3), F.sq(x1)), F.mul(F.mul(F.of(2), a2), x1)), a4);
      m = F.div(num, F.mul(F.of(2), y1));
    } else m = F.div(F.sub(y2, y1), F.sub(x2, x1));
    const x3 = F.sub(F.sub(F.sub(F.sq(m), a2), x1), x2);
    return [x3, F.sub(F.mul(m, F.sub(x1, x3)), y1)];
  }
  const neg = (P) => (P ? [P[0], F.neg(P[1])] : null);
  function mul(k, P) {
    if (k < 0) return mul(-k, neg(P));
    let R = null, Q = P;
    while (k) { if (k & 1) R = add(R, Q); Q = add(Q, Q); k >>= 1; }
    return R;
  }
  function order(P) { let n = 1, R = P; while (R) { R = add(R, P); n++; if (n > 4 * p * p) return -1; } return n; }
  return { a2, a4, on, add, neg, mul, order };
}
export const mont = (A) => curve(A, F.of(1));
export const pstr = (P) => (P ? `(${fs(P[0])}, ${fs(P[1])})` : '∞');

// The starting curve E′₀ : y² = x³ − x, and the public basis of E′₀[2⁵] from the paper.
export const E0p = curve(F.of(0), F.of(-1));
export const P0 = [F.of(16), F.of(4)];
export const Q0 = [F.of(111), F.of(0, 4)];

// ---------- x-only Montgomery arithmetic ----------
const ONE = F.of(1);
// x(2P) = (x² − 1)² / (4x(x² + Ax + 1))
export function xdbl(x, A) {
  const x2 = F.sq(x);
  return F.div(F.sq(F.sub(x2, ONE)), F.mul(F.mul(F.of(4), x), F.add(F.add(x2, F.mul(A, x)), ONE)));
}
// One 2-isogeny with kernel {(α, 0), ∞}, α ≠ 0 (Renes 2018):
// A′ = 2(1 − 2α²), and x ↦ x(xα − 1)/(x − α).
export const iso2A = (alpha) => F.mul(F.of(2), F.sub(ONE, F.mul(F.of(2), F.sq(alpha))));
export const iso2x = (x, alpha) => F.div(F.mul(x, F.sub(F.mul(x, alpha), ONE)), F.sub(x, alpha));

// j-invariant of a Montgomery curve: j = 256(A² − 3)³ / (A² − 4)
export function jInv(A) {
  const A2 = F.sq(A), t = F.sub(A2, F.of(3));
  return F.div(F.mul(F.of(256), F.mul(F.sq(t), t)), F.sub(A2, F.of(4)));
}

// Key generation. E′₀ is not in Montgomery form, so first move it to E₁₀₃ with ψ: x ↦ (x + 1)/16.
// (y² = x³ − x = x(x − 1)(x + 1); put x = X − 1, then X = 16u gives y² ∝ u³ + 103u² + u, as 16² = 2 mod 127.)
export const psiX = (x) => F.div(F.add(x, ONE), F.of(16));
export const A_START = F.of(103);
export function keygen(xs) {
  const K = E0p.add(P0, E0p.mul(xs, Q0));
  let A = A_START, xK = psiX(K[0]);
  const steps = [{ A, xK, j: jInv(A) }];
  for (let s = 1; s <= e; s++) {
    let xR = xK;
    for (let k = 0; k < e - s; k++) xR = xdbl(xR, A); // R = [2^(e−s)]K has order 2
    const alpha = xR;
    if (F.zero(alpha)) throw new Error('kernel point (0, 0) is not handled in this toy');
    const A2 = iso2A(alpha);
    if (s < e) xK = iso2x(xK, alpha);
    A = A2;
    steps.push({ A, alpha, xK: s < e ? xK : null, j: jInv(A) });
  }
  return { xs, K, A, steps };
}

// ---------- the supersingular 2-isogeny graph, with Φ₂(X, Y) mod p ----------
// Φ₂ = X³ + Y³ − X²Y² + 1488(X²Y + XY²) − 162000(X² + Y²) + 40773375XY + 8748000000(X + Y) − 157464000000000
const c = (n) => F.of(Number(BigInt(n) % BigInt(p)));
const PHI = { c1488: c(1488), c162000: c(162000), c40773375: c(40773375), c8748e6: c('8748000000'), c0: c('157464000000000') };
function phi2(X, Y) {
  const X2 = F.sq(X), Y2 = F.sq(Y);
  let r = F.add(F.mul(X2, X), F.mul(Y2, Y));
  r = F.sub(r, F.mul(X2, Y2));
  r = F.add(r, F.mul(PHI.c1488, F.add(F.mul(X2, Y), F.mul(X, Y2))));
  r = F.sub(r, F.mul(PHI.c162000, F.add(X2, Y2)));
  r = F.add(r, F.mul(PHI.c40773375, F.mul(X, Y)));
  r = F.add(r, F.mul(PHI.c8748e6, F.add(X, Y)));
  return F.sub(r, PHI.c0);
}
export const jkey = (j) => `${j[0]},${j[1]}`;
export function isogenyGraph() {
  const start = F.of(1728);
  const nodes = new Map([[jkey(start), start]]), edges = [];
  const queue = [start];
  while (queue.length) {
    const j = queue.shift();
    for (let a = 0; a < p; a++) for (let b = 0; b < p; b++) {
      const y = [a, b];
      if (!F.zero(phi2(j, y))) continue;
      edges.push([jkey(j), jkey(y)]);
      if (!nodes.has(jkey(y))) { nodes.set(jkey(y), y); queue.push(y); }
    }
  }
  // Keep each undirected edge once.
  const seen = new Set(), und = [];
  for (const [u, v] of edges) { const k = u < v ? `${u}|${v}` : `${v}|${u}`; if (!seen.has(k)) { seen.add(k); und.push([u, v]); } }
  return { nodes, edges: und };
}

// ---------- the shared-secret kernel (Theorem 3), only T3 and T4 are needed ----------
// T3 = (−[(1+x)/2]P, [(1−x)/2]P), T4 = ([(1+x)/2]Q, −[(1−x)/2]Q), on E × E.
export function kernelT(xs, Ecoef, Pb, Qb) {
  const E = mont(Ecoef), a = (1 + xs) / 2, b = (1 - xs) / 2;
  return {
    a, b,
    T3: [E.neg(E.mul(a, Pb)), E.mul(b, Pb)],
    T4: [E.mul(a, Qb), E.neg(E.mul(b, Qb))],
    onCurve: E.on(Pb) && E.on(Qb),
    order: [E.order(Pb), E.order(Qb)],
  };
}

// ---------- MIKE invariants of a theta null point t = (a0 : … : a15) over F_p ----------
const mp = (x) => md(x);
const powp = (x, k) => { let r = 1; for (let i = 0; i < k; i++) r = (r * x) % p; return r; };
const invp = (x) => powp(md(x), p - 2);
export function invariants(t) {
  const a = t.map(mp), s = (x) => md(x * x);
  const I = [
    s(a[0] + a[6] + a[9] + a[15]), s(a[0] - a[6] + a[9] - a[15]),
    s(a[0] + a[6] - a[9] - a[15]), s(a[0] - a[6] - a[9] + a[15]),
    md(4 * s(a[2] + a[11])), md(4 * s(a[2] - a[11])),
    md(4 * s(a[1] + a[7])), md(4 * s(a[1] - a[7])),
    md(4 * s(a[3] + a[5])), md(4 * s(a[3] - a[5])),
  ];
  const i0 = invp(I[0]);
  const In = I.slice(1).map((x) => md(x * i0));
  const J = [2, 3, 4, 5].map((k) => md(In.reduce((acc, x) => acc + powp(x, k), 0)));
  const J1 = md(In.reduce((acc, x) => acc + x, 0));
  return { I, In, J, J1 };
}

// ---------- values copied from the paper (§3.5), for the steps the browser cannot compute ----------
export const PAPER = {
  xA: 3, xB: 19,
  A: F.of(86, 77), B: F.of(115, 34),
  PB: [F.of(68, 35), F.of(22, 92)], QB: [F.of(107, 88), F.of(66, 70)], // basis of E_B[2⁷]
  PA: [F.of(108, 107), F.of(107, 88)], QA: [F.of(111, 3), F.of(90, 52)], // basis of E_A[2⁷]
  T3: [[F.of(125, 23), F.of(52, 79)], [F.of(68, 35), F.of(105, 35)]],
  T4: [[F.of(38, 112), F.of(70, 28)], [F.of(107, 88), F.of(66, 70)]],
  T3b: [[F.of(40, 54), F.of(28, 43)], [F.of(28, 81), F.of(39, 98)]],
  T4b: [[F.of(0, 113), F.of(37, 8)], [F.of(114, 45), F.of(116, 116)]],
  tA: [1, 68, 7, 83, 7, 32, 114, 54, 68, 98, 32, 71, 83, 71, 54, 43],
  tB: [1, 55, 7, 96, 7, 45, 114, 67, 55, 78, 45, 91, 96, 91, 67, 63],
  J: [115, 105, 117, 27],
};
