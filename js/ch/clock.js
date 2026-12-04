// The "Z_q clock": the numbers 0..q−1 on a circle, the two decryption
// regions of Round_q, and histogram bars. Used by chapters 5 and 6.
import { THREE, C, label, clear, ball, line } from '../stage.js';
import { centered } from '../math.js';

export function makeClock(scene, { R = 10 } = {}) {
  const root = new THREE.Group(), dyn = new THREE.Group();
  scene.add(root, dyn);
  // 0 sits at the top; values go clockwise.
  const ang = (x, q) => Math.PI / 2 - (2 * Math.PI * x) / q;
  const at = (x, q, r = R, z = 0) => [r * Math.cos(ang(x, q)), r * Math.sin(ang(x, q)), z];
  function ring(color, start, len, r0, r1, opacity) {
    const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 96, 1, start, len),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
    root.add(m);
  }
  let shown = null;
  function frame(q) {
    if (shown === q) return; shown = q;
    clear(root);
    ring(C.good, 0, Math.PI, R - 0.6, R + 0.0, 0.35);   // |x| < q/4 → 0
    ring(C.bad, Math.PI, Math.PI, R - 0.6, R + 0.0, 0.35); // otherwise → 1
    root.add(label('near 0 → bit <b>0</b>', [0, R * 0.25, 0], 'b1 big'));
    root.add(label('near q/2 → bit <b>1</b>', [0, -R * 0.25, 0], 'red big'));
    // Ticks: one per number for small q, else about 48 ticks. Numbers every 10 (small q).
    const small = q <= 120, step = small ? 1 : Math.ceil(q / 48);
    for (let x = 0; x < q; x += step) {
      const major = small ? x % 10 === 0 : false;
      root.add(line([at(x, q, R + 0.05), at(x, q, R + (major ? 0.9 : 0.4))], { color: C.white, opacity: major ? 0.9 : 0.35 }));
      if (major && x && Math.abs(x - q / 2) > 4) root.add(label(String(x), at(x, q, R + 1.6), 'small'));
    }
    // The two boundaries between the halves: at q/4 and 3q/4.
    root.add(line([at(q / 4, q, R + 0.3), at((3 * q) / 4, q, R + 0.3)], { color: C.white, dashed: true, opacity: 0.45 }));
    root.add(label(`boundary ⌊q/4⌉ = ${Math.round(q / 4)}`, at(q / 4, q, R + 3.2), 'small'));
    root.add(label(`boundary ⌊3q/4⌉ = ${Math.round((3 * q) / 4)}`, at((3 * q) / 4, q, R + 3.4), 'small'));
    root.add(label('<b>0</b> (= q)', at(0, q, R + 1.7), 'b1'));
    root.add(label(`<b>⌊q/2⌉ = ${Math.round(q / 2)}</b>`, at(q / 2, q, R + 1.7), 'red'));
    // Direction: counting up goes clockwise.
    const pts = []; for (let i = 0; i <= 20; i++) pts.push(at(q * 0.06 + (q * 0.08 * i) / 20, q, R + 3));
    root.add(line(pts, { color: C.white, opacity: 0.7 }));
    const tip = at(q * 0.14, q, R + 3), back = at(q * 0.13, q, R + 3);
    root.add(line([tip, [back[0] + (tip[1] - back[1]) * 0.6, back[1] - (tip[0] - back[0]) * 0.6, 0]], { color: C.white, opacity: 0.7 }));
    root.add(line([tip, [back[0] - (tip[1] - back[1]) * 0.6, back[1] + (tip[0] - back[0]) * 0.6, 0]], { color: C.white, opacity: 0.7 }));
    root.add(label('+1 each tick', at(q * 0.1, q, R + 4.3), 'small'));
    root.add(label(`after ${q - 1} comes 0 again`, at(q * 0.93, q, R + 4.6), 'small'));
  }
  // Bars: counts per bin, drawn outward from the ring.
  function bars(hist, q, color, { scale = 1, z = 0, r0 = R + 0.1, widthFrac = 0.8, shift = 0 } = {}) {
    const bins = hist.length, max = Math.max(1, ...hist);
    const geo = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
    const mesh = new THREE.InstancedMesh(geo, mat, bins);
    const m = new THREE.Matrix4(), qn = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
    let n = 0;
    hist.forEach((c, i) => {
      if (!c) return;
      const h = Math.max(0.15, (c / max) * 6 * scale), x = ((i + 0.5 + shift) / bins) * q, a = ang(x, q);
      const w = Math.max(0.05, ((2 * Math.PI * (r0 + h / 2)) / bins) * widthFrac);
      pos.set((r0 + h / 2) * Math.cos(a), (r0 + h / 2) * Math.sin(a), z);
      qn.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a);
      sc.set(h, w, 0.5);
      mesh.setMatrixAt(n++, m.compose(pos, qn, sc));
    });
    mesh.count = n;
    dyn.add(mesh);
  }
  const histogram = (vals, q, bins = 128) => {
    const h = new Array(bins).fill(0);
    for (const v of vals) h[Math.min(bins - 1, Math.floor((((v % q) + q) % q) / q * bins))]++;
    return h;
  };
  return {
    frame, bars, histogram, at, ang, dyn, R,
    clearDyn: () => clear(dyn),
    marker: (x, q, color, r = 0.55) => { const b = ball(at(x, q, R - 0.3, 0.4), { color, r }); dyn.add(b); return b; },
    hand: (x, q, color) => dyn.add(line([[0, 0, 0.3], at(x, q, R - 0.8, 0.3)], { color })),
    centered,
  };
}
