// ADHD mode: the level display in the header and the XP that fly into it.
import { html, useEffect, useRef, useState } from '../vendor/preact-htm.js';
import { Bar, useApp } from './ui.js';
import { XP_PER_TICK, levelOf, totalXp } from './model.js';

const FLIGHT = 700;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const center = (el) => {
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
};
const spawn = (className, x, y, text = '') => {
  const el = Object.assign(document.createElement('span'), { className, textContent: text });
  el.setAttribute('aria-hidden', 'true');
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  document.body.append(el);
  return el;
};
const play = (el, frames, options) => {
  el.animate(frames, { fill: 'both', ...options }).finished.finally(() => el.remove());
};
const at = (x, y, scale = 1) => `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${scale})`;

/** Sparks and "+10 XP" fly in an arc from the ticked box to the level bar. */
export const flyXp = (from) => {
  const target = document.querySelector('.xp .bar');
  if (!target || reduced.matches) return;
  const [x, y] = center(from);
  const [tx, ty] = center(target);
  const dx = tx - x;
  const dy = ty - y;
  play(spawn('xp-label', x, y, `+${XP_PER_TICK} XP`), [
    { transform: at(0, 0, 0.6), opacity: 0 },
    { transform: at(24, -28), opacity: 1, offset: 0.25, easing: 'cubic-bezier(0.5, 0, 0.7, 0.4)' },
    { transform: at(dx, dy, 0.5), opacity: 0.2 },
  ], { duration: FLIGHT });
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const [bx, by] = [Math.cos(angle) * 32, Math.sin(angle) * 32];
    play(spawn('xp-spark', x, y), [
      { transform: at(0, 0, 0.4), opacity: 1, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      { transform: at(bx, by), opacity: 1, offset: 0.35, easing: 'cubic-bezier(0.5, 0, 0.8, 0.5)' },
      { transform: at(dx, dy, 0.5), opacity: 0.6 },
    ], { duration: FLIGHT - 100, delay: i * 25 });
  }
};

const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const BANG = 750; // ms until the old number bursts
const LENGTH = 2700;

/** Full screen moment: the old number trembles, shatters, and the new one comes out of the blast. */
const explode = (from, to) => {
  document.querySelector('.levelup')?.remove();
  const stage = document.createElement('div');
  stage.className = 'levelup';
  stage.setAttribute('aria-hidden', 'true');
  const add = (className, text = '') => {
    const el = Object.assign(document.createElement('span'), { className, textContent: text });
    stage.append(el);
    return el;
  };
  const run = (el, frames, options) => el.animate(frames, { fill: 'both', easing: OUT, ...options });
  document.body.append(stage);

  run(add('levelup-veil'), [{ opacity: 0 }, { opacity: 0.94, offset: 0.1 }, { opacity: 0.94, offset: 0.82 }, { opacity: 0 }], {
    duration: LENGTH, easing: 'linear',
  });

  const old = add('levelup-number', from);
  const shake = [0, -6, 7, -9, 10, -12, 13].map((x, i) => ({
    transform: `translate(${x}px, ${i % 2 ? 4 : -4}px) rotate(${x / 4}deg) scale(${1 + i * 0.04})`, opacity: 1, offset: 0.3 + i * 0.11,
  }));
  run(old, [{ transform: 'scale(0.5)', opacity: 0, offset: 0 }, ...shake, { transform: 'scale(1.26)', opacity: 1, offset: 0.99 }, { transform: 'scale(1.26)', opacity: 0, offset: 1 }], {
    duration: BANG, easing: 'linear',
  }).finished.then(() => old.remove(), () => {});

  // Shards: the old number again, cut into wedges that fly apart.
  const reach = Math.hypot(innerWidth, innerHeight) / 2;
  const wedges = 10;
  for (let i = 0; i < wedges; i++) {
    const [a, b] = [i, i + 1].map((n) => (n / wedges) * Math.PI * 2);
    const edge = (angle) => `${50 + Math.cos(angle) * 90}% ${50 + Math.sin(angle) * 90}%`;
    const shard = add('levelup-number', from);
    shard.style.clipPath = `polygon(50% 50%, ${edge(a)}, ${edge(b)})`;
    const mid = (a + b) / 2;
    const far = reach * (0.6 + (i % 3) * 0.2);
    run(shard, [
      { transform: 'scale(1.26)', opacity: 1 },
      { transform: `translate(${Math.cos(mid) * far}px, ${Math.sin(mid) * far}px) rotate(${i % 2 ? 160 : -160}deg) scale(0.7)`, opacity: 0 },
    ], { duration: 1100, delay: BANG, fill: 'forwards' });
    shard.animate([{ visibility: 'hidden' }, { visibility: 'hidden' }], { duration: BANG });
  }

  for (let i = 0; i < 2; i++)
    run(add('levelup-ring'), [{ transform: 'scale(0)', opacity: 0.9 }, { transform: `scale(${(reach * 2.2) / 100})`, opacity: 0 }], {
      duration: 1100, delay: BANG + i * 140,
    });

  for (let i = 0; i < 72; i++) {
    const angle = Math.random() * Math.PI * 2;
    const far = reach * (0.25 + Math.random() * 0.85);
    const [x, y] = [Math.cos(angle) * far, Math.sin(angle) * far];
    const size = 0.5 + Math.random() * 1.3;
    run(add('levelup-spark'), [
      { transform: 'scale(0)', opacity: 1 },
      { transform: `translate(${x * 0.85}px, ${y * 0.85}px) scale(${size})`, opacity: 1, offset: 0.6 },
      { transform: `translate(${x}px, ${y + 48}px) scale(${size * 0.3})`, opacity: 0 },
    ], { duration: 1100 + Math.random() * 500, delay: BANG });
  }

  const label = add('levelup-label', 'Level');
  run(label, [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.82 }, { opacity: 0 }], { duration: LENGTH, easing: 'linear' });
  run(add('levelup-number new', to), [
    { transform: 'scale(0.1)', opacity: 0 },
    { transform: 'scale(1.35)', opacity: 1, offset: 0.16 },
    { transform: 'scale(1.1)', opacity: 1, offset: 0.36 },
    { transform: 'scale(1.1)', opacity: 1, offset: 0.8 },
    { transform: 'scale(1.3)', opacity: 0 },
  ], { duration: LENGTH - BANG - 60, delay: BANG + 60, easing: 'ease-out' }).finished.then(() => stage.remove(), () => {});
};

export const XpBar = () => {
  const { state, t, notify } = useApp();
  const xp = totalXp(state);
  const latest = useRef(xp);
  const before = useRef(xp);
  const ref = useRef(null);
  const [shown, setShown] = useState(xp); // follows once the sparks have landed

  useEffect(() => {
    const gained = xp > latest.current;
    latest.current = xp;
    if (gained && !reduced.matches) setTimeout(() => setShown(latest.current), FLIGHT);
    else setShown(xp);
  }, [xp]);

  const { level, into, need } = levelOf(shown);
  useEffect(() => {
    const gained = shown - before.current;
    const old = levelOf(before.current).level;
    const up = level > old;
    before.current = shown;
    // Large jumps come from an import, not from ticking.
    if (gained <= 0 || gained > 10 * XP_PER_TICK) return;
    if (up) notify(t.levelUp(level));
    if (reduced.matches) return;
    ref.current.animate([{ transform: 'scale(1)' }, { transform: `scale(${up ? 1.16 : 1.05})` }, { transform: 'scale(1)' }], {
      duration: up ? 700 : 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    });
    if (up) explode(old, level);
  }, [shown]);

  return html`
    <div class="xp" ref=${ref}>
      <b>${t.level(level)}</b>
      <span role="progressbar" aria-label=${t.level(level + 1)} aria-valuemin="0" aria-valuemax=${need} aria-valuenow=${into}>
        <${Bar} key=${level} value=${into / need} />
      </span>
      <span class="tabular">${into}/${need} XP</span>
    </div>`;
};
