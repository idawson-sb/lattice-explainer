// Tabs: each chapter makes its scene the first time it opens.
// Only the open chapter renders; the others stop their loops.
import * as lattice from './ch/lattice.js';
import * as babai from './ch/babai.js';
import * as lll from './ch/lll.js';
import * as lwe from './ch/lwe.js';
import * as regev from './ch/regev.js';
import * as mlkem from './ch/mlkem.js';
import * as mldsa from './ch/mldsa.js';
import * as x25519 from './ch/x25519.js';
import * as hybrid from './ch/hybrid.js';
import * as mike from './ch/mike.js';
import { addTips } from './tips.js';

// Credit to the author of the source notes, shown at the top of every chapter.
// A chapter with other sources (MIKE) exports its own `credit`, which replaces this one.
const CREDIT = `<div class="credit">This explainer is based on
  <a href="https://cryptography101.ca/wp-content/uploads/lattice-based-cryptography.pdf" target="_blank" rel="noopener"><b>“A Gentle Introduction to Lattice-Based Cryptography”</b></a>
  by <b>Alfred Menezes</b>, University of Waterloo
  (<a href="https://cryptography101.ca/" target="_blank" rel="noopener">cryptography101.ca</a>).
  The structure, examples and section numbers come from his notes. Please read the original.
  Professor Menezes did not make or review this site; any errors are ours.</div>`;

const chapters = [lattice, babai, lll, lwe, regev, mlkem, mldsa, x25519, hybrid, mike];
const tabs = document.getElementById('tabs'), root = document.getElementById('chapters');
const state = new Map();

chapters.forEach((ch, i) => {
  const b = document.createElement('button');
  b.innerHTML = `<span class="n">${i + 1}</span>${ch.title}`;
  b.onclick = () => { location.hash = ch.id; };
  tabs.appendChild(b);
  const sec = document.createElement('section');
  sec.className = 'chapter';
  sec.innerHTML = `<div class="text">${ch.credit ?? CREDIT}${ch.html}</div><div class="stage"></div>`;
  root.appendChild(sec);
  addTips(sec.querySelector('.text'), ch.glossary);
  state.set(ch.id, { ch, b, sec, stage: null });
});

function show(id) {
  if (!state.has(id)) id = chapters[0].id;
  for (const [k, s] of state) {
    const on = k === id;
    s.b.classList.toggle('on', on);
    s.sec.classList.toggle('on', on);
    if (!on) { s.stage?.stop(); continue; }
    if (!s.stage) {
      try { s.stage = s.ch.init(s.sec.querySelector('.text'), s.sec.querySelector('.stage')); }
      catch (e) { console.error(e); s.sec.querySelector('.stage').textContent = 'Error: ' + e.message; }
    }
    s.stage?.start();
  }
}
addEventListener('hashchange', () => show(location.hash.slice(1)));
show(location.hash.slice(1));
