// The day view: progress, week strip, categories with their habits.
import { html, useEffect, useRef } from '../vendor/preact-htm.js';
import { Bar, Icon, Tick, useApp, useListMotion } from './ui.js';
import * as m from './model.js';
import * as store from './store.js';

const LONG = { weekday: 'long', day: 'numeric', month: 'long' };

/** Weekday numbers in the order of the user's week. */
export const weekOrder = (weekStart) => Array.from({ length: 7 }, (_, i) => (i + weekStart) % 7);
export const weekdayName = (i18n, n, style = 'short') => i18n.date(m.toDate(m.addDays('2026-03-01', n)), { weekday: style });

const Count = ({ value }) => {
  const ref = useRef(null);
  const last = useRef(value);
  useEffect(() => {
    if (last.current === value) return;
    const from = value > last.current ? '0.35em' : '-0.35em';
    last.current = value;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    ref.current.animate([{ opacity: 0, transform: `translateY(${from})` }, { opacity: 1, transform: 'none' }], {
      duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    });
  }, [value]);
  return html`<span class="count-value" ref=${ref}>${value}</span>`;
};

const Progress = () => {
  const { state, date, today, t } = useApp();
  const { due, done, full } = m.dayProgress(state, date);
  const rest = due - done;
  if (!due) return html`<p class="muted">${state.habits.some((h) => m.isFlexible(h, date)) ? t.onlyGoals : t.nothingDue}</p>`;
  return html`
    <section class=${`progress ${full ? 'full' : ''}`}>
      <p class="count">
        <span class="figure"><${Count} value=${done} />/${due}</span>
        <span class="count-label">${t.done}</span>
        <${Tick} on=${full} />
      </p>
      <div role="progressbar" aria-label=${t.done} aria-valuemin="0" aria-valuemax=${due} aria-valuenow=${done}>
        <${Bar} value=${done / due} />
      </div>
      <p class="muted" aria-live="polite">
        ${full ? t.allDone : date < today ? t.missed(rest) : t.open(rest)}
      </p>
    </section>`;
};

const WeekStrip = () => {
  const { state, date, today, setDate, i18n, t } = useApp();
  const start = m.startOfWeek(date, state.settings.weekStart);
  const days = m.daysBetween(start, m.addDays(start, 6));
  const move = (n) => {
    const target = m.addDays(date, n * 7);
    setDate(target > today ? today : target);
  };
  return html`
    <nav class="week" aria-label=${t.week}>
      <button type="button" class="icon-button" aria-label=${t.prevWeek} onClick=${() => move(-1)}><${Icon} name="left" /></button>
      <ol>
        ${days.map((d, i) => {
          const p = m.dayProgress(state, d);
          return html`
            <li key=${i}>
              <button type="button" class="week-day" disabled=${d > today} aria-current=${d === date ? 'date' : null}
                aria-label=${t.dayLabel(i18n.date(m.toDate(d), LONG), p.done, p.due)} onClick=${() => setDate(d)}>
                <span>${i18n.date(m.toDate(d), { weekday: 'short' })}</span>
                <b class=${d === today ? 'is-today' : ''}>${Number(d.slice(8))}</b>
                <span class="day-mark" key=${d}>
                  <${Tick} on=${p.full && d <= today} />
                  ${!p.full && p.due > 0 && d <= today && html`<${Bar} value=${p.done / p.due} />`}
                </span>
              </button>
            </li>`;
        })}
      </ol>
      <button type="button" class="icon-button" aria-label=${t.nextWeek} disabled=${days[6] >= today} onClick=${() => move(1)}><${Icon} name="right" /></button>
    </nav>`;
};

const Habit = ({ habit, visible }) => {
  const { state, date, today, i18n, t, openMenu, openDialog, deleteWithUndo, earn } = useApp();
  const { days, times } = m.planOn(habit, date);
  const goal = m.isFlexible(habit, date);
  const due = goal || m.isDue(habit, date);
  const done = due && m.isDone(state, habit, date);
  const kind = habit.type === 'good' ? 'Good' : 'Bad';
  const status = t[`st${kind}${done ? 'Done' : date < today ? 'Missed' : 'Open'}`];
  const { weekStart } = state.settings;
  const dayNames = days && days.length < 7 && weekOrder(weekStart).filter((d) => days.includes(d)).map((d) => weekdayName(i18n, d)).join(' ');
  const run = due && date === today ? m.streaks(state, habit, today) : { current: 0 };
  const streak = run.current > 1 && t[run.weekly ? 'weekStreak' : 'streak'](run.current);
  const ticks = times ? m.weekTicks(state, habit, date) : 0;

  const at = visible.findIndex((h) => h.id === habit.id);
  const menu = (e) => openMenu(e.currentTarget, t.options(habit.name), [
    { icon: 'edit', text: t.edit, run: () => openDialog({ type: 'habit', id: habit.id }) },
    { icon: 'up', text: t.moveUp, disabled: at === 0, run: () => store.swapHabits(habit.id, visible[at - 1].id) },
    { icon: 'down', text: t.moveDown, disabled: at === visible.length - 1, run: () => store.swapHabits(habit.id, visible[at + 1].id) },
    { icon: 'trash', text: t.remove, danger: true, run: () => deleteWithUndo(store.deleteHabit(habit.id), t.habitDeleted(habit.name)) },
  ]);

  const note = !due
    ? [date < habit.start && t.startsOn(i18n.date(m.toDate(habit.start), { day: 'numeric', month: 'long' })), times ? t.timesLabel(times) : dayNames]
    : goal
      ? [done && status, t[ticks >= times ? 'goalReached' : 'goal'](ticks, times)]
      : [status, dayNames];
  const text = html`
    <span class="habit-text">
      <span class="habit-name">${habit.name}</span>
      <span class="habit-note">${note.filter(Boolean).join(' · ')}${streak && html`<span class="streak-inline">${` · ${streak}`}</span>`}</span>
    </span>`;
  return html`
    <li class=${`habit ${due ? habit.type : 'resting'} ${due && done ? 'done' : ''}`} data-flip=${habit.id}>
      ${due
        ? html`
          <button type="button" class="habit-main" role="checkbox" aria-checked=${done}
            onClick=${(e) => { store.toggle(date, habit.id); if (!done) earn(e.currentTarget.querySelector('.box')); }}>
            <span class="box"><${Tick} on=${done} /></span>
            ${text}
            ${streak && html`<span class="streak">${streak}</span>`}
            ${goal && html`<span class="pips" aria-hidden="true">${Array.from({ length: times }, (_, i) => html`<i key=${i} class=${i < ticks ? 'on' : ''}></i>`)}</span>`}
          </button>`
        : html`<div class="habit-main">${text}</div>`}
      <button type="button" class="icon-button" aria-haspopup="menu" aria-label=${t.options(habit.name)} onClick=${menu}><${Icon} name="more" /></button>
    </li>`;
};

const Category = ({ category, index }) => {
  const { state, date, today, t, openMenu, openDialog, deleteWithUndo } = useApp();
  const list = useListMotion();
  const all = state.habits.filter((h) => h.categoryId === category.id);
  // Habits that start later are listed today so they stay editable, but not on past days.
  const visible = date === today ? all : all.filter((h) => h.start <= date);
  const due = visible.filter((h) => m.countsOn(state, h, date));
  const done = due.filter((h) => m.isDone(state, h, date)).length;
  const cats = state.categories;
  const menu = (e) => openMenu(e.currentTarget, t.options(category.name), [
    { icon: 'edit', text: t.rename, run: () => openDialog({ type: 'category', id: category.id }) },
    { icon: 'up', text: t.moveUp, disabled: index === 0, run: () => store.swapCategories(category.id, cats[index - 1].id) },
    { icon: 'down', text: t.moveDown, disabled: index === cats.length - 1, run: () => store.swapCategories(category.id, cats[index + 1].id) },
    { icon: 'trash', text: t.remove, danger: true, run: () => deleteWithUndo(store.deleteCategory(category.id), t.categoryDeleted(category.name)) },
  ]);
  return html`
    <section class="category" data-flip=${category.id}>
      <header>
        <h2>${category.name}</h2>
        ${due.length > 0 && html`<span class="muted tabular">${done}/${due.length}</span>`}
        <button type="button" class="icon-button" aria-haspopup="menu" aria-label=${t.options(category.name)} onClick=${menu}><${Icon} name="more" /></button>
      </header>
      ${!visible.length && html`<p class="muted empty">${all.length ? t.emptyPast : t.emptyCategory}</p>`}
      <ul class="habits" ref=${list}>
        ${visible.map((h) => html`<${Habit} key=${h.id} habit=${h} visible=${visible} />`)}
      </ul>
      <button type="button" class="add" onClick=${() => openDialog({ type: 'habit', categoryId: category.id })}>
        <${Icon} name="plus" />${t.addHabit}
      </button>
    </section>`;
};

const Categories = () => {
  const { state } = useApp();
  const list = useListMotion();
  return html`
    <div class="categories" ref=${list}>
      ${state.categories.map((c, i) => html`<${Category} key=${c.id} category=${c} index=${i} />`)}
    </div>`;
};

const Welcome = () => {
  const { t, today, openDialog } = useApp();
  return html`
    <div class="welcome">
      <div>
        <h1>${t.welcomeTitle}</h1>
        <p>${t.welcomeText}</p>
        <div class="actions">
          <button type="button" class="button primary" onClick=${() => openDialog({ type: 'category' })}>${t.firstCategory}</button>
          <button type="button" class="button" onClick=${() => store.addExamples(t.examples, today)}>${t.useExamples}</button>
        </div>
      </div>
      <ul class="habits sample" aria-hidden="true">
        <li class="habit good done"><div class="habit-main"><span class="box"><${Tick} on=${true} /></span><span class="habit-text"><span class="habit-name">${t.examples[1].items[0][0]}</span><span class="habit-note">${t.stGoodDone}</span></span></div></li>
        <li class="habit bad done"><div class="habit-main"><span class="box"><${Tick} on=${true} /></span><span class="habit-text"><span class="habit-name">${t.examples[0].items[2][0]}</span><span class="habit-note">${t.stBadDone}</span></span></div></li>
        <li class="habit bad"><div class="habit-main"><span class="box"><${Tick} on=${false} /></span><span class="habit-text"><span class="habit-name">${t.examples[1].items[1][0]}</span><span class="habit-note">${t.stBadOpen}</span></span></div></li>
      </ul>
    </div>`;
};

export const TodayView = () => {
  const { state, date, today, setDate, i18n, t, openDialog } = useApp();
  if (!state.categories.length) return html`<${Welcome} />`;
  const full = i18n.date(m.toDate(date), LONG);
  const title = date === today ? t.today : date === m.addDays(today, -1) ? t.yesterday : null;
  return html`
    <div class="day">
      <aside>
        <header class="day-title">
          <h1>${title || full}</h1>
          <p class="muted">${title ? full : date.slice(0, 4)}</p>
          ${date !== today && html`<button type="button" class="link" onClick=${() => setDate(today)}>${t.backToToday}</button>`}
        </header>
        <${Progress} key=${`p${date}`} />
        <${WeekStrip} />
      </aside>
      <div>
        <${Categories} key=${date} />
        <button type="button" class="button add-category" onClick=${() => openDialog({ type: 'category' })}>
          <${Icon} name="plus" />${t.addCategory}
        </button>
      </div>
    </div>`;
};
