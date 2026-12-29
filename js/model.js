// Pure date, schedule and statistics logic. No DOM, no storage, so it can be tested in Node.
// Days are "YYYY-MM-DD" keys. All arithmetic runs in UTC so daylight saving never shifts a day.

const DAY = 86400000;
const pad = (n) => String(n).padStart(2, '0');

export const toDate = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const toKey = (date) =>
  `${String(date.getUTCFullYear()).padStart(4, '0')}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

/** The user's local calendar day. */
export const todayKey = (now = new Date()) =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

export const isDayKey = (v) =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(+toDate(v)) && toKey(toDate(v)) === v;

export const addDays = (key, n) => toKey(new Date(+toDate(key) + n * DAY));
export const weekday = (key) => toDate(key).getUTCDay(); // 0 = Sunday
export const startOfWeek = (key, weekStart = 1) => addDays(key, -((weekday(key) - weekStart + 7) % 7));
export const startOfMonth = (key) => `${key.slice(0, 7)}-01`;
export const addMonths = (key, n) => {
  const d = toDate(startOfMonth(key));
  return toKey(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)));
};
export const endOfMonth = (key) => addDays(addMonths(key, 1), -1);

export const daysBetween = (from, to) => {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};

/* ---------- schedule ---------- */

// A plan is either { days: [1, 3, 5] } for fixed weekdays or { times: 3 } for a weekly goal on any days.

/** The plan that applied on a given day. Changing it later never rewrites the past. */
export const planOn = (habit, key) => {
  let active = habit.schedule[0];
  for (const entry of habit.schedule) if (entry.from <= key) active = entry;
  return active;
};

/** Fixed weekdays: the habit has to be ticked on this day. */
export const isDue = (habit, key) => {
  const { days } = planOn(habit, key);
  return key >= habit.start && !!days && days.includes(weekday(key));
};
/** Weekly goal: the habit can be ticked on this day, but does not have to be. */
export const isFlexible = (habit, key) => key >= habit.start && !!planOn(habit, key).times;
export const isDone = (state, habit, key) => (state.checks[key] || []).includes(habit.id);
/** A weekly goal is part of a day only when it was ticked, so it never leaves a day incomplete. */
export const countsOn = (state, habit, key) =>
  isDue(habit, key) || (isFlexible(habit, key) && isDone(state, habit, key));

export const weekTicks = (state, habit, key) => {
  const from = startOfWeek(key, state.settings.weekStart);
  return daysBetween(from, addDays(from, 6)).filter((d) => d >= habit.start && isDone(state, habit, d)).length;
};

const samePlan = (a, b) =>
  a.times || b.times ? a.times === b.times : a.days.length === b.days.length && a.days.every((d) => b.days.includes(d));

/** Applies a new plan from today. A changed weekly goal already applies to the whole current week. */
export const withPlan = (schedule, plan, today, weekStart = 1) => {
  const current = schedule[schedule.length - 1];
  if (samePlan(current, plan)) return schedule;
  let from = today;
  if (current.times && plan.times) {
    const week = startOfWeek(today, weekStart);
    from = current.from > week ? current.from : week;
  }
  return [...schedule.filter((s) => s.from < from), { from, ...plan }];
};

/* ---------- statistics ---------- */

export const dayProgress = (state, key) => {
  const due = state.habits.filter((h) => countsOn(state, h, key));
  const done = due.filter((h) => isDone(state, h, key)).length;
  return { due: due.length, done, full: due.length > 0 && done === due.length };
};

/**
 * Counts done and settled days for one habit in a period.
 * Today only counts once it is ticked: until the day is over it is open, not missed.
 * Weekly goals count each tick up to the goal. What is missing is added on the last day of the
 * week once it is over. Weeks in which the goal did not apply from the first day are not held against you.
 */
export const habitTally = (state, habit, from, to, today, { shortfall = true } = {}) => {
  const { weekStart } = state.settings;
  let done = 0;
  let total = 0;
  const last = to < today ? to : today;
  for (let d = from > habit.start ? from : habit.start; d <= last; d = addDays(d, 1)) {
    if (isDue(habit, d)) {
      const ok = isDone(state, habit, d);
      if (ok) done++;
      if (ok || d < today) total++;
    } else if (isFlexible(habit, d)) {
      const { times } = planOn(habit, d);
      const week = startOfWeek(d, weekStart);
      const ticks = (until) =>
        daysBetween(week, until).filter((x) => isFlexible(habit, x) && isDone(state, habit, x)).length;
      if (isDone(state, habit, d) && ticks(d) <= times) {
        done++;
        total++;
      }
      if (shortfall && d === addDays(week, 6) && d < today && daysBetween(week, d).every((x) => isFlexible(habit, x)))
        total += Math.max(0, times - ticks(d));
    }
  }
  return { done, total };
};

export const rate = ({ done, total }) => (total ? done / total : null);

export const periodSummary = (state, from, to, today, options) => {
  const sum = { all: { done: 0, total: 0 }, good: { done: 0, total: 0 }, bad: { done: 0, total: 0 }, fullDays: 0 };
  for (const habit of state.habits) {
    const t = habitTally(state, habit, from, to, today, options);
    for (const bucket of [sum.all, sum[habit.type]]) {
      bucket.done += t.done;
      bucket.total += t.total;
    }
  }
  for (const d of daysBetween(from, to < today ? to : today)) if (dayProgress(state, d).full) sum.fullDays++;
  return sum;
};

/**
 * Current and longest run without a miss: due days for fixed weekdays, weeks for weekly goals.
 * An open day or week neither adds nor breaks. Only the time since the last switch between both kinds counts.
 */
export const streaks = (state, habit, today) => {
  const { schedule } = habit;
  const weekly = !!schedule[schedule.length - 1].times;
  let i = schedule.length - 1;
  while (i > 0 && !!schedule[i - 1].times === weekly) i--;
  const begin = i > 0 && schedule[i].from > habit.start ? schedule[i].from : habit.start;
  let run = 0;
  let best = 0;
  const step = (ok, open) => {
    if (ok) best = Math.max(best, ++run);
    else if (!open) run = 0;
  };
  if (weekly) {
    for (let w = startOfWeek(begin, state.settings.weekStart); w <= today; w = addDays(w, 7)) {
      const end = addDays(w, 6);
      step(weekTicks(state, habit, w) >= planOn(habit, end).times, end >= today || w < begin);
    }
  } else {
    for (let d = begin; d <= today; d = addDays(d, 1)) if (isDue(habit, d)) step(isDone(state, habit, d), d === today);
  }
  return { current: run, best, weekly };
};

export const firstDay = (state, fallback) =>
  state.habits.reduce((min, h) => (h.start < min ? h.start : min), fallback);

/* ---------- XP and levels (ADHD mode) ---------- */

export const XP_PER_TICK = 10;
/** XP needed to get from this level to the next: 50, 70, 90 ... */
export const xpForLevel = (level) => 50 + (level - 1) * 20;

export const countTicks = (checks) => Object.values(checks).reduce((sum, ids) => sum + ids.length, 0);
/**
 * XP follow from the history, so nothing has to be kept in sync. `banked` corrects the count:
 * ticks of deleted habits are added, a reset subtracts everything collected so far.
 */
export const totalXp = (state) => XP_PER_TICK * Math.max(0, countTicks(state.checks) + state.banked);

export const levelOf = (xp) => {
  let level = 1;
  while (xp >= xpForLevel(level)) xp -= xpForLevel(level++);
  return { level, into: xp, need: xpForLevel(level) };
};

/* ---------- state shape ---------- */

export const VERSION = 2; // 2 added weekly goals
export const emptyState = () => ({
  version: VERSION,
  settings: { lang: 'auto', theme: 'auto', weekStart: 1, adhd: false },
  categories: [],
  habits: [],
  checks: {},
  banked: 0, // correction for XP, see totalXp
});

const isId = (v) => typeof v === 'string' && v.length > 0 && v.length <= 64;
const isGoal = (v) => Number.isInteger(v) && v >= 1 && v <= 7;
const cleanName = (v) => (typeof v === 'string' ? v.trim().slice(0, 80) : '');
const cleanDays = (v) =>
  Array.isArray(v) ? [...new Set(v.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [];

/** Validates stored or imported data. Throws when it is not a habit file, drops broken entries otherwise. */
export const sanitize = (raw) => {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.categories) || !Array.isArray(raw.habits))
    throw new Error('not a habit file');
  if (raw.version > VERSION) throw new Error('newer version');
  const out = emptyState();
  const s = raw.settings || {};
  if (['auto', 'de', 'en'].includes(s.lang)) out.settings.lang = s.lang;
  if (['auto', 'light', 'dark'].includes(s.theme)) out.settings.theme = s.theme;
  if ([0, 1].includes(s.weekStart)) out.settings.weekStart = s.weekStart;

  if (typeof s.adhd === 'boolean') out.settings.adhd = s.adhd;
  if (Number.isSafeInteger(raw.banked) && Math.abs(raw.banked) < 1e7) out.banked = raw.banked;

  const catIds = new Set();
  for (const c of raw.categories) {
    if (!c || !isId(c.id) || catIds.has(c.id) || !cleanName(c.name)) continue;
    catIds.add(c.id);
    out.categories.push({ id: c.id, name: cleanName(c.name) });
  }
  const habitIds = new Set();
  for (const h of raw.habits) {
    if (!h || !isId(h.id) || habitIds.has(h.id) || !catIds.has(h.categoryId) || !cleanName(h.name)) continue;
    if (!isDayKey(h.start) || !['good', 'bad'].includes(h.type)) continue;
    const schedule = (Array.isArray(h.schedule) ? h.schedule : [])
      .filter((e) => e && isDayKey(e.from) && (isGoal(e.times) || cleanDays(e.days).length))
      .map((e) => ({ from: e.from, ...(isGoal(e.times) ? { times: e.times } : { days: cleanDays(e.days) }) }))
      .sort((a, b) => (a.from < b.from ? -1 : 1));
    if (!schedule.length) continue;
    habitIds.add(h.id);
    out.habits.push({ id: h.id, categoryId: h.categoryId, name: cleanName(h.name), type: h.type, start: h.start, schedule });
  }
  for (const [day, ids] of Object.entries(raw.checks || {})) {
    if (!isDayKey(day) || !Array.isArray(ids)) continue;
    const known = [...new Set(ids.filter((id) => habitIds.has(id)))];
    if (known.length) out.checks[day] = known;
  }
  out.banked = Math.max(out.banked, -countTicks(out.checks));
  return out;
};
