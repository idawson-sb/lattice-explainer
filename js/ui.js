// Small helpers for the text panel.
export const $ = (root, sel) => root.querySelector(sel);
export const $$ = (root, sel) => [...root.querySelectorAll(sel)];

// Connect <input type=range data-k="name"> with a sibling <output>. Returns a value getter.
export function bindSliders(root, onChange) {
  const get = {};
  for (const el of $$(root, 'input[type=range][data-k]')) {
    const out = el.parentElement.querySelector('output');
    const fmt = el.dataset.fmt === 'pow2' ? (v) => 2 ** v : (v) => +v;
    const upd = () => { if (out) out.textContent = fmt(+el.value); };
    upd();
    Object.defineProperty(get, el.dataset.k, { get: () => fmt(+el.value), enumerable: true });
    el.addEventListener('input', () => { upd(); onChange?.(el.dataset.k); });
  }
  return get;
}
export function legend(stageEl, items) {
  const d = document.createElement('div');
  d.className = 'legend';
  d.innerHTML = items.map(([c, t]) => `<div><i style="background:${c}"></i>${t}</div>`).join('');
  stageEl.appendChild(d);
  return d;
}
export function hint(stageEl, text) {
  const d = document.createElement('div');
  d.className = 'hint';
  d.textContent = text;
  stageEl.appendChild(d);
  return d;
}
export const fmt = (x, d = 2) => (Number.isInteger(x) ? String(x) : x.toFixed(d));
export const vec = (v, d = 2) => `(${v.map((x) => fmt(x, d)).join(', ')})`;
