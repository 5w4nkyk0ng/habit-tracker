import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../js/model.js';

const ALL = [0, 1, 2, 3, 4, 5, 6];
const habit = (over = {}) => ({
  id: 'a', categoryId: 'c', name: 'Read', type: 'good', start: '2026-03-01',
  schedule: [{ from: '2026-03-01', days: ALL }], ...over,
});
const state = (habits, checks = {}) => ({ ...m.emptyState(), categories: [{ id: 'c', name: 'C' }], habits, checks });
const ticked = (days, id = 'a') => Object.fromEntries(days.map((d) => [d, [id]]));

test('day arithmetic survives daylight saving, month and leap year borders', () => {
  assert.equal(m.addDays('2026-03-28', 1), '2026-03-29');
  assert.equal(m.addDays('2026-03-29', 1), '2026-03-30');
  assert.equal(m.addDays('2026-10-25', 1), '2026-10-26');
  assert.equal(m.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(m.addMonths('2026-12-31', 1), '2027-01-01');
  assert.equal(m.endOfMonth('2026-02-10'), '2026-02-28');
});

test('week start follows the setting', () => {
  assert.equal(m.startOfWeek('2026-03-01', 1), '2026-02-23'); // a Sunday
  assert.equal(m.startOfWeek('2026-03-01', 0), '2026-03-01');
});

test('invalid days are rejected', () => {
  assert.ok(m.isDayKey('2026-02-28'));
  for (const bad of ['2026-02-30', '2026-13-01', '26-1-1', '__proto__', null]) assert.ok(!m.isDayKey(bad));
});

test('a habit is due only on its weekdays and from its start', () => {
  const h = habit({ start: '2026-03-04', schedule: [{ from: '2026-03-04', days: [1, 3, 5] }] });
  assert.equal(m.isDue(h, '2026-03-02'), false); // Monday before the start
  assert.equal(m.isDue(h, '2026-03-04'), true); // Wednesday
  assert.equal(m.isDue(h, '2026-03-05'), false);
});

test('changing weekdays leaves the past alone', () => {
  const h = habit();
  h.schedule = m.withPlan(h.schedule, { days: [1] }, '2026-03-10');
  assert.equal(m.isDue(h, '2026-03-08'), true);
  assert.equal(m.isDue(h, '2026-03-11'), false);
  assert.equal(m.isDue(h, '2026-03-16'), true);
  assert.equal(m.withPlan(h.schedule, { days: [1] }, '2026-03-20'), h.schedule);
  assert.equal(m.withPlan(h.schedule, { days: [2] }, '2026-03-10').length, 2); // same day replaces
});

test('day progress counts only what is due', () => {
  const s = state([habit(), habit({ id: 'b', schedule: [{ from: '2026-03-01', days: [1] }] })], { '2026-03-03': ['a'] });
  assert.deepEqual(m.dayProgress(s, '2026-03-03'), { due: 1, done: 1, full: true });
  assert.deepEqual(m.dayProgress(s, '2026-03-02'), { due: 2, done: 0, full: false });
  assert.equal(m.dayProgress(s, '2026-02-01').full, false);
});

test('an open today is neither missed nor a relapse', () => {
  const h = habit({ type: 'bad' });
  const s = state([h], ticked(['2026-03-01', '2026-03-02']));
  assert.deepEqual(m.habitTally(s, h, '2026-03-01', '2026-03-31', '2026-03-03'), { done: 2, total: 2 });
  assert.deepEqual(m.streaks(s, h, '2026-03-03'), { current: 2, best: 2, weekly: false });
  // the next day it counts as missed
  assert.deepEqual(m.habitTally(s, h, '2026-03-01', '2026-03-31', '2026-03-04'), { done: 2, total: 3 });
  assert.deepEqual(m.streaks(s, h, '2026-03-04'), { current: 0, best: 2, weekly: false });
});

test('streaks skip days that are not due', () => {
  const h = habit({ start: '2026-03-02', schedule: [{ from: '2026-03-02', days: [1, 3, 5] }] });
  const s = state([h], ticked(['2026-03-02', '2026-03-04', '2026-03-06', '2026-03-09']));
  assert.deepEqual(m.streaks(s, h, '2026-03-10'), { current: 4, best: 4, weekly: false });
});

test('period summary separates good and bad', () => {
  const s = state([habit(), habit({ id: 'b', type: 'bad' })], {
    '2026-03-01': ['a', 'b'], '2026-03-02': ['a'], '2026-03-03': ['b'],
  });
  const p = m.periodSummary(s, '2026-03-01', '2026-03-31', '2026-03-05');
  assert.deepEqual(p.good, { done: 2, total: 4 });
  assert.deepEqual(p.bad, { done: 2, total: 4 });
  assert.deepEqual(p.all, { done: 4, total: 8 });
  assert.equal(p.fullDays, 1);
  assert.equal(m.rate({ done: 0, total: 0 }), null);
});

test('sanitize keeps good data and drops broken entries', () => {
  const s = state([habit()], ticked(['2026-03-01']));
  assert.deepEqual(m.sanitize(JSON.parse(JSON.stringify(s))), s);
  const dirty = JSON.parse(JSON.stringify(s));
  dirty.habits.push({ id: 'x', categoryId: 'missing', name: 'x' }, null, { ...habit({ id: 'y' }), schedule: [] });
  dirty.checks['2026-99-99'] = ['a'];
  dirty.checks['2026-03-02'] = ['ghost', 'a', 'a'];
  const clean = m.sanitize(dirty);
  assert.equal(clean.habits.length, 1);
  assert.deepEqual(clean.checks, { '2026-03-01': ['a'], '2026-03-02': ['a'] });
  assert.throws(() => m.sanitize({ hello: 1 }));
  assert.throws(() => m.sanitize({ ...s, version: 99 }));
});

/* Weekly goals. 2026-03-02 is a Monday. */
const goal = (times, start = '2026-03-02', over = {}) => habit({ start, schedule: [{ from: start, times }], ...over });

test('a weekly goal counts in a day only when ticked', () => {
  const s = state([habit(), goal(3, '2026-03-02', { id: 'g' })], { '2026-03-03': ['a'], '2026-03-04': ['a', 'g'] });
  assert.deepEqual(m.dayProgress(s, '2026-03-03'), { due: 1, done: 1, full: true });
  assert.deepEqual(m.dayProgress(s, '2026-03-04'), { due: 2, done: 2, full: true });
  assert.equal(m.weekTicks(s, s.habits[1], '2026-03-08'), 1);
});

test('a weekly goal is missed only after the week is over', () => {
  const h = goal(3);
  const s = state([h], ticked(['2026-03-03', '2026-03-05']));
  const tally = (today) => m.habitTally(s, h, '2026-03-01', '2026-03-31', today);
  assert.deepEqual(tally('2026-03-08'), { done: 2, total: 2 }); // Sunday, still open
  assert.deepEqual(tally('2026-03-09'), { done: 2, total: 3 });
});

test('ticks beyond the goal do not raise the rate, and split periods add up', () => {
  const h = goal(2, '2026-03-30');
  const s = state([h], ticked(['2026-03-30', '2026-04-01', '2026-04-02']));
  assert.deepEqual(m.habitTally(s, h, '2026-03-30', '2026-04-05', '2026-05-01'), { done: 2, total: 2 });
  const march = m.habitTally(s, h, '2026-03-01', '2026-03-31', '2026-04-06');
  const april = m.habitTally(s, h, '2026-04-01', '2026-04-30', '2026-04-06');
  assert.deepEqual([march, april], [{ done: 1, total: 1 }, { done: 1, total: 1 }]);
});

test('a week that starts late is not held against you', () => {
  const h = goal(5, '2026-03-06'); // Friday
  const s = state([h], ticked(['2026-03-06']));
  assert.deepEqual(m.habitTally(s, h, '2026-03-01', '2026-03-31', '2026-03-10'), { done: 1, total: 1 });
  assert.deepEqual(m.streaks(s, h, '2026-03-10'), { current: 0, best: 0, weekly: true });
});

test('weekly streaks count weeks', () => {
  const h = goal(2);
  const s = state([h], ticked(['2026-03-02', '2026-03-04', '2026-03-10', '2026-03-15', '2026-03-16']));
  assert.deepEqual(m.streaks(s, h, '2026-03-20'), { current: 2, best: 2, weekly: true }); // third week open
  assert.deepEqual(m.streaks(s, h, '2026-03-23'), { current: 0, best: 2, weekly: true });
});

test('switching between weekdays and a weekly goal keeps the past', () => {
  const h = goal(3);
  assert.deepEqual(m.withPlan(h.schedule, { times: 4 }, '2026-03-12'), [
    { from: '2026-03-02', times: 3 }, { from: '2026-03-09', times: 4 },
  ]);
  const daily = habit({ start: '2026-03-02', schedule: [{ from: '2026-03-02', days: ALL }] });
  daily.schedule = m.withPlan(daily.schedule, { times: 3 }, '2026-03-11');
  assert.equal(m.isDue(daily, '2026-03-10'), true);
  assert.equal(m.isDue(daily, '2026-03-11'), false);
  assert.equal(m.isFlexible(daily, '2026-03-11'), true);
});

test('weekly goals survive export and import, invalid ones do not', () => {
  const s = state([goal(3)]);
  assert.deepEqual(m.sanitize(JSON.parse(JSON.stringify(s))), s);
  assert.equal(m.sanitize({ ...s, version: 1 }).version, m.VERSION);
  assert.equal(m.sanitize(state([goal(9)])).habits.length, 0);
});

test('levels take more XP each time', () => {
  assert.deepEqual(m.levelOf(0), { level: 1, into: 0, need: 50 });
  assert.deepEqual(m.levelOf(49), { level: 1, into: 49, need: 50 });
  assert.deepEqual(m.levelOf(50), { level: 2, into: 0, need: 70 });
  assert.deepEqual(m.levelOf(125), { level: 3, into: 5, need: 90 });
});

test('XP come from ticks, including those of deleted habits', () => {
  const s = { ...state([habit()], ticked(['2026-03-01', '2026-03-02'])), banked: 3 };
  assert.equal(m.totalXp(s), 50);
  assert.equal(m.sanitize(s).banked, 3);
  assert.equal(m.sanitize({ ...s, banked: -4 }).banked, -2);
  assert.equal(m.totalXp({ ...s, banked: -2 }), 0);
  assert.equal(m.totalXp({ ...s, banked: -1 }), 10);
  assert.equal(m.sanitize({ ...s, settings: { adhd: true } }).settings.adhd, true);
});
