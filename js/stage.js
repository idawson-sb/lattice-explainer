// A small wrapper around a three.js scene: renderer, camera, orbit controls,
// HTML labels and drawing helpers. Each chapter owns one stage.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

export { THREE };

export const C = {
  bg: 0x0b0f17, grid: 0x1e293b, point: 0x94a3b8, b1: 0x4ade80, b2: 0x60a5fa, target: 0xf87171,
  babai: 0xfacc15, good: 0x4ade80, bad: 0xf87171, purple: 0xa78bfa, teal: 0x2dd4bf, orange: 0xfb923c,
  pink: 0xf472b6, white: 0xe2e8f0, dim: 0x475569,
};

// Users who ask the system for less motion get the end state of each animation at once.
export const REDUCED_MOTION = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createStage(el, { camPos = [0, 0, 40], target = [0, 0, 0], fov = 45, rotate = true, up = null } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(C.bg);
  el.appendChild(renderer.domElement);
  const labels = new CSS2DRenderer();
  labels.domElement.className = 'labels';
  el.appendChild(labels.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 5000);
  camera.position.set(...camPos);
  if (up) camera.up.set(...up); // must be set before OrbitControls reads it
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...target);
  controls.enableDamping = true;
  controls.enableRotate = rotate;
  controls.screenSpacePanning = true;
  scene.add(new THREE.AmbientLight(0xffffff, 0.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(20, 30, 40);
  scene.add(sun);

  const tickers = [];
  let running = false;
  const resize = () => {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h); labels.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(el);
  const loop = (t) => {
    if (!running) return;
    requestAnimationFrame(loop);
    controls.update();
    for (const f of tickers) f(t);
    renderer.render(scene, camera);
    labels.render(scene, camera);
  };

  // Map a pointer event to the z = 0 plane (for click-to-place in 2D chapters).
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  function onPlaneClick(cb) {
    let down = null;
    renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    renderer.domElement.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const p = new THREE.Vector3();
      if (ray.ray.intersectPlane(plane, p)) cb([p.x, p.y]);
    });
  }

  return {
    scene, camera, controls, renderer,
    onTick: (f) => tickers.push(f),
    onPlaneClick,
    start() { if (!running) { running = true; resize(); requestAnimationFrame(loop); } },
    stop() { running = false; },
  };
}

// ---------- drawing helpers ----------
const sphereGeo = new THREE.SphereGeometry(1, 20, 14);

export function points(positions, { color = C.point, r = 0.22, opacity = 1 } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.4, transparent: opacity < 1, opacity });
  const mesh = new THREE.InstancedMesh(sphereGeo, mat, Math.max(1, positions.length));
  const m = new THREE.Matrix4();
  positions.forEach((p, i) => { m.makeScale(r, r, r).setPosition(p[0], p[1], p[2] || 0); mesh.setMatrixAt(i, m); });
  mesh.count = positions.length;
  return mesh;
}
export function ball(p, { color = C.target, r = 0.35, opacity = 1 } = {}) {
  const mesh = new THREE.Mesh(sphereGeo, new THREE.MeshStandardMaterial({ color, roughness: 0.3, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 }));
  mesh.scale.setScalar(r);
  mesh.position.set(p[0], p[1], p[2] || 0);
  return mesh;
}
export function arrow(from, to, color, head = 0.8) {
  const a = new THREE.Vector3(from[0], from[1], from[2] || 0), b = new THREE.Vector3(to[0], to[1], to[2] || 0);
  const dir = b.clone().sub(a), len = dir.length();
  const h = Math.min(head, len * 0.4);
  const helper = new THREE.ArrowHelper(dir.normalize(), a, len, color, h, h * 0.55);
  helper.line.material.linewidth = 2;
  return helper;
}
export function line(pts, { color = C.white, dashed = false, opacity = 1 } = {}) {
  const g = new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2] || 0)));
  const mat = dashed
    ? new THREE.LineDashedMaterial({ color, dashSize: 0.5, gapSize: 0.3, transparent: true, opacity })
    : new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity });
  const l = new THREE.Line(g, mat);
  if (dashed) l.computeLineDistances();
  return l;
}
export function polygon(pts, { color = C.b1, opacity = 0.18, z = -0.01 } = {}) {
  const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
  mesh.position.z = z;
  const group = new THREE.Group();
  group.add(mesh, line([...pts, pts[0]], { color, opacity: 0.9 }));
  return group;
}
export function label(text, p, cls = '') {
  const div = document.createElement('div');
  div.className = 'lbl ' + cls;
  div.innerHTML = text;
  const o = new CSS2DObject(div);
  o.position.set(p[0], p[1], p[2] || 0);
  return o;
}
export function box(size, { color = C.dim, opacity = 1, wire = false } = {}) {
  const geo = new THREE.BoxGeometry(...size);
  if (wire) return new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, transparent: opacity < 1, opacity, roughness: 0.5 }));
}
export function clear(group) {
  for (const c of [...group.children]) {
    group.remove(c);
    c.traverse?.((o) => {
      if (o.isCSS2DObject) o.element.remove();
      if (o.geometry && o.geometry !== sphereGeo) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
  }
}
// Lattice points of row basis B inside |x|,|y| <= R.
export function latticePoints(B, R, N = 40) {
  const out = [];
  for (let a = -N; a <= N; a++) for (let b = -N; b <= N; b++) {
    const x = a * B[0][0] + b * B[1][0], y = a * B[0][1] + b * B[1][1];
    if (Math.abs(x) <= R && Math.abs(y) <= R) out.push([x, y, 0]);
  }
  return out;
}
export function axes(R, color = C.grid) {
  const g = new THREE.Group();
  g.add(line([[-R, 0], [R, 0]], { color }), line([[0, -R], [0, R]], { color }));
  return g;
}
