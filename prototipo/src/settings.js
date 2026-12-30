// The volumes in the settings: one row for each sound, in the sections of mixer.js.
import { GROUPS, MAX, Mixer, NAMES } from './mixer.js';

const SAVED = 'noha-sound';
/** A speaker, with waves or a cross depending on aria-pressed. For buttons of the class `silence`. */
export const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path class="on" d="M15.500 9q2.300 3 0 6M18.200 6.500q4.300 5.500 0 11"/><path class="off" d="M16 9.500l5 5m0-5l-5 5"/></svg>';
const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } }; // storage may be blocked: the defaults are used
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* it lasts until the page is closed */ } };

/** Fills `place` with the sections and connects them to `sound`. Returns { reset, unmute }. */
export function createVolumes(place, sound) {
  const mixer = new Mixer(read(SAVED)), rows = {}, sections = [];
  let sampled = 0;

  const silencer = (label) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'silence'; b.innerHTML = ICON; b.setAttribute('aria-label', label); return b; };
  const pressed = (button, on) => button.setAttribute('aria-pressed', String(on));
  function show() {
    for (const name of NAMES) {
      const { input, output, button } = rows[name], v = mixer.volume(name), muted = mixer.muted(name) || v === 0;
      input.value = v; input.style.setProperty('--v', `${(v / MAX) * 100}%`); input.setAttribute('aria-valuetext', muted ? 'Silenciado' : `${v}%`); output.textContent = `${v}%`;
      pressed(button, muted); button.parentElement.classList.toggle('muted', muted); sound.volume(name, mixer.gain(name));
    }
    for (const { button, names } of sections) pressed(button, names.every((name) => mixer.gain(name) === 0));
  }
  const changed = () => { show(); write(SAVED, mixer.save()); };
  /** Dragging sends dozens of changes a second: the sample does not start over with each one. */
  const sample = (name) => { const now = performance.now(); if (now - sampled < 450) return; sampled = now; sound.sample(name); };

  for (const { title, sounds } of GROUPS) {
    const section = document.createElement('section'), head = document.createElement('header'), h = document.createElement('h3'), all = silencer(`Silenciar toda la sección ${title}`), names = sounds.map(([name]) => name);
    h.textContent = title; all.dataset.group = ''; head.append(h, all); section.append(head); sections.push({ button: all, names });
    all.onclick = () => { const mute = names.some((name) => mixer.gain(name) > 0); for (const name of names) { if (!mute && mixer.volume(name) === 0) mixer.set(name, 100); mixer.mute(name, mute); } changed(); };
    for (const [name, label] of sounds) {
      const row = document.createElement('div'), text = document.createElement('label'), input = document.createElement('input'), output = document.createElement('output'), button = silencer(`Silenciar ${label}`);
      row.className = 'volume'; row.dataset.sound = name; text.textContent = label; text.htmlFor = input.id = `volume-${name}`; output.htmlFor = input.id;
      Object.assign(input, { type: 'range', min: 0, max: MAX, step: 5 });
      input.oninput = () => { mixer.set(name, Number(input.value)); changed(); sample(name); };
      button.onclick = () => { if (mixer.gain(name) > 0) { mixer.mute(name, true); changed(); } else { unmute(name); sample(name); } };
      row.append(text, output, input, button); section.append(row); rows[name] = { input, output, button };
    }
    place.append(section);
  }
  show();
  const unmute = (name) => { if (mixer.gain(name) > 0) return; if (mixer.volume(name) === 0) mixer.set(name, 100); mixer.mute(name, false); changed(); };
  return { reset() { mixer.reset(); changed(); }, unmute };
}
