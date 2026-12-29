import { html, render, useCallback, useEffect, useMemo, useRef, useState } from '../vendor/preact-htm.js';
import { App, Icon, Menu } from './ui.js';
import { TodayView } from './today.js';
import { XpBar, flyXp } from './xp.js';
import { StatsView } from './stats.js';
import { CategoryDialog, ClearDialog, HabitDialog, ImportDialog, ResetXpDialog, SettingsDialog } from './dialogs.js';
import { makeI18n, resolveLang } from './i18n.js';
import { todayKey } from './model.js';
import * as store from './store.js';

const dialogs = { category: CategoryDialog, habit: HabitDialog, settings: SettingsDialog, import: ImportDialog, clear: ClearDialog, resetXp: ResetXpDialog };
const viewFromHash = () => (location.hash === '#stats' ? 'stats' : 'today');

const Mark = () => html`
  <svg class="mark" viewBox="0 0 28 28" aria-hidden="true">
    <rect x="3" y="6" width="19" height="19" rx="5" /><path d="M7.500 15.600c2 1.100 3.400 2.800 4.500 5.200C14.400 14.200 18.600 8.400 25 3.500" />
  </svg>`;

const Root = () => {
  const [state, setState] = useState(store.getState());
  const [view, setView] = useState(viewFromHash);
  const [today, setToday] = useState(() => todayKey());
  const [date, setDate] = useState(today);
  const [dialog, setDialog] = useState(null);
  const [menu, setMenu] = useState(null);
  const [toast, setToast] = useState(null);
  const [dismissed, setDismissed] = useState(false);
  const toastTimer = useRef();

  useEffect(() => store.subscribe(setState), []);
  useEffect(() => {
    const onHash = () => { setView(viewFromHash()); scrollTo(0, 0); };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  // Roll over at midnight, also when the app was in the background.
  useEffect(() => {
    const check = () => {
      const now = todayKey();
      if (now === today) return;
      setDate((d) => (d === today ? now : d));
      setToday(now);
    };
    const timer = setInterval(check, 20000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, [today]);

  const lang = resolveLang(state.settings.lang);
  const i18n = useMemo(() => makeI18n(lang), [lang]);
  const { t } = i18n;
  useEffect(() => { document.documentElement.lang = lang; document.title = t.appName; }, [lang]);
  useEffect(() => {
    const apply = () => window.applyTheme(state.settings.theme, state.settings.adhd);
    const media = matchMedia('(prefers-color-scheme: dark)');
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [state.settings.theme, state.settings.adhd]);

  const notify = useCallback((text, undo) => {
    clearTimeout(toastTimer.current);
    setToast({ text, undo, id: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), undo ? 9000 : 4000);
  }, []);
  const go = (next) => { location.hash = next; };

  const ctx = {
    state, i18n, t, today, date, setDate, notify, go,
    openDialog: setDialog,
    openDay: (d) => { setDate(d); go('today'); },
    openMenu: (anchor, label, items) => setMenu((open) => (open?.anchor === anchor ? null : { anchor, label, items })),
    earn: (from) => state.settings.adhd && flyXp(from),
    deleteWithUndo: (undo, text) => notify(text, undo),
  };
  const Active = dialog && dialogs[dialog.type];
  const link = (id, icon, text) => html`
    <a href=${`#${id}`} aria-current=${view === id ? 'page' : null}><${Icon} name=${icon} /><span>${text}</span></a>`;

  return html`
    <${App.Provider} value=${ctx}>
      <header class="top">
        <p class="brand"><${Mark} /><span>${t.appName}</span></p>
        ${state.settings.adhd && html`<${XpBar} />`}
        <nav>
          ${link('today', 'day', t.today)}
          ${link('stats', 'stats', t.stats)}
          <button type="button" onClick=${() => setDialog({ type: 'settings' })}><${Icon} name="settings" /><span>${t.settings}</span></button>
        </nav>
      </header>
      ${store.problem && !dismissed && html`
        <p class="notice" role="alert">${t[store.problem]}
          <button type="button" class="icon-button" aria-label=${t.close} onClick=${() => setDismissed(true)}><${Icon} name="x" /></button>
        </p>`}
      <main key=${view}>${view === 'stats' ? html`<${StatsView} />` : html`<${TodayView} />`}</main>
      ${menu && html`<${Menu} key=${menu.label} ...${menu} onClose=${() => setMenu(null)} />`}
      ${Active && html`<${Active} key=${dialog.type} ...${dialog} onClose=${() => setDialog((d) => (d === dialog ? null : d))} />`}
      <div class="toasts" role="status">
        ${toast && html`
          <p class="toast" key=${toast.id}>${toast.text}
            ${toast.undo && html`<button type="button" onClick=${() => { toast.undo(); setToast(null); }}>${t.undo}</button>`}
          </p>`}
      </div>
    <//>`;
};

render(html`<${Root} />`, document.getElementById('app'));

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
