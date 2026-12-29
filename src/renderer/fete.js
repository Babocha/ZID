/*
 * ZID — les petites animations et les sons.
 * Les sons sont fabriqués ici, sans fichier : des notes pincées, un peu comme un oud.
 * Tout se coupe dans Réglages, « Animations », « Sons » et « Sa voix ».
 */
'use strict';
const FX = { ctx: null, last: {} };
const fxOn = (k) => S.state.settings.fx[k];

function notes(list, volume = 0.16) {
  if (!fxOn('sound') || AD.playing) return;
  const c = FX.ctx = FX.ctx || new AudioContext();
  c.resume();
  for (const [freq, at, long = 0.7] of list) {
    const t = c.currentTime + 0.02 + at;
    for (const [mult, part] of [[1, 1], [2, 0.35], [3, 0.12]]) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.value = freq * mult;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(volume * part, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + long / mult);
      o.connect(g).connect(c.destination);
      o.start(t); o.stop(t + long);
    }
  }
}
const SOUND = {
  tick: () => notes([[587.3, 0, 0.35], [880, 0.08, 0.5]], 0.1),
  // une montée en hijaz : ré, mi bémol, fa dièse, sol, la, ré
  day: () => notes([[293.7, 0], [311.1, 0.13], [370, 0.26], [392, 0.39], [440, 0.52], [587.3, 0.72, 1.6], [293.7, 0.72, 1.6], [440, 0.76, 1.6]]),
  gift: () => notes([[392, 0, 0.9], [587.3, 0.16, 1.2]], 0.12),
  coin: () => notes([[1318, 0, 0.25], [1760, 0.07, 0.4], [1568, 0.3, 0.25], [2093, 0.37, 0.45]], 0.05),
};

// Une phrase au hasard, jamais deux fois la même de suite
function randomLine(kind) {
  let r, i = 0;
  const voices = fxOn('voice') && hajaOn() && !AD.playing;
  // Avec une seule phrase enregistrée, on alterne avec les phrases écrites
  const pick = () => { const seed = Math.floor(Math.random() * 1000); return voices && (HJ.VOICED[kind].length > 1 || seed % 2) ? HJ.voiced(kind, S.state, seed) : HJ.speak(kind, S.state, {}, seed); };
  do r = pick(); while (r.text === FX.last[kind] && ++i < 20);
  FX.last[kind] = r.text;
  return r;
}
// Sa voix, un peu après les notes de musique
function talk(said, delay) {
  clearTimeout(FX.talk); if (FX.voice) FX.voice.pause();
  if (!said.file) return;
  FX.voice = new Audio(`../assets/voix/${said.file}`);
  FX.voice.volume = 0.9;
  FX.talk = setTimeout(() => { if (!AD.playing) FX.voice.play().catch((e) => console.error('Voix : lecture impossible', e)); }, delay);
}
const sensHtml = (said) => (said.sens ? `<div class="party-sens">${esc(said.sens)}</div>` : '');

function stars(n) {
  const rnd = (a, b) => (a + Math.random() * (b - a)).toFixed(2);
  return Array.from({ length: n }, () => `<i style="left:${rnd(0, 100)}%;--s:${rnd(10, 26)}px;--d:${rnd(2.4, 4.4)}s;--w:${rnd(0, 1.4)}s;--r:${rnd(-260, 260)}deg;--x:${rnd(-60, 60)}px"></i>`).join('');
}

/* ---------- La grande fête : journée finie, ou objectif d'épargne atteint ---------- */
function party(kind = 'fini') {
  const said = randomLine(kind);
  SOUND.day(); talk(said, fxOn('sound') ? 1300 : 200);
  if (!fxOn('anim')) return;
  partyEnd();
  const el = document.createElement('div');
  el.id = 'party'; el.className = 'party';
  el.innerHTML = `<div class="party-stars">${stars(46)}</div>
    <div class="party-in">${hajaOn() ? hajaImg(said.pose) : `<div class="ring-ok">${icon('check')}</div>`}
      <div class="party-say" role="status">${hajaOn() ? `<div class="haja-name">${esc(S.state.settings.haja.name)}</div>` : ''}${esc(hajaOn() ? said.text : kind === 'fini' ? tr('Tout est fait. Bravo !') : tr('Objectif atteint. Bravo !'))}${hajaOn() ? sensHtml(said) : ''}</div></div>`;
  el.addEventListener('click', partyEnd);
  document.body.append(el);
  party._t = setTimeout(partyEnd, 7500);
}
function partyEnd() {
  clearTimeout(party._t);
  const el = $('#party'); if (!el) return;
  el.removeAttribute('id'); el.classList.add('out');
  setTimeout(() => el.remove(), 350);
}
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') partyEnd(); });

/* ---------- La petite bulle : elle passe la tête, dit un mot, et repart ---------- */
function hajaPop(kind) {
  if (!hajaOn()) return;
  const said = randomLine(kind), old = $('#haja-pop'); if (old) old.remove();
  const el = document.createElement('div');
  el.id = 'haja-pop'; el.className = 'haja-pop';
  el.innerHTML = `<div class="party-say" role="status">${esc(said.text)}${sensHtml(said)}</div>${hajaImg(said.pose)}`;
  talk(said, 700);
  document.body.append(el);
  clearTimeout(hajaPop._t); hajaPop._t = setTimeout(() => el.remove(), 4300);
}
