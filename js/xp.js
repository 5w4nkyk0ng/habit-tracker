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

const burst = (from) => {
  const [x, y] = center(from);
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2;
    const far = 56 + (i % 3) * 28;
    play(spawn('xp-spark', x, y), [
      { transform: at(0, 0, 0.5), opacity: 1 },
      { transform: at(Math.cos(angle) * far, Math.sin(angle) * far + 24, 0.3), opacity: 0 },
    ], { duration: 1000, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  }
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
    const up = level > levelOf(before.current).level;
    before.current = shown;
    // Large jumps come from an import, not from ticking.
    if (gained <= 0 || gained > 10 * XP_PER_TICK) return;
    if (up) notify(t.levelUp(level));
    if (reduced.matches) return;
    ref.current.animate([{ transform: 'scale(1)' }, { transform: `scale(${up ? 1.16 : 1.05})` }, { transform: 'scale(1)' }], {
      duration: up ? 700 : 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    });
    if (up) burst(ref.current);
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
