// Tooltips for the formulas in the text panels.
// Each <code> element gets a tooltip. The tooltip has two parts:
//   1. A one-sentence summary, if the whole formula is in EQUATIONS.
//   2. One line for each symbol in the formula that the glossary knows.
// A chapter can export `glossary` to give a symbol a different meaning.

// ---------- symbols used in more than one chapter ----------
export const GLOSSARY = {
  // lattices
  'B′': 'Another basis of the same lattice. The prime mark (′) means "a second one", not a derivative.',
  B: 'The basis matrix. Row 1 is b₁ and row 2 is b₂.',
  U: 'A unimodular matrix: all entries are integers and det U = ±1. Its inverse is then also an integer matrix, so U can be undone.',
  det: 'Determinant. For a 2×2 matrix [a b; c d] it is a·d − b·c. |det B| is the area of the parallelogram that b₁ and b₂ make.',
  L: 'The lattice: the set of all integer combinations of the basis vectors.',
  'vol(L)': 'Volume of the lattice: the area (in n dimensions, the volume) of one cell P(B). All bases of L give the same value.',
  'P(B)': 'The fundamental parallelepiped: all points a₁b₁ + a₂b₂ with each aᵢ in [0, 1). In 2D it is a parallelogram.',
  'P½(B)': 'The centred parallelepiped: all points a₁b₁ + a₂b₂ with each aᵢ in [−½, ½). Babai rounding always leaves an error in this cell.',
  'b₁*': 'Gram–Schmidt vector 1. It is equal to b₁.',
  'b₂*': 'Gram–Schmidt vector 2: the part of b₂ that is at a right angle to b₁.',
  'b₁': 'Basis vector 1.',
  'b₂': 'Basis vector 2.',
  'x₁': 'An integer coefficient for b₁.',
  'x₂': 'An integer coefficient for b₂.',
  'a₁': 'A real (not always integer) coefficient for b₁.',
  'a₂': 'A real (not always integer) coefficient for b₂.',
  'aᵢ': 'Any one of the coefficients a₁, a₂, …',
  'λ₁': 'The length of the shortest nonzero vector in the lattice.',
  '√n': 'Square root of the dimension n.',
  '^{1/n}': 'The n-th root.',
  n: 'The dimension: the number of coordinates (in LWE, the length of the secret).',
  'μ₂₁': 'The Gram–Schmidt coefficient ⟨b₂,b₁⟩/⟨b₁,b₁⟩: how much of b₂ points in the direction of b₁.',
  δ: 'The LLL quality parameter, between ¼ and 1. The usual value is ¾. A larger δ gives a better basis but more steps.',
  '⟨': '⟨x, y⟩ is the inner (dot) product: x₁y₁ + x₂y₂ + …',
  '‖': '‖v‖ is the length of the vector v (Euclidean norm).',
  '∞': '‖v‖∞ is the largest absolute value of any coefficient of v.',
  '⌊': '⌊x⌉ means: round x to the nearest integer.',
  '±1': 'Either +1 or −1.',
  '·': 'Multiplication (of numbers, a matrix and a vector, or polynomials).',
  '|': '|x| is the absolute value of x.',
  // LWE and encryption
  q: 'The modulus. All arithmetic is done modulo q, so numbers stay in 0 … q−1.',
  mod: 'Modulo: keep only the remainder after division. For example 15 mod 13 = 2.',
  A: 'The public random matrix. Everybody knows it.',
  'ᵀ': 'Transpose: rows become columns. sᵀu is the dot product of s and u.',
  s: 'The secret vector. Its entries are small.',
  e: 'The error (noise) vector. Its entries are small and random.',
  b: 'The public vector b = A·s + e. It hides s because of the noise e.',
  r: 'A small random vector that the sender chooses new for each message.',
  'e₁': 'A small random error vector that the sender adds to u.',
  'e₂': 'A small random error number (or polynomial) that the sender adds to v.',
  u: 'Ciphertext part 1: u = Aᵀr + e₁.',
  v: 'Ciphertext part 2. It carries the message, hidden by bᵀr.',
  w: 'The value that the receiver computes: the message plus small noise.',
  m: 'The message bit (0 or 1). In ML-KEM, 256 bits, one per coefficient.',
  '⌊q/2⌉': 'q/2 rounded: the point opposite 0 on the Z_q clock. A message bit 1 moves w here.',
  'Round_q': 'Decryption rule: 0 if w is nearer to 0 than to q/2, otherwise 1.',
  mask: 'A number that looks random. Bob adds his mask to hide the bit; Alice subtracts her (almost equal) mask.',
  // ML-KEM
  Rq: 'The ring of polynomials with coefficients mod q, where x²⁵⁶ = −1. One element holds 256 numbers.',
  Zq: 'The integers 0 … q−1 with arithmetic modulo q.',
  '[x]': 'Polynomials in the variable x.',
  'x²⁵⁶+1': 'Divide by x²⁵⁶ + 1, so x²⁵⁶ becomes −1. Products wrap around with a sign change ("negacyclic").',
  'Compress_d': 'Keep only the top d bits of a number mod q. This makes the ciphertext smaller and adds a little noise.',
  d: 'The number of bits that Compress keeps.',
  'ᵈ': 'To the power d.',
  // ML-DSA
  y: 'The random mask. It hides c·s₁ in z.',
  'w₁': 'The high bits of w = A·y. They go into the hash for the challenge.',
  c: 'The challenge: a polynomial with τ coefficients equal to ±1 and all others 0. It comes from a hash of the message and w₁.',
  z: 'The main part of the signature: z = y + c·s₁.',
  's₁': 'Secret vector 1 (small coefficients).',
  's₂': 'Secret vector 2 (small coefficients).',
  γ: 'The range of the mask y (γ₁ in FIPS 204).',
  HighBits: 'The top part r₁ of a number r = r₁·α + r₀.',
  'r₁': 'The high part of r (HighBits).',
  'r₀': 'The low part of r (LowBits), with |r₀| ≤ α/2.',
  α: 'The step size of Decompose (α = 2γ₂ in ML-DSA).',
};

// ---------- whole formulas: a one-sentence summary ----------
export const EQUATIONS = {
  'x₁b₁ + x₂b₂': 'A lattice point: walk x₁ steps along b₁ and x₂ steps along b₂, with whole numbers of steps.',
  'B′ = U·B': 'Each new basis vector is an integer combination of the old ones. Because det U = ±1, the old ones are also integer combinations of the new ones, so both bases make the same points.',
  'det U = ±1': 'This is the condition for U to have an inverse with integer entries.',
  'P(B) = { a₁b₁ + a₂b₂ : 0 ≤ aᵢ < 1 }': 'The parallelogram with corners 0, b₁, b₂ and b₁ + b₂ (with only some of its edges).',
  'vol(L) = |det B|': 'The area of one cell. All bases of L give the same number.',
  'λ₁ ≤ √n · vol(L)^{1/n}': 'Minkowski: a lattice always has a nonzero vector at most this long.',
  't = a₁b₁ + a₂b₂': 'Write the target in the coordinates of the basis. aᵢ are usually not integers.',
  't − x': 'The error of Babai rounding: the vector from the answer x to the target t.',
  'P½(B) = { a₁b₁ + a₂b₂ : −½ ≤ aᵢ < ½ }': 'All the errors that rounding can give. A long, thin cell means large errors.',
  'b₁* = b₁': 'Gram–Schmidt step 1: keep b₁ as it is.',
  'b₂* = b₂ − μ₂₁b₁': 'Gram–Schmidt step 2: remove from b₂ the part that points along b₁.',
  'μ₂₁ = ⟨b₂,b₁⟩/⟨b₁,b₁⟩': 'The projection coefficient. If |μ₂₁| > ½, b₂ can be made shorter by subtracting a multiple of b₁.',
  'b₂ − ⌊μ₂₁⌉·b₁': 'Size reduction: subtract the nearest whole multiple of b₁ from b₂. The lattice stays the same.',
  '(δ − μ₂₁²)·‖b₁*‖² > ‖b₂*‖²': 'The Lovász condition fails: b₂* is too short compared with b₁*. Swap the two vectors.',
  '1.02ⁿ · vol(L)^{1/n}': 'The length LLL usually finds in practice. 1.02 is the "root Hermite factor" of LLL.',
  '2^{0.292·β}': 'The approximate classical cost of BKZ with block size β ("core-SVP").',
  'b = A·s + e (mod q)': 'The LWE sample: a random linear function of s, plus small noise.',
  'A·s mod q': 'The lattice points before the noise.',
  '(A, b = A·s + e)': 'The public key is an LWE sample.',
  'u = Aᵀr + e₁': 'Ciphertext part 1. It looks like an LWE sample with secret r.',
  'v = bᵀr + e₂ + m·⌊q/2⌉': 'Ciphertext part 2. The message bit moves v by half the circle. bᵀr hides it.',
  'w = v − sᵀu': 'Decryption: subtract the part that the secret key can predict.',
  'w = m·⌊q/2⌉ + (eᵀr + e₂ − sᵀe₁)': 'After decryption only the message and a small noise sum stay. The terms sᵀAᵀr cancel.',
  'b = A·s + e': 'Alice’s public vector: a random-looking mix of her secret s, plus small errors.',
  'bᵀr + e₂': 'Bob’s mask: Alice’s public b combined with Bob’s secret r.',
  'v = mask + m·⌊q/2⌉': 'Bob hides the bit: add the mask, and add a half turn of the ring if the bit is 1.',
  'sᵀu': 'Alice’s mask: Bob’s public u combined with Alice’s secret s. It is almost equal to Bob’s mask.',
  'eᵀr + e₂ − sᵀe₁': 'The difference between the two masks. All its parts are products of small numbers, so it is small.',
  'Round_q(w)': 'Decide 0 or 1 from which half of the Z_q clock w is in.',
  '|eᵀr + e₂ − sᵀe₁| ≤ 2nB² + B': 'The worst case size of the noise. If it is below q/4, decryption always works.',
  'Rq = Zq[x]/(x²⁵⁶+1)': 'Polynomials of degree below 256 with coefficients mod q. Multiplication wraps x²⁵⁶ to −1.',
  'Compress_d(x) = ⌊(2ᵈ/q)·x⌉ mod 2ᵈ': 'Scale x from 0…q down to 0…2ᵈ and round. This keeps the top d bits.',
  'q/2^{d+1}': 'The largest change that Compress then Decompress can make.',
  '(A, t = A·s₁ + s₂)': 'The ML-DSA public key. It is an MLWE sample, so it hides s₁ and s₂.',
  'w = A·y': 'The commitment. Only its high bits w₁ go into the hash.',
  'z = y + c·s₁': 'The response. y hides c·s₁, but only if z is not near the edge (that is why the signer aborts).',
  'w − c·s₂': 'What the verifier computes, A·z − c·t, is equal to this.',
  'A·z − c·t = A·y − c·s₂': 'Expand z and t: the c·A·s₁ terms cancel.',
  'HighBits(A·z − c·t)': 'The verifier gets w₁ again, because c·s₂ is too small to change the high bits.',
  '‖z‖∞ < γ − β': 'The accept box. It is the same for every secret, so published z values give no information about s₁.',
  'r = r₁·α + r₀': 'Decompose: split r into a high part r₁ and a low part r₀.',
  'r − r₀ = q − 1': 'The special case at the top end of the circle. Then r₁ is set to 0.',
  X25519MLKEM768: 'The TLS group name: X25519 and ML-KEM-768 together.',
};

// ---------- scanner ----------
const WORD = /[A-Za-zͰ-Ͽ_]/; // Latin, Greek, underscore
const norm = (s) => s.replace(/\s+/g, ' ').trim();

// Find the glossary symbols in a formula. The longest key wins at each
// position, and a key that starts or ends with a letter must not be part of a longer word.
function symbols(text, gloss) {
  const keys = Object.keys(gloss).sort((a, b) => b.length - a.length);
  const found = [];
  let i = 0;
  while (i < text.length) {
    const hit = keys.find((k) => text.startsWith(k, i)
      && !(WORD.test(k[0]) && i > 0 && WORD.test(text[i - 1]))
      && !(WORD.test(k.at(-1)) && WORD.test(text[i + k.length] ?? '')));
    if (hit) { if (!found.includes(hit)) found.push(hit); i += hit.length; continue; }
    if (WORD.test(text[i])) { while (i < text.length && WORD.test(text[i])) i++; } else i++;
  }
  return found;
}

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

let tip = null;
function tipBox() {
  if (tip) return tip;
  tip = document.createElement('div');
  tip.className = 'tip';
  document.body.appendChild(tip);
  return tip;
}
function place(el) {
  const r = el.getBoundingClientRect(), t = tipBox();
  t.style.display = 'block';
  const w = t.offsetWidth, h = t.offsetHeight;
  let x = Math.min(Math.max(8, r.left), innerWidth - w - 8);
  let y = r.bottom + 6;
  if (y + h > innerHeight - 8) y = Math.max(8, r.top - h - 6);
  t.style.left = x + 'px'; t.style.top = y + 'px';
}

export function addTips(root, extra = {}) {
  const gloss = { ...GLOSSARY, ...extra };
  for (const el of root.querySelectorAll('code')) {
    const text = norm(el.textContent);
    const sum = EQUATIONS[text];
    const syms = symbols(text, gloss);
    if (!sum && !syms.length) continue;
    const html = (sum ? `<div class="tip-sum">${esc(sum)}</div>` : '') +
      syms.map((k) => `<div class="tip-row"><code>${esc(k)}</code><span>${esc(gloss[k])}</span></div>`).join('');
    el.classList.add('has-tip');
    el.tabIndex = 0;
    const show = () => { tipBox().innerHTML = html; place(el); };
    const hide = () => { if (tip) tip.style.display = 'none'; };
    el.addEventListener('mouseenter', show);
    el.addEventListener('mouseleave', hide);
    el.addEventListener('focus', show);
    el.addEventListener('blur', hide);
  }
}
