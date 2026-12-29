// ADHD mode: the level display in the header and the XP that fly into it.
import { html, useEffect, useRef, useState } from '../vendor/preact-htm.js';
import { Bar, Icon, useApp } from './ui.js';
import { XP_PER_TICK, levelOf, totalXp } from './model.js';
import { ROWS, cellsOf, pixelShape } from './pixel.js';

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

/* ---------- level up ---------- */

const BANG = 1100; // the old number bursts
const SLAM = 1560; // the new number hits the screen
const LENGTH = 4400;
const COLORS = ['#80ff20', '#c8ff5a', '#ffd23f', '#ff8a1f', '#ff4d3d', '#fff3c4'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const pixelSvg = (className, text) => {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const path = document.createElementNS(ns, 'path');
  const { d, viewBox } = pixelShape(text);
  svg.setAttribute('class', `pixel ${className}`);
  svg.setAttribute('viewBox', viewBox);
  svg.dataset.text = text;
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
};

const shake = (elements, strength, duration, delay = 0) => {
  const steps = Math.round(duration / 45);
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const s = strength * (1 - i / steps);
    const r = () => (Math.random() * 2 - 1) * s;
    return { transform: `translate(${r()}px, ${r()}px) rotate(${r() / 14}deg)` };
  });
  for (const el of elements) el?.animate(frames, { duration, delay, composite: 'add' });
};

/**
 * Full screen moment: the old number charges up, bursts into its blocks, the new one slams in
 * and fireworks follow. Only one bright flash, so nothing strobes.
 */
const explode = (from, to) => {
  document.querySelector('.levelup')?.remove();
  const stage = document.createElement('div');
  stage.className = 'levelup';
  stage.setAttribute('aria-hidden', 'true');
  const add = (el, className) => {
    if (className) el.className = className;
    stage.append(el);
    return el;
  };
  const veil = add(document.createElement('span'), 'levelup-veil');
  const rays = add(document.createElement('span'), 'levelup-rays');
  const canvas = add(document.createElement('canvas'));
  const oldNumber = add(pixelSvg('levelup-number', String(from)));
  const newNumber = add(pixelSvg('levelup-number new', String(to)));
  const title = add(document.createElement('div'), 'levelup-title');
  for (const char of 'LEVEL UP') title.append(char === ' ' ? document.createElement('i') : pixelSvg('', char));
  const flash = add(document.createElement('span'), 'levelup-flash');
  document.body.append(stage);

  const w = innerWidth;
  const h = innerHeight;
  const ratio = Math.min(2, devicePixelRatio || 1);
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  const reach = Math.hypot(w, h) / 2;
  const run = (el, frames, options) => el.animate(frames, { fill: 'both', ...options });

  /* the page and the numbers */
  const page = [document.querySelector('main'), ...document.querySelectorAll('.brand, .xp, .top nav')];
  const wobble = [...page, canvas, title];
  shake(page, 5, BANG);
  shake(wobble, 34, 900, BANG);
  shake(wobble, 26, 700, SLAM);
  for (const t of [2150, 2550, 2950]) shake(wobble, 11, 360, t);

  run(veil, [{ opacity: 0 }, { opacity: 0.8, offset: 0.12 }, { opacity: 0.8, offset: 0.84 }, { opacity: 0 }], { duration: LENGTH });
  run(oldNumber, [
    { transform: 'scale(0.2)', opacity: 0 },
    ...Array.from({ length: 20 }, (_, i) => {
      const s = 2 + i * 1.1;
      return { transform: `translate(${i % 2 ? s : -s}px, ${i % 3 ? s / 2 : -s / 2}px) rotate(${i % 2 ? s / 3 : -s / 3}deg) scale(${0.8 + i * 0.025})`, opacity: 1, offset: 0.14 + i * 0.044 };
    }),
    { transform: 'scale(1.3)', opacity: 1, offset: 0.99 },
    { transform: 'scale(1.3)', opacity: 0 },
  ], { duration: BANG });
  run(flash, [{ opacity: 0 }, { opacity: 0.85, offset: 0.1 }, { opacity: 0 }], { duration: 480, delay: BANG - 40 });
  run(rays, [
    { transform: 'rotate(0deg) scale(0.2)', opacity: 0 },
    { transform: 'rotate(30deg) scale(1)', opacity: 0.5, offset: 0.2 },
    { transform: 'rotate(110deg) scale(1)', opacity: 0.5, offset: 0.8 },
    { transform: 'rotate(140deg) scale(1.2)', opacity: 0 },
  ], { duration: LENGTH - SLAM, delay: SLAM });
  run(newNumber, [
    { transform: 'scale(7) rotate(-14deg)', opacity: 0, easing: 'ease-in' },
    { transform: 'scale(0.82) rotate(0deg)', opacity: 1, offset: 0.08, easing: 'ease-out' },
    { transform: 'scale(1.25) rotate(3deg)', opacity: 1, offset: 0.16 },
    ...[1, 1.14, 1, 1.14, 1, 1.14, 1].map((s, i) => ({ transform: `scale(${s}) rotate(${i % 2 ? -3 : 3}deg)`, opacity: 1, offset: 0.25 + i * 0.09 })),
    { transform: 'scale(1.1)', opacity: 1, offset: 0.86 },
    { transform: 'scale(1.9)', opacity: 0 },
  ], { duration: LENGTH - SLAM + 180, delay: SLAM - 180 });
  [...title.children].forEach((el, i) => {
    run(el, [{ transform: 'translateY(-60vh) rotate(-40deg)', opacity: 0 }, { transform: 'translateY(12px)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], {
      duration: 420, delay: SLAM + 120 + i * 55, easing: 'ease-out',
    });
    el.animate([{ translate: '0 0' }, { translate: '0 -14px' }, { translate: '0 0' }], { duration: 420, delay: SLAM + 760 + i * 55, iterations: 4 });
  });
  run(title, [{ opacity: 1 }, { opacity: 0 }], { duration: 380, delay: LENGTH - 640 });

  /* blocks, sparks and shock waves */
  const bits = [];
  const rings = [];
  const [cx, cy] = [w / 2, h / 2];
  const boom = (x, y, count, power, colors = COLORS) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = power * (0.15 + Math.random());
      bits.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, size: 4 + Math.random() * 12, color: pick(colors), life: 0, max: 0.8 + Math.random() * 1.1, spin: Math.random() * 12 - 6 });
    }
  };
  const ring = (x, y, speed, color) => rings.push({ x, y, r: 0, speed, color });
  const crowd = w < 641 ? 0.6 : 1;
  const events = [
    [BANG, () => {
      const { cells, width } = cellsOf(from);
      const cell = oldNumber.clientHeight / (ROWS + 2);
      for (const [x, y] of cells) {
        const dx = (x + 0.5 - width / 2) * cell;
        const dy = (y + 0.5 - ROWS / 2) * cell;
        const v = 5 + Math.random() * 5;
        bits.push({ x: cx + dx * 1.3, y: cy + dy * 1.3, vx: dx * v, vy: dy * v - 260, size: cell * 1.3, color: '#80ff20', life: 0, max: 1.8, spin: Math.random() * 10 - 5, block: true });
      }
      boom(cx, cy, 260 * crowd, reach * 1.9);
      ['#ffffff', '#80ff20', '#ffd23f'].forEach((c, i) => ring(cx, cy, reach * (2.6 - i * 0.6), c));
    }],
    [SLAM, () => { boom(cx, cy, 160 * crowd, reach * 1.5); ring(cx, cy, reach * 2.2, '#ff8a1f'); }],
    ...[1900, 2150, 2350, 2550, 2750, 2950, 3150, 3350].map((t, i) => [t, () => {
      const x = w * (i % 2 ? 0.62 + Math.random() * 0.33 : 0.05 + Math.random() * 0.33);
      const y = h * (0.12 + Math.random() * 0.6);
      boom(x, y, 60 * crowd, reach * 0.75, [pick(COLORS), pick(COLORS), '#ffffff']);
      ring(x, y, reach * 0.8, pick(COLORS));
    }]),
  ];
  const start = performance.now();
  let last = start;
  const draw = (now) => {
    if (!stage.isConnected) return;
    const time = now - start;
    const dt = Math.min(0.04, Math.max(0, now - last) / 1000);
    last = now;
    while (events.length && events[0][0] <= time) events.shift()[1]();
    // charge: sparks are pulled into the old number
    if (time < BANG - 150)
      for (let i = 0; i < 3; i++) {
        const angle = Math.random() * Math.PI * 2;
        bits.push({ x: cx + Math.cos(angle) * reach, y: cy + Math.sin(angle) * reach, pull: true, size: 5 + Math.random() * 7, color: pick(COLORS), life: 0, max: 0.5, spin: 0, vx: -Math.cos(angle) * reach * 2, vy: -Math.sin(angle) * reach * 2 });
      }
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    for (const r of rings) {
      r.r += r.speed * dt;
      const left = 1 - r.r / (r.speed * 0.8);
      if (left <= 0) continue;
      ctx.globalAlpha = left;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4 + 22 * left;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    let alive = 0;
    for (const p of bits) {
      p.life += dt;
      if (p.life >= p.max) continue;
      bits[alive++] = p;
      if (!p.pull) {
        const drag = 1 - 1.6 * dt;
        p.vx *= drag;
        p.vy = p.vy * drag + 620 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.globalAlpha = Math.min(1, (1 - p.life / p.max) * 2);
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin * p.life);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      if (p.block) {
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#1a2b08';
        ctx.strokeRect(-p.size / 2, -p.size / 2, p.size, p.size);
      }
      ctx.restore();
    }
    bits.length = alive;
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  setTimeout(() => stage.remove(), LENGTH);
};

export const XpBar = () => {
  const { state, t, notify, openDialog } = useApp();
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

  const shape = pixelShape(level);
  return html`
    <div class="xp" ref=${ref}>
      <span class="sr">${t.level(level)}</span>
      <span class="xp-gauge" role="progressbar" aria-label=${t.level(level + 1)} aria-valuemin="0" aria-valuemax=${need} aria-valuenow=${into}>
        <svg class="pixel" viewBox=${shape.viewBox} aria-hidden="true"><path d=${shape.d} /></svg>
        <${Bar} key=${level} value=${into / need} />
      </span>
      <span class="tabular">${into}/${need} XP</span>
      <button type="button" class="icon-button" aria-label=${t.resetXp} title=${t.resetXp} disabled=${xp === 0}
        onClick=${() => openDialog({ type: 'resetXp' })}><${Icon} name="reset" /></button>
    </div>`;
};
