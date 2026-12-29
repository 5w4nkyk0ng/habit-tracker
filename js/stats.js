// Statistics for a week, month or year.
import { html, useMemo, useState } from '../vendor/preact-htm.js';
import { Bar, Choice, Icon, Tick, useApp } from './ui.js';
import { weekOrder, weekdayName } from './today.js';
import * as m from './model.js';

const periodOf = (range, anchor, weekStart) => {
  if (range === 'week') {
    const from = m.startOfWeek(anchor, weekStart);
    return [from, m.addDays(from, 6)];
  }
  if (range === 'month') return [m.startOfMonth(anchor), m.endOfMonth(anchor)];
  return [`${anchor.slice(0, 4)}-01-01`, `${anchor.slice(0, 4)}-12-31`];
};

const Figure = ({ label, value, note, kind }) => html`
  <div class="stat">
    <dt>${kind && html`<i class=${`swatch ${kind}`}></i>`}${label}</dt>
    <dd>${value}</dd>
    <dd class="muted">${note}</dd>
  </div>`;

const Chart = ({ buckets, title }) => {
  const { t, i18n } = useApp();
  return html`
    <section class="block">
      <header class="block-head">
        <h2>${title}</h2>
        <p class="legend"><span><i class="swatch good"></i>${t.goodHabits}</span><span><i class="swatch bad"></i>${t.avoided}</span></p>
      </header>
      <div class="chart">
        <div class="axis" aria-hidden="true"><span>${i18n.percent(1)}</span><span>${i18n.percent(0.5)}</span><span>${i18n.percent(0)}</span></div>
        <ol class=${`plot ${buckets.length > 7 ? 'months' : ''}`}>
          ${buckets.map(({ key, label, long, good, bad }) => {
            const line = (x) => (x.total ? `${i18n.percent(m.rate(x))}, ${t.ofDays(x.done, x.total)}` : t.noData);
            return html`
              <li key=${key} tabindex="0" aria-label=${`${long}. ${t.goodHabits}: ${line(good)}. ${t.avoided}: ${line(bad)}`}>
                <span class="columns">
                  ${[['good', good], ['bad', bad]].map(([kind, x]) => html`
                    <i class=${`column ${kind} ${x.total ? '' : 'none'}`} style=${{ transform: `translateY(${(1 - Math.max(0.012, m.rate(x) || 0)) * 100}%)` }}></i>`)}
                </span>
                <span class="tick-label" aria-hidden="true">${label}</span>
                <span class="tooltip" aria-hidden="true">
                  <b>${long}</b>
                  <span><i class="swatch good"></i>${line(good)}</span>
                  <span><i class="swatch bad"></i>${line(bad)}</span>
                </span>
              </li>`;
          })}
        </ol>
      </div>
    </section>`;
};

const Calendar = ({ from, to }) => {
  const { state, today, i18n, t, openDay } = useApp();
  const { weekStart } = state.settings;
  const days = m.daysBetween(from, to);
  const lead = (m.weekday(from) - weekStart + 7) % 7;
  const blanks = (n, id) => Array.from({ length: n }, (_, i) => html`<span key=${id + i} class="blank"></span>`);
  return html`
    <section class="block">
      <header class="block-head"><h2>${t.calendar}</h2><p class="muted">${t.calendarHint}</p></header>
      <div class="calendar">
        ${weekOrder(weekStart).map((d) => html`<span key=${`w${d}`} class="calendar-head" aria-hidden="true">${weekdayName(i18n, d)}</span>`)}
        ${blanks(lead, 'a')}
        ${days.map((d, i) => {
          const p = m.dayProgress(state, d);
          const seen = d <= today && p.due > 0;
          return html`
            <button type="button" key=${d} disabled=${d > today}
              aria-label=${t.dayLabel(i18n.date(m.toDate(d), { weekday: 'long', day: 'numeric', month: 'long' }), p.done, p.due)}
              onClick=${() => openDay(d)}>
              <b class=${d === today ? 'is-today' : ''}>${i + 1}</b>
              ${seen && !p.full && html`<span class="muted tabular">${p.done}/${p.due}</span><${Bar} value=${p.done / p.due} />`}
              ${seen && p.full && html`<${Tick} on=${true} />`}
            </button>`;
        })}
        ${blanks((7 - ((lead + days.length) % 7)) % 7, 'z')}
      </div>
    </section>`;
};

const HabitTable = ({ from, to }) => {
  const { state, today, i18n, t } = useApp();
  return html`
    <section class="block">
      <header class="block-head"><h2>${t.perHabit}</h2></header>
      <table>
        <thead>
          <tr><th scope="col">Habit</th><th scope="col" class="wide"><span class="sr">${t.rate}</span></th><th scope="col">${t.rate}</th><th scope="col" class="wide">${t.times}</th><th scope="col">${t.current}</th><th scope="col">${t.best}</th></tr>
        </thead>
        ${[['good', t.goodHabits], ['bad', t.badHabits]].map(([type, title]) => {
          const habits = state.habits.filter((h) => h.type === type);
          return habits.length > 0 && html`
            <tbody key=${type}>
              <tr><th scope="rowgroup" colspan="6" class="group"><i class=${`swatch ${type}`}></i>${title}</th></tr>
              ${habits.map((h) => {
                const tally = m.habitTally(state, h, from, to, today);
                const run = m.streaks(state, h, today);
                const unit = (n) => (run.weekly ? t.weeks(n) : n);
                return html`
                  <tr key=${h.id}>
                    <th scope="row">${h.name}</th>
                    <td class="wide rate"><${Bar} value=${m.rate(tally)} kind=${type} /></td>
                    <td>${i18n.percent(m.rate(tally))}</td>
                    <td class="wide">${tally.total ? t.ofDays(tally.done, tally.total) : '–'}</td>
                    <td>${unit(run.current)}</td>
                    <td>${unit(run.best)}</td>
                  </tr>`;
              })}
            </tbody>`;
        })}
      </table>
    </section>`;
};

export const StatsView = () => {
  const { state, today, i18n, t, go } = useApp();
  const [range, setRange] = useState('month');
  const [anchor, setAnchor] = useState(today);
  const { weekStart } = state.settings;
  const [from, to] = periodOf(range, anchor, weekStart);

  const { sum, prev, buckets } = useMemo(() => {
    const [pf, pt] = periodOf(range, m.addDays(from, -1), weekStart);
    let buckets = [];
    if (range === 'week')
      buckets = m.daysBetween(from, to).map((d) => ({
        key: d, ...m.periodSummary(state, d, d, today, { shortfall: false }),
        label: i18n.date(m.toDate(d), { weekday: 'short' }),
        long: i18n.date(m.toDate(d), { weekday: 'long', day: 'numeric', month: 'long' }),
      }));
    if (range === 'year')
      buckets = Array.from({ length: 12 }, (_, n) => m.addMonths(from, n)).map((d, n) => ({
        key: `m${n}`, ...m.periodSummary(state, d, m.endOfMonth(d), today),
        label: i18n.date(m.toDate(d), { month: 'short' }),
        long: i18n.date(m.toDate(d), { month: 'long', year: 'numeric' }),
      }));
    return { sum: m.periodSummary(state, from, to, today), prev: m.periodSummary(state, pf, pt, today), buckets };
  }, [state, from, to, range, today, i18n]);

  if (!state.habits.length)
    return html`
      <div class="welcome">
        <div>
          <h1>${t.stats}</h1>
          <p>${t.statsEmpty}</p>
          <button type="button" class="button primary" onClick=${() => go('today')}>${t.goToday}</button>
        </div>
      </div>`;

  const first = m.firstDay(state, today);
  const label =
    range === 'week' ? i18n.range(m.toDate(from), m.toDate(to), { day: 'numeric', month: 'long', year: 'numeric' })
    : range === 'month' ? i18n.date(m.toDate(from), { month: 'long', year: 'numeric' })
    : from.slice(0, 4);
  const note = (kind) => {
    const now = m.rate(sum[kind]);
    const before = m.rate(prev[kind]);
    if (now === null) return t.noData;
    if (before === null) return t.ofDays(sum[kind].done, sum[kind].total);
    const diff = Math.round(now * 100) - Math.round(before * 100);
    return t.delta[range](diff > 0 ? `+${diff}` : diff < 0 ? `−${-diff}` : '±0');
  };
  const closed = m.daysBetween(from, to < today ? to : today).filter((d) => { const p = m.dayProgress(state, d); return p.full || (d < today && p.due > 0); }).length;

  return html`
    <div class="stats">
      <header class="stats-head">
        <h1>${label}</h1>
        <div class="stats-controls">
          <${Choice} label=${t.period} name="range" value=${range} onChange=${(v) => { setRange(v); setAnchor(today); }}
            options=${['week', 'month', 'year'].map((v) => [v, t[v]])} />
          <button type="button" class="icon-button" aria-label=${t.prev} disabled=${from <= first} onClick=${() => setAnchor(m.addDays(from, -1))}><${Icon} name="left" /></button>
          <button type="button" class="icon-button" aria-label=${t.next} disabled=${to >= today} onClick=${() => setAnchor(m.addDays(to, 1))}><${Icon} name="right" /></button>
        </div>
      </header>
      <dl class="figures">
        <${Figure} label=${t.overall} value=${i18n.percent(m.rate(sum.all))} note=${note('all')} />
        <${Figure} label=${t.goodHabits} kind="good" value=${i18n.percent(m.rate(sum.good))} note=${note('good')} />
        <${Figure} label=${t.avoided} kind="bad" value=${i18n.percent(m.rate(sum.bad))} note=${note('bad')} />
        <${Figure} label=${t.fullDays} value=${sum.fullDays} note=${t.ofDays(sum.fullDays, closed)} />
      </dl>
      ${range === 'month'
        ? html`<${Calendar} key=${from} from=${from} to=${to} />`
        : html`<${Chart} key=${range} buckets=${buckets} title=${range === 'week' ? t.chartWeek : t.chartYear} />`}
      <${HabitTable} from=${from} to=${to} />
    </div>`;
};
