import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { deadline, cycle, candidates, relevant, snapshot, messageData, initialHistory } = require('../../cloudfunctions/companions/policy');
const habit = { name: '阅读', createdAt: '2026-12-01T10:00:00Z', lastCompletedAt: null,
  maxIntervalDays: 3, timezoneOffsetMinutes: -480, completions: [], updatedAt: '2026-12-01T10:00:00Z' };
const relation = { status: 'active', acceptedAt: new Date('2026-12-02T00:00:00Z') };
const event = (kind, h = habit) => ({ kind, cycle: cycle(h), generation: +relation.acceptedAt });
describe('companion deadline and event policy', () => {
  it('initializes an empty remote history without overwriting existing cloud completions', () => {
    const input = { createdAt: habit.createdAt, completions: ['2026-12-02T10:00:00Z'] };
    expect(initialHistory(input, habit, new Date('2026-12-03T00:00:00Z')).lastCompletedAt.toISOString()).toBe('2026-12-02T10:00:00.000Z');
    expect(initialHistory(input, { ...habit, completions: ['2026-12-02T12:00:00Z'] })).toBeNull();
    expect(() => initialHistory({ ...input, completions: ['bad'] }, habit)).toThrow();
    expect(() => initialHistory(input, habit, new Date('2026-12-01T12:00:00Z'))).toThrow();
  });
  it('uses the end of the calendar deadline day, independently of personal reminder time', () => {
    expect(deadline({ ...habit, reminderTime: '09:00' }).toISOString()).toBe('2026-12-04T16:00:00.000Z');
    expect(snapshot(habit).dueDate).toBe('2026-12-04');
  });
  it('emits only in the 12-hour window, then emits one overdue candidate', () => {
    expect(candidates(habit, relation, new Date('2026-12-04T03:59:59Z'))).toEqual([]);
    expect(candidates(habit, relation, new Date('2026-12-04T04:00:00Z'))[0].kind).toBe('before');
    expect(candidates(habit, relation, new Date('2026-12-04T16:00:00Z'))[0].kind).toBe('overdue');
    expect(candidates(habit, relation, new Date('2026-12-07T16:00:00Z'))[0].key).toBe(cycle(habit));
  });
  it('suppresses expired pre-deadline messages', () => {
    expect(relevant(event('before'), habit, relation, deadline(habit))).toBe(false);
  });
  it('invalidates old notifications after completion or interval editing', () => {
    const now = new Date('2026-12-04T10:00:00Z');
    expect(relevant(event('before'), habit, relation, now)).toBe(true);
    expect(relevant(event('before'), { ...habit, lastCompletedAt: now }, relation, now)).toBe(false);
    expect(relevant(event('before'), { ...habit, maxIntervalDays: 4 }, relation, now)).toBe(false);
  });
  it('records each completion after accepting, including an overdue completion', () => {
    const h = { ...habit, lastCompletedAt: '2026-12-06T00:00:00Z', completions: [
      '2026-12-01T12:00:00Z', '2026-12-05T00:00:00Z', '2026-12-06T00:00:00Z',
    ] };
    const events = candidates(h, relation, new Date('2026-12-06T00:01:00Z'));
    expect(events.map((e) => e.kind)).toEqual(['completed', 'completed']);
    expect(events[0].key).not.toBe(events[1].key);
    expect(events.map((e) => e.late)).toEqual([true, false]);
    const fields = { habitName: 'name', status: 'status', time: 'time', content: 'content', nextStep: 'next' };
    expect(messageData(events[0], h, fields).status.value).toBe('逾期后完成');
  });
  it('revokes access and pending events on end, deletion, or a replacement companion', () => {
    expect(relevant(event('overdue'), habit, { ...relation, status: 'ended' })).toBe(false);
    expect(relevant(event('overdue'), null, relation)).toBe(false);
    expect(relevant(event('overdue'), habit, { ...relation, acceptedAt: new Date() })).toBe(false);
  });
  it('expires nudges after 24 hours or when the habit cycle changes', () => {
    const nudge = { ...event('nudge'), createdAt: '2026-12-04T00:00:00Z' };
    expect(relevant(nudge, habit, relation, new Date('2026-12-04T23:59:59Z'))).toBe(true);
    expect(relevant(nudge, habit, relation, new Date('2026-12-05T00:00:00Z'))).toBe(false);
  });
  it('handles month/year rollover and negative timezone offsets', () => {
    expect(deadline({ ...habit, createdAt: '2026-12-31T23:00:00Z', timezoneOffsetMinutes: 60, maxIntervalDays: 1 }).toISOString()).toBe('2027-01-02T01:00:00.000Z');
  });
  it('builds a bounded message without revealing private habit history', () => {
    const fields = { habitName: 'thing1', status: 'thing2', time: 'time3', content: 'thing4', nextStep: 'thing5' };
    const data = messageData({ ...event('completed'), createdAt: '2026-12-04T10:00:00Z' }, { ...habit, notes: 'SECRET' }, fields);
    expect(Object.keys(data)).toHaveLength(5);
    expect(JSON.stringify(data)).not.toContain('SECRET');
    expect(data.time3.value).toBe('2026-12-04 18:00');
  });
});
