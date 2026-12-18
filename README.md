# Lattice cryptography, step by step

An interactive three.js page that shows how lattice-based cryptography works.
Live site: https://idawson-sb.github.io/lattice-explainer/

## Credit

This explainer is based on **"A Gentle Introduction to Lattice-Based Cryptography"** by
**Alfred Menezes**, University of Waterloo:

- Original notes (PDF): https://cryptography101.ca/wp-content/uploads/lattice-based-cryptography.pdf
- Author's course site: https://cryptography101.ca/

The chapter structure, worked examples, figures that the pictures follow, and section numbers
come from his notes (version 3.6). Please read the original. Professor Menezes did not make or
review this site; any errors are ours.

The X25519 and hybrid TLS chapters also use RFC 7748 and the IETF draft
draft-ietf-tls-ecdhe-mlkem. ML-KEM and ML-DSA follow NIST FIPS 203 and FIPS 204.

### MIKE chapter

The MIKE chapter is not based on the Menezes notes. It is based on **"MIKE for Beginners"** by
**Michael Meyer** (University of Regensburg) and **Krijn Reijnders** (COSIC, KU Leuven, and Radboud
University Nijmegen), licensed under CC BY 4.0. The toy numbers for p = 127 come from its §3.5.

- MIKE for Beginners: https://eprint.iacr.org/2026/2967
- MIKE: a fast and compact post-quantum NIKE, by Andrea Basso, Pierrick Dartois, Max Duparc,
  Jonathan Komada Eriksen, Sabrina Kunzweiler, Michael Meyer, Giacomo Pope, Krijn Reijnders,
  Damien Robert, Ryan Rueger and Sina Schaeffler: https://eprint.iacr.org/2026/2377
- The MIKE site (parameter sets and timings): https://mike.isogeni.es/
- The module action, by Damien Robert: https://eprint.iacr.org/2024/1556
- "A String Theorist's Guide to Implementing MIKE", by Giacomo Pope: https://giacomopope.com/mike/
- Reference code: https://github.com/tensor-mike/mike_py

The authors did not make or review this site; any errors are ours.

## Run it

The page uses ES modules, so it needs an HTTP server. A `file://` URL does not work.

```sh
cd lattice-explainer
python3 -m http.server 8000
```

Open <http://localhost:8000>. The browser loads three.js 0.170.0 from jsDelivr.

## Chapters

Each chapter starts with "The idea in plain words". Hover over a formula to see what each symbol means.

| # | Tab | Source | What you can do |
|---|-----|--------|-----------------|
| 1 | Lattices | Menezes §2.1–2.3 | Apply unimodular changes of basis. See that the volume stays the same. |
| 2 | CVP & Babai | Menezes §2.4–2.5, Ex 2.25 | Click to place a target. Compare Babai rounding with a good and a bad basis. |
| 3 | LLL | Menezes §10, Ex 10.12 | Step through size reduction and the Lovász check. |
| 4 | LWE | Menezes §3–4.1 | See an LWE sample as a point near a 3D q-ary lattice. Change the noise. |
| 5 | LWE encryption | Menezes §4.2, Alg 4.13 | Follow one encryption step by step on the Z_q ring. Then encrypt 2000 bits to see when decryption fails. |
| 6 | ML-KEM | Menezes §5–6, FIPS 203 | Noise ring, tampering, and a 17-step view of KeyGen, Encaps and Decaps. |
| 7 | ML-DSA | Menezes §7, FIPS 204 | Rejection-sampling cloud, real ML-DSA-44, and an 11-step view of KeyGen, Sign and Verify. |
| 8 | X25519 | RFC 7748 | Point addition on a real curve, Diffie–Hellman on a toy curve mod 97, and a real X25519 exchange. |
| 9 | Hybrid TLS | X25519MLKEM768 | Packets to scale, and an 11-step view of the whole handshake. |
| 10 | MIKE | Meyer & Reijnders, MIKE for Beginners | Diffie–Hellman to MIKE as commutative squares, key-generation walks on the real 2-isogeny graph for p = 127, and the toy key exchange in 7 steps. |

### Step-by-step views

Chapters 6, 7 and 9 have a switch at the top-left of the picture. "Step by step" shows the algorithm one step at a time, with the real values:

- A tile of 16×16 bars is one polynomial (256 coefficients). The bar height is the log of the size of the coefficient. Uniform values give tall bars. Small values give low bars.
- A column of tiles is a vector. A grid of tiles is a matrix.
- A strip of cubes is a byte string.

If your system asks for reduced motion, the views skip their animations.

## Files

- `index.html`, `css/style.css`: the page.
- `js/main.js`: the tabs. Each chapter makes its scene when it first opens.
- `js/stage.js`: the three.js scene and drawing helpers.
- `js/pipeline.js`: the step-by-step view.
- `js/tips.js`: the formula tooltips and the glossary.
- `js/math.js`: all the math (lattices, LLL, Babai, LWE, ML-KEM, ML-DSA, TLS HKDF).
- `js/mikemath.js`: the toy MIKE math for p = 127 (F_p² arithmetic, 2-isogenies, the isogeny graph, MIKE invariants).
- `js/ch/*.js`: one file for each chapter.

## Limits

This code is for teaching. Do not use it to protect real data.

- SHA-256 and SHA-512 (WebCrypto) replace SHA-3 and SHAKE. The keys do not match the FIPS test vectors.
- Polynomial multiplication is the slow schoolbook method. There is no NTT.
- ML-DSA does not split t into t₁/t₀ and has no hint vector.
- Nothing is constant-time.
- The MIKE chapter does not compute the 4-dimensional isogeny. Its result (the two theta null points) is copied from §3.5 of "MIKE for Beginners". The page computes all the other toy values and checks them against the paper.
- X25519 comes from WebCrypto. It needs a current browser (Chrome 133+, Firefox 129+, Safari 17+).
