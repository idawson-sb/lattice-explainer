// Chapter 8: the X25519MLKEM768 hybrid key exchange in TLS 1.3.
import { createStage, THREE, C, box, label, clear } from '../stage.js';
import { KYBER, mlkemKeyGen, mlkemEncaps, mlkemDecaps, concat, hex, bytesEqual, tlsHandshakeSecret } from '../math.js';
import { $, legend, hint } from '../ui.js';
import { createPipeline, withModes } from '../pipeline.js';

export const id = 'hybrid';
export const title = 'Hybrid TLS';
export const html = `
<h2>Hybrid key exchange in TLS 1.3</h2>
<p class="src">TLS group <code>X25519MLKEM768</code> (code point 0x11EC), IETF draft-ietf-tls-ecdhe-mlkem; Menezes §6 (ML-KEM)</p>
<h3>The idea in plain words</h3>
<p>When your browser opens a secure (https) connection, it must agree on a secret key with the server. Since 2024, most browsers do this <b>twice at the same time</b>:</p>
<ol>
  <li>once with <b>X25519</b> (chapter 8): old, small and well tested, but a future quantum computer can break it;</li>
  <li>once with <b>ML-KEM-768</b> (chapter 6): new and safe against quantum computers, but younger.</li>
</ol>
<p>Both results are glued together and hashed into the session key. To get the key, an attacker must break <b>both</b>. If one of them fails some day, the other still protects the connection.</p>
<p>The cost: the browser's first message grows from 32 to 1216 bytes, and the server's reply from 32 to 1120 bytes. Nothing else changes.</p>
<div class="note">Press <b>Step by step</b> at the top-left of the picture to follow every key and message of the handshake.</div>
<h3>The details</h3>
<p>Browsers and servers already use this group. It runs two key exchanges at the same time and joins the results:</p>
<ul>
  <li><b class="co">X25519</b>: classical elliptic-curve Diffie–Hellman. It is small and well studied, but a large quantum computer can break it.</li>
  <li><b class="cp">ML-KEM-768</b>: lattice-based (chapter 6). It is believed to resist quantum attacks, but it is newer.</li>
</ul>
<p>An attacker must break <b>both</b> to get the key. This is a <i>hedge</i>: if a flaw is found in ML-KEM, X25519 still protects the session.</p>
<h3>Why now: harvest now, decrypt later</h3>
<p>An attacker can record encrypted traffic today and keep it. If a quantum computer arrives in 10 years, the attacker can then break X25519 and read the old traffic.
ML-KEM in the handshake stops this, so the change is necessary before quantum computers exist.</p>
<h3>The messages</h3>
<table class="t"><tr><th>message</th><th>ML-KEM part</th><th>X25519 part</th><th>total</th></tr>
<tr><td>ClientHello key_share</td><td>ek: 1184</td><td>32</td><td>1216</td></tr>
<tr><td>ServerHello key_share</td><td>ct: 1088</td><td>32</td><td>1120</td></tr>
<tr><td>shared secret</td><td>K: 32</td><td>32</td><td>64</td></tr></table>
<p>The ML-KEM part comes first in each field. The 64-byte shared secret goes into the normal TLS 1.3 key schedule as the (EC)DHE input.</p>
<div class="ctl">
  <div class="row"><button class="act primary" data-id="run">Run a handshake</button>
    <label><input type="checkbox" data-id="classic"> show X25519 only</label></div>
  <div class="out" data-id="log">Press “Run a handshake”.</div>
</div>
<p>The packets in the picture are to scale: 1 unit = 100 bytes. The lattice part is about 35 times larger than the elliptic-curve part.
The ClientHello still fits in one IP packet, but it is near the limit.</p>
`;

const SCALE = 0.01; // units per byte

export function init(text, el) {
  const st = createStage(el, { camPos: [0, -46, 22], up: [0, 0, 1] });
  legend(el, [['#a78bfa', 'ML-KEM-768 bytes'], ['#fb923c', 'X25519 bytes']]);
  hint(el, 'Drag to rotate · scroll to zoom');
  const fixed = new THREE.Group(), pk = new THREE.Group(); st.scene.add(fixed, pk);
  const cli = box([4, 4, 4], { color: 0x1e3a8a }); cli.position.set(-16, 0, 0);
  const srv = box([4, 4, 4], { color: 0x14532d }); srv.position.set(16, 0, 0);
  fixed.add(cli, srv, label('client', [-16, 0, 3.4], 'b2 big'), label('server', [16, 0, 3.4], 'b1 big'));

  // A packet = a row of two bars (ML-KEM part, X25519 part) that moves between the boxes.
  function packet(mlBytes, xBytes, dir, y, name) {
    const g = new THREE.Group();
    const a = box([mlBytes * SCALE, 1, 1], { color: C.purple }); a.position.x = (mlBytes * SCALE) / 2;
    const b = box([Math.max(0.12, xBytes * SCALE), 1, 1], { color: C.orange }); b.position.x = mlBytes * SCALE + (xBytes * SCALE) / 2;
    g.add(a, b);
    const len = (mlBytes + xBytes) * SCALE;
    g.add(label(`${name}: ${mlBytes + xBytes} B`, [len / 2, 0, 1.3], dir > 0 ? 'b2' : 'b1'));
    g.userData = { dir, len, y };
    g.position.set(0, y, 0);
    pk.add(g);
    return g;
  }
  let anim = [], t0 = 0;
  function build() {
    clear(pk);
    const classic = $(text, '[data-id=classic]').checked;
    anim = [packet(classic ? 0 : 1184, 32, 1, -2.5, 'ClientHello key_share'), packet(classic ? 0 : 1088, 32, -1, 2.5, 'ServerHello key_share')];
    t0 = performance.now();
  }
  st.onTick((t) => {
    const T = 4000, ph = ((t - t0) % (2 * T)) / T; // 0..2
    anim.forEach((g, i) => {
      const { dir, len } = g.userData;
      const f = i === 0 ? Math.min(1, ph) : Math.max(0, ph - 1);
      const span = 32 - 4 - len; // room between the boxes
      const x0 = dir > 0 ? -14 : 14 - len;
      g.position.x = x0 + dir * f * Math.max(0, span) ;
      g.visible = i === 0 ? ph < 1.1 : ph >= 0.9;
    });
  });
  $(text, '[data-id=classic]').onchange = build;
  build();

  const log = $(text, '[data-id=log]');
  $(text, '[data-id=run]').onclick = async () => {
    const out = [];
    const say = (s) => { out.push(s); log.innerHTML = out.join('\n'); };
    try {
      const p = KYBER.sets['ML-KEM-768'];
      const X = { name: 'X25519' };
      const raw = async (k) => new Uint8Array(await crypto.subtle.exportKey('raw', k));
      const dh = async (priv, pubRaw) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'X25519', public: await crypto.subtle.importKey('raw', pubRaw, X, true, []) }, priv, 256));

      say('<b>Client</b>');
      const ckem = await mlkemKeyGen(p);
      const cx = await crypto.subtle.generateKey(X, true, ['deriveBits']);
      const cpub = await raw(cx.publicKey);
      const cshare = concat(ckem.ek, cpub);
      say(`  ML-KEM-768 KeyGen → ek (${ckem.ek.length} B)\n  X25519 KeyGen → public (${cpub.length} B)\n  key_share = ek ‖ x25519 = <span class="cp">${cshare.length} bytes</span>`);

      say('\n<b>Server</b>');
      const ek = cshare.subarray(0, 1184), cxpub = cshare.subarray(1184);
      const e = await mlkemEncaps(p, ek);
      const sx = await crypto.subtle.generateKey(X, true, ['deriveBits']);
      const spub = await raw(sx.publicKey);
      const sshare = concat(e.c, spub);
      const sss = concat(e.K, await dh(sx.privateKey, cxpub));
      say(`  Encaps(ek) → ct (${e.c.length} B), K\n  X25519 with client public\n  key_share = ct ‖ x25519 = <span class="cp">${sshare.length} bytes</span>\n  ss = K ‖ x25519_ss = ${hex(sss, 12)}… (${sss.length} B)`);

      say('\n<b>Client</b>');
      const ct = sshare.subarray(0, 1088), sxpub = sshare.subarray(1088);
      const d = await mlkemDecaps(p, ckem.dk, ct);
      const css = concat(d.K, await dh(cx.privateKey, sxpub));
      say(`  Decaps(ct) → K   X25519 with server public\n  ss = ${hex(css, 12)}…`);
      say(bytesEqual(sss, css) ? '  <span class="ok">Both sides have the same 64-byte shared secret.</span>' : '  <span class="bad">Shared secrets differ.</span>');

      const hs1 = await tlsHandshakeSecret(sss), hs2 = await tlsHandshakeSecret(css);
      say(`\n<b>TLS 1.3 key schedule</b>\n  handshake_secret = HKDF-Extract(Derive-Secret(early, "derived"), ss)\n  = <span class="cy">${hex(hs1)}</span>\n  ${bytesEqual(hs1, hs2) ? '<span class="ok">match</span>' : '<span class="bad">no match</span>'}`);
      build();
    } catch (err) {
      say(`<span class="bad">${err.name}: ${err.message}</span>\nThis browser may not support X25519 in WebCrypto. Use a current Chrome, Edge, Firefox or Safari.`);
    }
  };
  // Step-by-step view: every key and message of one handshake, to scale (1 cube = 32 bytes).
  const pipe = createPipeline(el, { onNew: () => runSteps(), newLabel: 'New handshake' });
  async function runSteps() {
    try { pipe.setSteps(hybridSteps(await handshakeValues())); }
    catch (err) { pipe.setSteps([{ title: 'X25519 is not available', text: `<p>${err.name}: ${err.message}. This browser may not support X25519 in WebCrypto.</p>`, add: [] }]); }
  }
  return withModes(el, st, pipe, ['Packets', 'Step by step'], runSteps);
}

async function handshakeValues() {
  const p = KYBER.sets['ML-KEM-768'], X = { name: 'X25519' };
  const raw = async (k) => new Uint8Array(await crypto.subtle.exportKey('raw', k));
  const priv = async (k) => new Uint8Array(await crypto.subtle.exportKey('pkcs8', k)).slice(-32);
  const dh = async (pk, pubRaw) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'X25519', public: await crypto.subtle.importKey('raw', pubRaw, X, true, []) }, pk, 256));
  const V = {};
  V.kem = await mlkemKeyGen(p);
  const ca = await crypto.subtle.generateKey(X, true, ['deriveBits']);
  V.a = await priv(ca.privateKey); V.A = await raw(ca.publicKey);
  const enc = await mlkemEncaps(p, V.kem.ek);
  V.ct = enc.c; V.K = enc.K;
  const sb = await crypto.subtle.generateKey(X, true, ['deriveBits']);
  V.b = await priv(sb.privateKey); V.B = await raw(sb.publicKey);
  V.xS = await dh(sb.privateKey, V.A);
  V.ssS = concat(V.K, V.xS);
  const dec = await mlkemDecaps(p, V.kem.dk, V.ct);
  V.Kc = dec.K; V.xC = await dh(ca.privateKey, V.B);
  V.ssC = concat(V.Kc, V.xC);
  V.hsC = await tlsHandshakeSecret(V.ssC); V.hsS = await tlsHandshakeSecret(V.ssS);
  return V;
}

function hybridSteps(V) {
  const CX = -13, SX = 13, B32 = { per: 32 }, KEM = { per: 32, color: C.purple }, ECC = { per: 32, color: C.orange };
  const ML = (bytes) => ({ per: 32, color: C.purple }), w = (n) => Math.ceil(n / 32) * 0.5;
  const share = (id, a, b, x, y, from, nm) => {
    const wa = w(a.length), wb = w(b.length), x0 = x - (wa + wb + 0.3) / 2;
    return [
      { id: id + 'k', kind: 'bytes', data: a, opt: KEM, at: [x0 + wa / 2, y], from: from && [from - (x - x0 - wa / 2), y], name: nm },
      { id: id + 'x', kind: 'bytes', data: b, opt: ECC, at: [x0 + wa + 0.3 + wb / 2, y], from: from && [from + (x0 + wa + 0.3 + wb / 2 - x), y] },
    ];
  };
  return [
    { title: 'The two sides', text: '<p>The <b>client</b> (your browser) is on the left, the <b>server</b> is on the right. Purple cubes are ML-KEM bytes, orange cubes are X25519 bytes. <b>One cube = 32 bytes</b>, so the sizes are to scale.</p>',
      add: [{ id: 'hc', kind: 'op', data: 'Client', cls: 'opsm', at: [CX, 2] }, { id: 'hs', kind: 'op', data: 'Server', cls: 'opsm', at: [SX, 2] }], frame: ['hc', 'hs'] },
    { title: 'Client 1 · ML-KEM-768 key pair', text: '<p>The client runs ML-KEM KeyGen (all 7 KeyGen steps of chapter 6). Public key <b>ek: 1184 bytes</b>, private key dk: 2400 bytes. It keeps dk.</p>',
      detail: `ek = ${hex(V.kem.ek, 20)}… (1184 B)`,
      add: [{ id: 'ek', kind: 'bytes', data: V.kem.ek, opt: KEM, at: [CX, -2], name: 'ek (public)', cls: 'pub' }, { id: 'dk', kind: 'bytes', data: V.kem.dk, opt: KEM, at: [CX, -5], name: 'dk (private)', cls: 'sec' }], use: ['hc'] },
    { title: 'Client 2 · X25519 key pair', text: '<p>The client picks a secret number <b>a</b> (32 bytes) and computes the curve point <b>A = a·G</b> (32 bytes), as in chapter 8. One cube each.</p>',
      detail: `a = ${hex(V.a)}  (secret)
A = ${hex(V.A)}  (public)`,
      add: [{ id: 'a', kind: 'bytes', data: V.a, opt: ECC, at: [CX - 2, -8], name: 'a (secret)', cls: 'sec' }, { id: 'A', kind: 'bytes', data: V.A, opt: ECC, at: [CX + 2, -8], name: 'A = a·G', cls: 'pub' }], use: ['ek'] },
    { title: 'ClientHello · key_share = ek ‖ A (1216 bytes)', text: '<p>The client sends both public keys in one field of its first message: ML-KEM part first, then X25519. 1184 + 32 = <b>1216 bytes</b>. Without ML-KEM this field would be just the one orange cube.</p>',
      detail: `key_share = ${hex(V.kem.ek, 8)}…${hex(V.A.slice(-8))}`,
      add: share('ch', V.kem.ek, V.A, SX, -12, CX, 'ClientHello key_share → (1216 B)'), use: ['ek', 'A'] },
    { title: 'Server 1 · ML-KEM Encaps', text: '<p>The server cuts the field into ek and A. It runs Encaps with ek (chapter 6, Encaps 1–7): it gets the ciphertext <b>ct: 1088 bytes</b> and its copy of the key <b>K: 32 bytes</b>.</p>',
      detail: `ct = ${hex(V.ct, 20)}… (1088 B)
K  = ${hex(V.K)}`,
      add: [{ id: 'ct', kind: 'bytes', data: V.ct, opt: KEM, at: [SX, -16], name: 'ct', cls: 'pub' }, { id: 'K', kind: 'bytes', data: V.K, opt: KEM, at: [SX, -19], name: 'K (ML-KEM secret)', cls: 'sec' }], use: ['chk'] },
    { title: 'Server 2 · X25519', text: '<p>The server picks its own secret <b>b</b>, computes <b>B = b·G</b>, and computes the X25519 shared secret <b>b·A</b> from the client\'s A.</p>',
      detail: `b   = ${hex(V.b)}  (secret)
B   = ${hex(V.B)}  (public)
b·A = ${hex(V.xS)}`,
      add: [{ id: 'b', kind: 'bytes', data: V.b, opt: ECC, at: [SX - 3, -22], name: 'b', cls: 'sec' }, { id: 'B', kind: 'bytes', data: V.B, opt: ECC, at: [SX, -22], name: 'B = b·G', cls: 'pub' },
        { id: 'xS', kind: 'bytes', data: V.xS, opt: ECC, at: [SX + 3, -22], name: 'b·A', cls: 'sec' }], use: ['chx'] },
    { title: 'Server 3 · Glue the two secrets: ss = K ‖ b·A (64 bytes)', text: '<p>The server puts the two 32-byte secrets side by side, ML-KEM first. This 64-byte <b>shared secret</b> goes into the TLS key schedule.</p>',
      detail: `ss = ${hex(V.ssS)}`,
      add: share('ssS', V.K, V.xS, SX, -25.5, null, 'ss (server)'), use: ['K', 'xS'] },
    { title: 'ServerHello · key_share = ct ‖ B (1120 bytes)', text: '<p>The server answers with the ML-KEM ciphertext and its X25519 point: 1088 + 32 = <b>1120 bytes</b>.</p>',
      add: share('sh', V.ct, V.B, CX, -29, SX, '← ServerHello key_share (1120 B)'), use: ['ct', 'B'] },
    { title: 'Client 3 · ML-KEM Decaps and X25519', text: '<p>The client runs Decaps(dk, ct) to get <b>K</b> (chapter 6, Decaps 1–3), and computes <b>a·B</b>. Because a·B = a·b·G = b·A, it gets the same X25519 secret as the server.</p>',
      detail: `K   = ${hex(V.Kc)}
a·B = ${hex(V.xC)}`,
      add: [{ id: 'Kc', kind: 'bytes', data: V.Kc, opt: KEM, at: [CX - 2, -32.5], name: 'K', cls: 'sec' }, { id: 'xC', kind: 'bytes', data: V.xC, opt: ECC, at: [CX + 2, -32.5], name: 'a·B', cls: 'sec' }], use: ['shk', 'shx', 'dk', 'a'] },
    { title: 'Client 4 · Glue: ss = K ‖ a·B', text: `<p>The client builds the same 64-byte shared secret. ${bytesEqual(V.ssC, V.ssS) ? '<b class="ok">It is equal to the server\'s.</b>' : '<b class="bad">It differs from the server\'s.</b>'}</p>`,
      detail: `client ss = ${hex(V.ssC)}
server ss = ${hex(V.ssS)}`,
      add: share('ssC', V.Kc, V.xC, CX, -36, null, 'ss (client)'), use: ['Kc', 'xC', 'ssSk', 'ssSx'] },
    { title: 'Both · TLS 1.3 key schedule', text: `<p>Each side computes handshake_secret = HKDF-Extract(salt, ss). From it, TLS makes the keys that encrypt the rest of the connection. ${bytesEqual(V.hsC, V.hsS) ? '<b class="ok">Both sides get the same handshake secret.</b>' : ''}</p>
      <p>An attacker who records everything sees ek, A, ct and B. To get ss they need <b>both</b> K (break ML-KEM) and a·b·G (break X25519).</p>`,
      detail: `client: ${hex(V.hsC)}
server: ${hex(V.hsS)}`,
      add: [{ id: 'hsC', kind: 'bytes', data: V.hsC, opt: B32, at: [CX, -40], name: 'handshake secret', cls: 'pub' }, { id: 'hsS', kind: 'bytes', data: V.hsS, opt: B32, at: [SX, -40], name: 'handshake secret', cls: 'pub' }],
      use: ['ssCk', 'ssCx', 'ssSk', 'ssSx'] },
  ];
}
