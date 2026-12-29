import { html, useState } from '../vendor/preact-htm.js';
import { Choice, Dialog, Icon, useApp } from './ui.js';
import { weekOrder, weekdayName } from './today.js';
import { languages } from './i18n.js';
import * as m from './model.js';
import * as store from './store.js';

const Buttons = ({ close, label }) => {
  const { t } = useApp();
  return html`
    <footer>
      <button type="button" class="button" onClick=${close}>${t.cancel}</button>
      <button type="submit" class="button primary">${label}</button>
    </footer>`;
};

export const CategoryDialog = ({ id, onClose }) => {
  const { state, t } = useApp();
  const [name, setName] = useState(state.categories.find((c) => c.id === id)?.name || '');
  const [error, setError] = useState(false);
  return html`
    <${Dialog} title=${id ? t.editCategory : t.newCategory} onClose=${onClose}>
      ${(close) => html`
        <form noValidate onSubmit=${(e) => {
          e.preventDefault();
          if (!name.trim()) return setError(true);
          store.saveCategory(id, name.trim());
          close();
        }}>
          <label class="field">
            <span>${t.name}</span>
            <input autofocus maxlength="80" value=${name} placeholder=${t.categoryExample} aria-invalid=${error}
              onInput=${(e) => { setName(e.target.value); setError(false); }} />
            ${error && html`<em role="alert">${t.needName}</em>`}
          </label>
          <${Buttons} close=${close} label=${id ? t.save : t.create} />
        </form>`}
    <//>`;
};

export const HabitDialog = ({ id, categoryId, onClose }) => {
  const { state, date, today, i18n, t } = useApp();
  const habit = state.habits.find((h) => h.id === id);
  const [form, setForm] = useState(() => {
    const base = { mode: 'days', days: [0, 1, 2, 3, 4, 5, 6], times: 3 };
    if (!habit) return { ...base, name: '', type: 'good', categoryId, start: date };
    const { days, times } = habit.schedule[habit.schedule.length - 1];
    return { ...base, ...habit, ...(times ? { mode: 'times', times } : { days }) };
  });
  const [error, setError] = useState(null);
  const set = (patch) => {
    setForm({ ...form, ...patch });
    setError(null);
  };
  const submit = (e, close) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('name');
    if (form.mode === 'days' && !form.days.length) return setError('days');
    if (!m.isDayKey(form.start)) return setError('start');
    const plan = form.mode === 'times' ? { times: form.times } : { days: [...form.days].sort() };
    store.saveHabit(id, { ...form, name: form.name.trim(), plan }, today);
    close();
  };
  const kinds = [['good', t.good, t.goodHint], ['bad', t.bad, t.badHint]];
  return html`
    <${Dialog} title=${id ? t.editHabit : t.newHabit} onClose=${onClose}>
      ${(close) => html`
        <form noValidate onSubmit=${(e) => submit(e, close)}>
          <fieldset class="kinds">
            <legend>${t.kind}</legend>
            ${kinds.map(([v, title, hint]) => html`
              <label key=${v} class=${v}>
                <input type="radio" name="kind" checked=${form.type === v} onChange=${() => set({ type: v })} />
                <span><b>${title}</b><small>${hint}</small></span>
              </label>`)}
          </fieldset>
          <label class="field">
            <span>${t.name}</span>
            <input autofocus maxlength="80" value=${form.name} placeholder=${form.type === 'good' ? t.goodExample : t.badExample}
              aria-invalid=${error === 'name'} onInput=${(e) => set({ name: e.target.value })} />
            ${error === 'name' && html`<em role="alert">${t.needName}</em>`}
          </label>
          <div class="field plan">
            <span>${t.howOften}</span>
            <${Choice} label=${t.howOften} name="mode" value=${form.mode} onChange=${(mode) => set({ mode })}
              options=${[['days', t.fixedDays], ['times', t.perWeek]]} />
            <div class="seven" key=${form.mode} role=${form.mode === 'days' ? 'group' : 'radiogroup'} aria-label=${form.mode === 'days' ? t.fixedDays : t.perWeek}>
              ${form.mode === 'days'
                ? weekOrder(state.settings.weekStart).map((d) => html`
                  <label key=${d}>
                    <input type="checkbox" checked=${form.days.includes(d)} aria-label=${weekdayName(i18n, d, 'long')}
                      onChange=${() => set({ days: form.days.includes(d) ? form.days.filter((x) => x !== d) : [...form.days, d] })} />
                    <span aria-hidden="true">${weekdayName(i18n, d)}</span>
                  </label>`)
                : [1, 2, 3, 4, 5, 6, 7].map((n) => html`
                  <label key=${n}>
                    <input type="radio" name="times" checked=${form.times === n} aria-label=${t.timesLabel(n)} onChange=${() => set({ times: n })} />
                    <span aria-hidden="true">${n}</span>
                  </label>`)}
            </div>
            ${error === 'days'
              ? html`<em role="alert">${t.needDay}</em>`
              : html`<small class="muted">${[form.mode === 'times' && t.goalNote, id && t.planNote].filter(Boolean).join('. ')}</small>`}
          </div>
          <div class="pair">
            <label class="field">
              <span>${t.category}</span>
              <select value=${form.categoryId} onChange=${(e) => set({ categoryId: e.target.value })}>
                ${state.categories.map((c) => html`<option key=${c.id} value=${c.id} selected=${c.id === form.categoryId}>${c.name}</option>`)}
              </select>
            </label>
            <label class="field">
              <span>${t.start}</span>
              <input type="date" value=${form.start} aria-invalid=${error === 'start'} onInput=${(e) => set({ start: e.target.value })} />
              ${error === 'start' && html`<em role="alert">${t.needStart}</em>`}
            </label>
          </div>
          <${Buttons} close=${close} label=${id ? t.save : t.create} />
        </form>`}
    <//>`;
};

const ConfirmDialog = ({ title, text, action, danger, onConfirm, onClose }) => {
  const { t } = useApp();
  return html`
    <${Dialog} title=${title} onClose=${onClose}>
      ${(close) => html`
        <p>${text}</p>
        <footer>
          <button type="button" class="button" autofocus onClick=${close}>${t.cancel}</button>
          <button type="button" class=${`button ${danger ? 'danger' : 'primary'}`} onClick=${() => { onConfirm(); close(); }}>${action}</button>
        </footer>`}
    <//>`;
};

export const ImportDialog = ({ data, onClose }) => {
  const { t, notify } = useApp();
  return html`<${ConfirmDialog} title=${t.importTitle} text=${t.importText(data.categories.length, data.habits.length)} action=${t.replace}
    onConfirm=${() => { store.replaceAll(data); notify(t.imported); }} onClose=${onClose} />`;
};

export const ClearDialog = ({ onClose }) => {
  const { t, notify } = useApp();
  return html`<${ConfirmDialog} title=${t.clearTitle} text=${t.clearText} action=${t.remove} danger
    onConfirm=${() => { store.clearAll(); notify(t.cleared); }} onClose=${onClose} />`;
};

export const ResetXpDialog = ({ onClose }) => {
  const { t, notify } = useApp();
  return html`<${ConfirmDialog} title=${t.resetXp} text=${t.resetXpText} action=${t.reset} danger
    onConfirm=${() => { store.resetXp(); notify(t.xpReset); }} onClose=${onClose} />`;
};

const exportFile = (state, today) => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `habit-tracker-${today}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};

export const SettingsDialog = ({ onClose }) => {
  const { state, today, i18n, t, notify, openDialog } = useApp();
  const { lang, theme, weekStart, adhd } = state.settings;
  const importFile = async (e) => {
    const [file] = e.target.files;
    e.target.value = '';
    if (!file) return;
    try {
      openDialog({ type: 'import', data: m.sanitize(JSON.parse(await file.text())) });
    } catch {
      notify(t.importFailed);
      onClose();
    }
  };
  return html`
    <${Dialog} title=${t.settings} onClose=${onClose}>
      ${() => html`
        <div class="setting"><span>${t.language}</span>
          <${Choice} label=${t.language} name="lang" value=${lang} onChange=${(v) => store.setSetting('lang', v)}
            options=${[['auto', t.auto], ...Object.entries(languages)]} /></div>
        <div class="setting"><span>${t.appearance}</span>
          <${Choice} label=${t.appearance} name="theme" value=${theme} onChange=${(v) => store.setSetting('theme', v)}
            options=${[['auto', t.auto], ['light', t.light], ['dark', t.dark]]} /></div>
        <div class="setting"><span>${t.weekStart}</span>
          <${Choice} label=${t.weekStart} name="weekStart" value=${weekStart} onChange=${(v) => store.setSetting('weekStart', v)}
            options=${[1, 0].map((d) => [d, weekdayName(i18n, d, 'long')])} /></div>
        <label class="setting switch">
          <span>${t.adhd}<small class="muted">${t.adhdHint}</small></span>
          <input type="checkbox" role="switch" checked=${adhd} onChange=${() => store.setSetting('adhd', !adhd)} />
          <i aria-hidden="true"></i>
        </label>
        <section class="data">
          <h3>${t.data}</h3>
          <p class="muted">${t.dataText}</p>
          <div class="actions">
            <button type="button" class="button" onClick=${() => exportFile(state, today)}><${Icon} name="download" />${t.exportData}</button>
            <label class="button"><${Icon} name="upload" />${t.importData}<input class="sr" type="file" accept=".json,application/json" onChange=${importFile} /></label>
            <button type="button" class="button danger" onClick=${() => openDialog({ type: 'clear' })}><${Icon} name="trash" />${t.clear}</button>
          </div>
        </section>`}
    <//>`;
};
