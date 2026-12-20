import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
const policy = require('../../cloudfunctions/companions/policy');

// Transaction mock intentionally has no where(): CloudBase transactions only
// support document operations. Rollback and serialization exercise race paths.
function harness(configured = true) {
  let state = { habits: { habit: { _id: 'habit', _openid: 'owner', name: '阅读', maxIntervalDays: 3,
    timezoneOffsetMinutes: -480, createdAt: new Date('2026-12-01T10:00:00Z'), updatedAt: new Date(),
    lastCompletedAt: null, completions: [], notes: 'PRIVATE', archivedAt: null } } };
  let openid = 'owner';
  let queue = Promise.resolve();
  const command = { gt: (value) => ({ op: 'gt', value }), in: (value) => ({ op: 'in', value }), or: (value) => ({ op: 'or', value }) };
  function match(row, condition) {
    if (condition.op === 'or') return condition.value.some((c) => match(row, c));
    return Object.entries(condition).every(([key, value]) => value?.op === 'gt' ? row[key] > value.value
      : value?.op === 'in' ? value.value.includes(row[key]) : row[key] === value);
  }
  function collection(name, getState, transaction = false) {
    const doc = (key) => ({
      get: async () => ({ data: structuredClone(getState()[name]?.[key] || null) }),
      set: async ({ data }) => { (getState()[name] ||= {})[key] = { ...structuredClone(data), _id: key }; },
      update: async ({ data }) => {
        if (!getState()[name]?.[key]) throw new Error('missing document');
        Object.assign(getState()[name][key], structuredClone(data));
      },
    });
    if (transaction) return { doc };
    let condition = {}, ordering = null, count = 100;
    const query = { doc, where(c) { condition = c; return query; }, orderBy(key, direction) { ordering = [key, direction]; return query; },
      limit(n) { count = n; return query; }, async get() {
        let rows = Object.values(getState()[name] || {}).filter((row) => match(row, condition));
        if (ordering) rows.sort((a, b) => (a[ordering[0]] > b[ordering[0]] ? 1 : -1) * (ordering[1] === 'desc' ? -1 : 1));
        return { data: structuredClone(rows.slice(0, count)) };
      } };
    return query;
  }
  const db = { command, collection: (name) => collection(name, () => state), runTransaction(fn) {
    const next = queue.then(async () => {
      const local = structuredClone(state);
      const result = await fn({ collection: (name) => collection(name, () => local, true) });
      state = local;
      return result;
    });
    queue = next.catch(() => {});
    return next;
  } };
  const send = vi.fn(async () => ({ errCode: 0 }));
  const config = { miniprogramState: 'trial', templates: Object.fromEntries(Object.keys(policy.COPY).map((kind) => [kind,
    { id: configured ? kind : '', fields: { habitName: 'thing1', status: 'thing2', time: 'time3', content: 'thing4', nextStep: 'thing5' } }])) };
  const cloud = { init() {}, database: () => db, getWXContext: () => ({ OPENID: openid }), openapi: { subscribeMessage: { send } } };
  const exports = {};
  vm.runInNewContext(readFileSync(new URL('../../cloudfunctions/companions/index.js', import.meta.url), 'utf8'), {
    require: (name) => name === 'wx-server-sdk' ? cloud : name === './config' ? config : name === './policy' ? policy : require(name),
    exports, console: { error() {} }, Date,
  });
  return { send, state: () => state, async call(user, event) { openid = user; return exports.main(event); },
    async active() {
      const invitation = await this.call('owner', { action: 'invite', habitId: 'habit' });
      const accepted = await this.call('friend', { action: 'accept', token: invitation.data.token });
      return accepted.data.id;
    },
    sweep() { return this.call(null, { Type: 'Timer' }); },
  };
}
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-02T00:00:00Z')); });
afterEach(() => vi.useRealTimers());
describe('companion service permissions, transactions and delivery', () => {
  it('restricts invitation creation and preview, consumes the token once', async () => {
    const h = harness();
    expect((await h.call('stranger', { action: 'invite', habitId: 'habit' })).ok).toBe(false);
    const invited = await h.call('owner', { action: 'invite', habitId: 'habit' });
    const preview = await h.call('friend', { action: 'preview', token: invited.data.token });
    expect(Object.keys(preview.data).sort()).toEqual(['maxIntervalDays', 'name', 'self', 'templates']);
    expect((await h.call('owner', { action: 'accept', token: invited.data.token })).ok).toBe(false);
    expect((await h.call('friend', { action: 'accept', token: invited.data.token })).ok).toBe(true);
    expect((await h.call('other', { action: 'accept', token: invited.data.token })).ok).toBe(false);
  });
  it('allows only one concurrent acceptance', async () => {
    const h = harness();
    const invited = await h.call('owner', { action: 'invite', habitId: 'habit' });
    const results = await Promise.all(['a', 'b'].map((user) => h.call(user, { action: 'accept', token: invited.data.token })));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });
  it('expires and replaces invitation tokens', async () => {
    const h = harness();
    const first = await h.call('owner', { action: 'invite', habitId: 'habit' });
    const second = await h.call('owner', { action: 'invite', habitId: 'habit' });
    expect((await h.call('friend', { action: 'preview', token: first.data.token })).ok).toBe(false);
    vi.advanceTimersByTime(48 * policy.HOUR);
    expect((await h.call('friend', { action: 'accept', token: second.data.token })).ok).toBe(false);
  });
  it('denies third-party access and hides private history', async () => {
    const h = harness(); const id = await h.active();
    expect((await h.call('stranger', { action: 'get', id })).ok).toBe(false);
    expect((await h.call('stranger', { action: 'end', id })).ok).toBe(false);
    const result = await h.call('friend', { action: 'get', id });
    expect(JSON.stringify(result)).not.toContain('PRIVATE');
    expect(result.data.habit.completions).toBeUndefined();
    expect(result.data.habitId).toBeNull();
  });
  it('records missing authorization, deduplicates events, then sends once with a grant', async () => {
    const h = harness(); const id = await h.active();
    vi.setSystemTime(new Date('2026-12-04T04:00:00Z'));
    await h.sweep(); await h.sweep();
    expect(Object.values(h.state().companion_events)).toHaveLength(1);
    expect(Object.values(h.state().companion_events)[0].status).toBe('needs_authorization');
    expect(h.send).not.toHaveBeenCalled();
    const grant = { action: 'grant', id, nonce: 'one', templateIds: ['before'] };
    await h.call('friend', grant); await h.call('friend', grant);
    await Promise.all([h.sweep(), h.sweep()]);
    expect(h.send).toHaveBeenCalledTimes(1);
    expect(h.send.mock.calls[0][0].touser).toBe('friend');
    expect(Object.values(h.state().companion_events)[0].status).toBe('sent');
    expect(Object.values(h.state().companion_credits)[0].counts).toEqual(expect.objectContaining({}));
    expect(Object.values(Object.values(h.state().companion_credits)[0].counts)).toEqual([0]);
  });
  it('sends overdue and completion events, without repeated overdue on later days', async () => {
    const h = harness(); const id = await h.active();
    await h.call('friend', { action: 'grant', id, nonce: 'one', templateIds: ['overdue', 'completed'] });
    vi.setSystemTime(new Date('2026-12-05T00:00:00Z')); await h.sweep();
    vi.advanceTimersByTime(policy.HOUR); await h.sweep();
    const habit = h.state().habits.habit;
    habit.lastCompletedAt = new Date(); habit.completions.push(new Date());
    await h.sweep(); await h.sweep();
    expect(h.send.mock.calls.map(([message]) => message.templateId)).toEqual(['overdue', 'completed']);
  });
  it('cancels old window notifications on a completed or edited cycle', async () => {
    const h = harness(); await h.active();
    vi.setSystemTime(new Date('2026-12-04T05:00:00Z')); await h.sweep();
    h.state().habits.habit.maxIntervalDays = 4;
    await h.sweep();
    expect(Object.values(h.state().companion_events)[0].status).toBe('cancelled');
  });
  it('rate limits nudges, restricts subscription roles and records the owner inbox', async () => {
    const h = harness(); const id = await h.active();
    expect((await h.call('owner', { action: 'nudge', id })).ok).toBe(false);
    expect((await h.call('friend', { action: 'grant', id, nonce: 'bad', templateIds: ['nudge'] })).ok).toBe(false);
    expect((await h.call('friend', { action: 'nudge', id })).ok).toBe(true);
    expect((await h.call('friend', { action: 'nudge', id })).ok).toBe(false);
    await h.sweep();
    const inbox = await h.call('owner', { action: 'get', id });
    expect(inbox.data.activity[0].kind).toBe('nudge');
    expect(inbox.data.activity[0].status).toBe('needs_authorization');
  });
  it('ends access immediately and cancels pending messages even after re-inviting', async () => {
    const h = harness(); const id = await h.active();
    await h.call('friend', { action: 'nudge', id });
    await h.call('friend', { action: 'end', id });
    expect((await h.call('friend', { action: 'get', id })).data.habit).toBeNull();
    vi.advanceTimersByTime(1000);
    const next = await h.call('owner', { action: 'invite', habitId: 'habit' });
    await h.call('new_friend', { action: 'accept', token: next.data.token });
    await h.sweep();
    expect((await h.call('friend', { action: 'get', id })).ok).toBe(false);
    expect(Object.values(h.state().companion_events)[0].status).toBe('cancelled');
  });
  it('does not silently use personal templates or report failed sends as success', async () => {
    const empty = harness(false); await empty.active();
    vi.setSystemTime(new Date('2026-12-04T04:00:00Z')); await empty.sweep();
    expect(Object.values(empty.state().companion_events)[0].status).toBe('not_configured');
    const h = harness(); const id = await h.active();
    await h.call('friend', { action: 'grant', id, nonce: 'one', templateIds: ['before'] });
    h.send.mockRejectedValueOnce({ errCode: 43101 });
    await h.sweep(); await h.sweep();
    expect(h.send).toHaveBeenCalledTimes(1);
    expect(Object.values(h.state().companion_events)[0].status).toBe('failed');
  });
  it('records overdue at midnight, waits until nine, and suppresses it if completed earlier', async () => {
    for (const completed of [true, false]) {
      const h = harness(); const id = await h.active();
      await h.call('friend', { action: 'grant', id, nonce: 'one', templateIds: ['overdue'] });
      vi.setSystemTime(new Date('2026-12-04T16:00:00Z'));
      await h.sweep();
      expect(Object.values(h.state().companion_events)[0].status).toBe('morning');
      expect(h.send).not.toHaveBeenCalled();
      if (completed) {
        const habit = h.state().habits.habit;
        habit.lastCompletedAt = new Date(); habit.completions.push(new Date());
      }
      vi.advanceTimersByTime(9 * policy.HOUR);
      await h.sweep();
      expect(h.send).toHaveBeenCalledTimes(completed ? 0 : 1);
      vi.setSystemTime(new Date('2026-12-02T00:00:00Z'));
    }
  });
  it('keeps encouragement in-app once per completion and does not spend a new grant on stale news', async () => {
    const h = harness(); const id = await h.active();
    const cheer = { action: 'encourage', id };
    expect((await h.call('friend', cheer)).ok).toBe(false);
    vi.advanceTimersByTime(1000);
    const habit = h.state().habits.habit;
    habit.lastCompletedAt = new Date(); habit.completions.push(new Date());
    expect((await h.call('owner', cheer)).ok).toBe(false);
    await h.call('friend', cheer); await h.call('friend', cheer);
    await h.sweep();
    vi.advanceTimersByTime(24 * policy.HOUR);
    await h.call('friend', { action: 'grant', id, nonce: 'new', templateIds: ['completed'] });
    await h.sweep();
    const result = (await h.call('friend', { action: 'get', id })).data;
    expect(result.activity.map((a) => a.status).sort()).toEqual(['expired', 'in_app']);
    expect(result.subscriptions.find((a) => a.kind === 'completed').count).toBe(1);
    expect(h.send).not.toHaveBeenCalled();
  });
  it('rejects user attempts to invoke the timer worker', async () => {
    const h = harness();
    expect((await h.call('owner', { Type: 'Timer' })).ok).toBe(false);
    expect((await h.call(null, { action: 'list' })).ok).toBe(false);
  });
});
