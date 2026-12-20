import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const root = new URL('../../cloudfunctions/', import.meta.url);
const file = (path) => readFileSync(new URL(path, root), 'utf8');
const { slots, summary } = createRequire(import.meta.url)('../../cloudfunctions/reminders/schedule');
const habit = { _id: 'h', _openid: 'me', clientId: 'local', name: '阅读', createdAt: '2026-12-01T10:00:00Z',
  reminderTime: '21:00', timezoneOffsetMinutes: -480, maxIntervalDays: 3,
  personalPlan: { before: true, overdue: true, credits: 1, since: 0 } };
const start = new Date('2026-12-01T11:00:00Z');
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('personal calendar reminders', () => {
  it('keeps separately deployed policies identical', () => {
    expect(file('reminders/schedule.js')).toBe(file('sendDueReminders/schedule.js'));
  });
  it('orders both deadline slots, two first-day reminders, daily follow-up and day seven review', () => {
    const list = slots({ ...habit, personalPlan: { ...habit.personalPlan, credits: 12 } }, start);
    expect(list.slice(0, 5).map((s) => s.label)).toEqual([
      '2026-12-03 21:00 · 明天截止', '2026-12-04 21:00 · 今天截止',
      '2026-12-05 09:00 · 已逾期', '2026-12-05 21:00 · 已逾期', '2026-12-06 21:00 · 已逾期',
    ]);
    expect(list.find((s) => s.kind === 'review').localDate).toBe('2026-12-11');
    expect(summary(habit, start)).toMatchObject({ next: list[0].label, missing: list[1].label });
  });
  it('skips the anchor day and moves the schedule immediately on completion or interval change', () => {
    expect(slots({ ...habit, maxIntervalDays: 1 }, start)[0].localDate).toBe('2026-12-02');
    expect(slots({ ...habit, lastCompletedAt: '2026-12-03T12:59:59Z' }, new Date('2026-12-03T13:00:00Z'))[0].localDate).toBe('2026-12-05');
  });
  it('does not replay missed slots or double the morning reminder', () => {
    const h = { ...habit, reminderTime: '09:00' };
    expect(slots(h, new Date('2026-12-05T01:16:00Z'))[0].label).toBe('2026-12-05 21:00 · 已逾期');
    expect(slots({ ...h, personalPlan: { before: false, overdue: false } }, start)).toEqual([]);
    expect(summary({ ...h, personalPlan: { ...h.personalPlan, credits: 0 } }, start).next).toBe('');
  });
  it('counts only accepted templates and treats refusal and API failure as optional', async () => {
    const { request } = createRequire(import.meta.url)('../utils/subscription');
    vi.stubGlobal('wx', { requestSubscribeMessage: ({ success }) => success({ a: 'accept', b: 'reject' }) });
    expect(await request(['a', 'a', 'b'])).toEqual(['a']);
    wx.requestSubscribeMessage = ({ fail }) => fail();
    expect(await request(['a'])).toEqual([]);
    expect(await request([])).toEqual([]);
  });
});

// Exercise both deployed entry points against the same serialized document store.
function service() {
  const tables = { habits: { h: { ...habit, personalPlan: undefined } }, reminder_jobs: {} };
  const compare = (fn) => (value) => (actual) => fn(actual, value);
  let queue = Promise.resolve();
  const db = {
    command: { gt: compare((a,b) => a > b), lte: compare((a,b) => a <= b) },
    collection(name) {
      const rows = tables[name];
      return {
        doc(id) { return {
          get: async () => ({ data: structuredClone(rows[id]) || null }),
          set: async ({ data }) => { rows[id] = { ...data, _id: id }; },
          update: async ({ data }) => Object.assign(rows[id], data),
        }; },
        where(filter) { return {
          limit() { return this; }, orderBy() { return this; },
          get: async () => ({ data: Object.values(rows).filter((row) => Object.entries(filter)
            .every(([k, v]) => typeof v === 'function' ? v(row[k]) : row[k] === v)) }),
        }; },
      };
    },
    runTransaction(fn) { const next = queue.then(() => fn(db)); queue = next.catch(() => {}); return next; },
  };
  const send = vi.fn(async () => ({ errCode: 0 }));
  let user = 'me';
  const cloud = { init() {}, database: () => db, getWXContext: () => ({ OPENID: user }), openapi: { subscribeMessage: { send } } };
  function load(folder) {
    const path = folder + '/index.js';
    const req = createRequire(new URL(path, root));
    const exports = {};
    vm.runInNewContext(file(path), { exports, Date, console, require: (key) => key === 'wx-server-sdk' ? cloud : req(key) });
    return exports.main;
  }
  const main = load('reminders');
  const templateId = createRequire(import.meta.url)('../../cloudfunctions/reminders/config').templateId;
  return { tables, send, templateId, sweep: load('sendDueReminders'), plan(input, owner = 'me') {
    user = owner;
    return main({ action: 'plan', habitId: 'h', templateId, ...input });
  } };
}
describe('personal delivery', () => {
  it('checks ownership, migrates a pending authorization once, and claims a due slot once', async () => {
    vi.useFakeTimers(); vi.setSystemTime(start);
    const h = service();
    h.tables.reminder_jobs.old = { _id: 'old', _openid: 'me', habitId: 'h', kind: 'deadline', status: 'pending',
      templateId: h.templateId, authorizationState: 'accepted' };
    expect((await h.plan({ nonce: 'one' }, 'stranger')).ok).toBe(false);
    await h.plan({ nonce: 'one' });
    expect((await h.plan({ nonce: 'one' })).data.credits).toBe(2);
    expect(h.tables.reminder_jobs.old.status).toBe('migrated');
    vi.setSystemTime(new Date('2026-12-03T13:04:00Z'));
    await Promise.all([h.sweep(), h.sweep()]);
    expect(h.send).toHaveBeenCalledTimes(1);
    expect(h.send.mock.calls[0][0].page).toBe('pages/detail/index?id=local');
    expect(h.tables.habits.h.personalPlan.credits).toBe(1);
    h.tables.habits.h.lastCompletedAt = new Date();
    vi.advanceTimersByTime(86400000); await h.sweep();
    expect(h.send).toHaveBeenCalledTimes(1);
  });
  it('respects pause, records a rejected send, and never retries it with a fresh grant', async () => {
    vi.useFakeTimers(); vi.setSystemTime(start);
    const h = service();
    await h.plan({ nonce: 'one', settings: { before: false, overdue: false } });
    vi.setSystemTime(new Date('2026-12-03T13:00:00Z')); await h.sweep();
    expect(h.send).not.toHaveBeenCalled();
    await h.plan({ settings: { before: true, overdue: true } });
    vi.advanceTimersByTime(86400000);
    h.send.mockResolvedValueOnce({ errCode: 43101 });
    await h.sweep();
    expect(h.tables.habits.h.personalPlan.outcome).toBe('failed');
    expect(h.tables.habits.h.personalActive).toBe(false);
    await h.plan({ nonce: 'two' }); await h.sweep();
    expect(h.send).toHaveBeenCalledTimes(1);
  });
});
