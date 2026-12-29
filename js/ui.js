// Small shared building blocks: icons, tick, dialog, menu, toast and list motion.
import { html, createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from '../vendor/preact-htm.js';

export const App = createContext(null);
export const useApp = () => useContext(App);

// Icon paths from lucide (ISC licence, see icons/lucide-LICENSE.txt)
const paths = {
  plus: html`<path d="M5 12h14" /><path d="M12 5v14" />`,
  more: html`<circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" />`,
  left: html`<path d="m15 18-6-6 6-6" />`,
  right: html`<path d="m9 18 6-6-6-6" />`,
  edit: html`<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" /><path d="m15 5 4 4" />`,
  up: html`<path d="m5 12 7-7 7 7" /><path d="M12 19V5" />`,
  down: html`<path d="M12 5v14" /><path d="m19 12-7 7-7-7" />`,
  trash: html`<path d="M10 11v6" /><path d="M14 11v6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />`,
  reset: html`<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" />`,
  x: html`<path d="M18 6 6 18" /><path d="m6 6 12 12" />`,
  day: html`<path d="M8 2v3" /><path d="M16 2v3" /><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18" /><path d="m9 15 2 2 4-4" />`,
  stats: html`<path d="M3 3v16a2 2 0 0 0 2 2h16" /><path d="M18 17V9" /><path d="M13 17V5" /><path d="M8 17v-3" />`,
  settings: html`<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" /><circle cx="12" cy="12" r="3" />`,
  download: html`<path d="M12 15V3" /><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" />`,
  upload: html`<path d="M12 3v12" /><path d="m17 8-5-5-5 5" /><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />`,
};
export const Icon = ({ name }) => html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;

/** The pen stroke that runs through the whole app: rows, week strip, calendar, day total. */
export const Tick = ({ on }) => html`
  <svg class=${`tick ${on ? 'on' : ''}`} viewBox="0 0 28 28" aria-hidden="true">
    <path pathLength="1" d="M4.5 15.2c2.6 1.5 4.6 3.9 6 7.1C13.300 15 18 8.600 24.800 3.600" />
  </svg>`;

export const Bar = ({ value, kind = 'good' }) => html`
  <span class=${`bar ${kind}`}><i style=${{ transform: `translateX(${(Math.min(1, value || 0) - 1) * 100}%)` }}></i></span>`;

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** Children marked with data-flip rise in when they are new and glide when their position changes. */
export const useListMotion = () => {
  const ref = useRef(null);
  const known = useRef(new Map());
  useLayoutEffect(() => {
    const next = new Map();
    let fresh = 0;
    for (const el of ref.current?.children || []) {
      const id = el.dataset.flip;
      if (!id) continue;
      const top = el.offsetTop;
      const before = known.current.get(id);
      next.set(id, top);
      if (reduced.matches) continue;
      if (before === undefined)
        el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], {
          duration: 360, delay: Math.min(fresh++, 5) * 45, easing: EASE, fill: 'backwards',
        });
      else if (before !== top)
        el.animate([{ transform: `translateY(${before - top}px)` }, { transform: 'none' }], { duration: 320, easing: EASE });
    }
    known.current = next;
  });
  return ref;
};

/** Native dialog, so focus trap, Escape and inert background come from the browser. */
export const Dialog = ({ title, onClose, children }) => {
  const { t } = useApp();
  const ref = useRef(null);
  const closing = useRef(false);
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    ref.current.classList.add('closing');
    setTimeout(() => {
      ref.current?.close();
      onClose();
    }, 160);
  };
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return html`
    <dialog ref=${ref} aria-labelledby="dialog-title"
      onCancel=${(e) => { e.preventDefault(); close(); }}
      onClose=${() => { if (!closing.current) { closing.current = true; onClose(); } }}
      onMouseDown=${(e) => e.target === ref.current && close()}>
      <div class="sheet">
        <header>
          <h2 id="dialog-title">${title}</h2>
          <button type="button" class="icon-button" aria-label=${t.close} onClick=${close}><${Icon} name="x" /></button>
        </header>
        ${children(close)}
      </div>
    </dialog>`;
};

export const Choice = ({ label, name, value, options, onChange }) => html`
  <div class="choice" role="radiogroup" aria-label=${label}>
    ${options.map(([v, text]) => html`
      <label key=${v}>
        <input type="radio" name=${name} checked=${v === value} onChange=${() => onChange(v)} />
        <span>${text}</span>
      </label>`)}
  </div>`;

export const Menu = ({ anchor, label, items, onClose }) => {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  const close = (refocus) => {
    onClose();
    if (refocus) anchor.focus();
  };
  useLayoutEffect(() => {
    const a = anchor.getBoundingClientRect();
    const height = ref.current.offsetHeight;
    const below = a.bottom + 4 + height < innerHeight - 8;
    setPos({
      top: below ? a.bottom + 4 : Math.max(8, a.top - 4 - height),
      right: Math.max(8, document.documentElement.clientWidth - a.right),
      transformOrigin: below ? 'top right' : 'bottom right',
    });
  }, []);
  useEffect(() => {
    if (pos) ref.current.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  }, [pos]);
  useEffect(() => {
    const outside = (e) => !ref.current.contains(e.target) && !anchor.contains(e.target) && close(false);
    const away = () => close(false);
    document.addEventListener('pointerdown', outside);
    // A late scroll event from before the menu opened must not close it again.
    const top = anchor.getBoundingClientRect().top;
    const scrolled = () => Math.abs(anchor.getBoundingClientRect().top - top) > 4 && away();
    addEventListener('scroll', scrolled, { passive: true });
    addEventListener('resize', away);
    return () => {
      document.removeEventListener('pointerdown', outside);
      removeEventListener('scroll', scrolled);
      removeEventListener('resize', away);
    };
  }, []);
  const onKeyDown = (e) => {
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      return close(true);
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const all = [...ref.current.querySelectorAll('button:not(:disabled)')];
    all[(all.indexOf(document.activeElement) + step + all.length) % all.length].focus();
  };
  return html`
    <div class=${`menu ${pos ? 'open' : ''}`} role="menu" aria-label=${label} ref=${ref} style=${pos || {}} onKeyDown=${onKeyDown}>
      ${items.map(({ icon, text, run, disabled, danger }) => html`
        <button key=${text} type="button" role="menuitem" class=${danger ? 'danger' : ''} disabled=${disabled}
          onClick=${() => { close(true); run(); }}>
          <${Icon} name=${icon} />${text}
        </button>`)}
    </div>`;
};
