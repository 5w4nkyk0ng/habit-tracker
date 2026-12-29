// Keeps the state in memory and mirrors it to localStorage. Nothing leaves the browser.
import { countTicks, emptyState, sanitize, withPlan } from './model.js';

const KEY = 'habit-tracker';
const listeners = new Set();

/** Problems the interface should tell the user about: 'corrupt', 'blocked' or null. */
export let problem = null;

const read = () => {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    problem = 'blocked';
  }
  if (!raw) return emptyState();
  try {
    return sanitize(JSON.parse(raw));
  } catch {
    // Keep the unreadable data so it is not lost when the next change is saved.
    problem = 'corrupt';
    try {
      localStorage.setItem(`${KEY}-unreadable`, raw);
    } catch {}
    return emptyState();
  }
};

let state = read();
export const getState = () => state;
export const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const emit = () => listeners.forEach((fn) => fn(state));

const commit = (next) => {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    if (problem === 'blocked') problem = null;
  } catch {
    problem = 'blocked';
  }
  emit();
};

// Another tab changed the data.
addEventListener('storage', (e) => {
  if (e.key !== KEY && e.key !== null) return;
  state = read();
  emit();
});

const uid = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');

const swap = (list, a, b) => {
  const next = [...list];
  const i = next.findIndex((x) => x.id === a);
  const j = next.findIndex((x) => x.id === b);
  if (i < 0 || j < 0) return list;
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};
const insertAt = (list, index, item) => [...list.slice(0, index), item, ...list.slice(index)];

export const toggle = (day, habitId) => {
  const ids = state.checks[day] || [];
  const next = ids.includes(habitId) ? ids.filter((id) => id !== habitId) : [...ids, habitId];
  const checks = { ...state.checks, [day]: next };
  if (!next.length) delete checks[day];
  // After a reset, removing an old tick must not leave a debt that swallows the next ticks.
  commit({ ...state, checks, banked: Math.max(state.banked, -countTicks(checks)) });
};

/** Starts again at level 1. Habits and history stay. */
export const resetXp = () => commit({ ...state, banked: -countTicks(state.checks) });

export const setSetting = (key, value) => commit({ ...state, settings: { ...state.settings, [key]: value } });

export const saveCategory = (id, name) =>
  commit({
    ...state,
    categories: id
      ? state.categories.map((c) => (c.id === id ? { ...c, name } : c))
      : [...state.categories, { id: uid(), name }],
  });
export const swapCategories = (a, b) => commit({ ...state, categories: swap(state.categories, a, b) });

/** `plan` is { days } or { times }. `today` marks from when a changed plan applies. */
export const saveHabit = (id, { name, type, categoryId, plan, start }, today) => {
  if (!id) {
    const habit = { id: uid(), categoryId, name, type, start, schedule: [{ from: start, ...plan }] };
    return commit({ ...state, habits: [...state.habits, habit] });
  }
  commit({
    ...state,
    habits: state.habits.map((h) =>
      h.id === id
        ? { ...h, name, type, categoryId, start, schedule: withPlan(h.schedule, plan, today, state.settings.weekStart) }
        : h
    ),
  });
};
export const swapHabits = (a, b) => commit({ ...state, habits: swap(state.habits, a, b) });

const removeHabits = (ids) => {
  const removed = state.habits.map((habit, index) => ({ habit, index })).filter((x) => ids.has(x.habit.id));
  const oldChecks = [];
  const checks = {};
  for (const [day, list] of Object.entries(state.checks)) {
    const keep = list.filter((id) => !ids.has(id));
    const gone = list.filter((id) => ids.has(id));
    if (keep.length) checks[day] = keep;
    if (gone.length) oldChecks.push([day, gone]);
  }
  const ticks = oldChecks.reduce((sum, [, gone]) => sum + gone.length, 0);
  const restore = (s) => {
    let habits = s.habits;
    for (const { habit, index } of removed) habits = insertAt(habits, index, habit);
    const merged = { ...s.checks };
    for (const [day, gone] of oldChecks) merged[day] = [...(merged[day] || []), ...gone];
    return { ...s, habits, checks: merged, banked: s.banked - ticks };
  };
  return { next: { ...state, habits: state.habits.filter((h) => !ids.has(h.id)), checks, banked: state.banked + ticks }, restore };
};

/** Both delete functions return an undo function that puts back only what was removed. */
export const deleteHabit = (id) => {
  const { next, restore } = removeHabits(new Set([id]));
  commit(next);
  return () => commit(restore(state));
};
export const deleteCategory = (id) => {
  const index = state.categories.findIndex((c) => c.id === id);
  const category = state.categories[index];
  const { next, restore } = removeHabits(new Set(state.habits.filter((h) => h.categoryId === id).map((h) => h.id)));
  commit({ ...next, categories: next.categories.filter((c) => c.id !== id) });
  return () => commit(restore({ ...state, categories: insertAt(state.categories, index, category) }));
};

export const addExamples = (examples, today) => {
  const categories = [];
  const habits = [];
  for (const { name, items } of examples) {
    const categoryId = uid();
    categories.push({ id: categoryId, name });
    for (const [habitName, type, plan] of items)
      habits.push({
        id: uid(),
        categoryId,
        name: habitName,
        type,
        start: today,
        schedule: [{ from: today, ...(plan || { days: [0, 1, 2, 3, 4, 5, 6] }) }],
      });
  }
  commit({ ...state, categories: [...state.categories, ...categories], habits: [...state.habits, ...habits] });
};

export const replaceAll = (next) => commit(next);
/** Deletes categories, habits and history, keeps language and appearance. */
export const clearAll = () => commit({ ...emptyState(), settings: state.settings });
