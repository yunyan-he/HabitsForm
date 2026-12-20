import { describe, expect, it } from 'vitest';

const {
  clientTime,
  mergeCompletions,
  normalizeCreateInput,
  normalizeHistory,
  normalizeUpdateInput,
  validateAction,
  validateHabitId,
} = require('../../cloudfunctions/habits/validation');

describe('cloud habits validation', () => {
  it('normalizes a valid habit without accepting an owner from the client', () => {
    expect(normalizeCreateInput({
      name: '  英语听力  ',
      maxIntervalDays: '3',
      reminderTime: '21:00',
      timezoneOffsetMinutes: -60,
      openid: 'forged-owner',
    })).toEqual({
      name: '英语听力',
      maxIntervalDays: 3,
      reminderTime: '21:00',
      timezoneOffsetMinutes: -60,
      clientId: null,
    });
  });

  it.each([
    [{ name: '', maxIntervalDays: 3, reminderTime: '21:00', timezoneOffsetMinutes: -60 }, '习惯名称'],
    [{ name: 'a'.repeat(41), maxIntervalDays: 3, reminderTime: '21:00', timezoneOffsetMinutes: -60 }, '习惯名称'],
    [{ name: '听力', maxIntervalDays: 0, reminderTime: '21:00', timezoneOffsetMinutes: -60 }, '最大间隔'],
    [{ name: '听力', maxIntervalDays: 366, reminderTime: '21:00', timezoneOffsetMinutes: -60 }, '最大间隔'],
    [{ name: '听力', maxIntervalDays: 3, reminderTime: '24:00', timezoneOffsetMinutes: -60 }, '提醒时间'],
    [{ name: '听力', maxIntervalDays: 3, reminderTime: '21:00', timezoneOffsetMinutes: 900 }, '时区'],
  ])('rejects invalid create input', (input, message) => {
    expect(() => normalizeCreateInput(input)).toThrow(message);
  });

  it('preserves the tap before midnight even when the undo window ends tomorrow', () => {
    const received = new Date('2026-12-04T16:00:03Z');
    expect(clientTime('2026-12-04T15:59:58Z', received).toISOString()).toBe('2026-12-04T15:59:58.000Z');
    expect(clientTime(undefined, received)).toEqual(received);
    expect(() => clientTime('invalid', received)).toThrow();
    expect(() => clientTime('2026-12-05T01:00:00Z', received)).toThrow();
  });

  it('allows only supported actions and safe document ids', () => {
    expect(validateAction('complete')).toBe('complete');
    expect(() => validateAction('adminList')).toThrow('操作无效');
    expect(validateHabitId('abc_123-xyz')).toBe('abc_123-xyz');
    expect(() => validateHabitId('bad/id')).toThrow('习惯标识');
  });

  it('validates maximum interval updates', () => {
    expect(normalizeUpdateInput({ maxIntervalDays: '7' })).toEqual({ maxIntervalDays: 7 });
    expect(() => normalizeUpdateInput({ maxIntervalDays: 0 })).toThrow('最大间隔');
  });

  it('keeps valid local history and drops entries that would block sync', () => {
    const now = new Date('2026-12-10T12:00:00Z');
    const history = normalizeHistory([
      '2026-12-03T08:00:00.000Z',
      '2026-12-02T08:00:00.000Z',
      '2026-12-03T08:00:00.000Z',
      'not a date',
      '2026-11-01T00:00:00Z',
      '2026-12-11T00:00:00Z',
    ], '2026-12-01T10:00:00Z', now);
    expect(history.map((at) => at.toISOString())).toEqual([
      '2026-12-02T08:00:00.000Z',
      '2026-12-03T08:00:00.000Z',
    ]);
    expect(normalizeHistory(undefined, '2026-12-01T10:00:00Z', now)).toEqual([]);
  });

  it('merges only new completions and moves the anchor to the latest one', () => {
    const existing = [new Date('2026-12-02T08:00:00Z')];
    expect(mergeCompletions(existing, [new Date('2026-12-02T08:00:00Z')])).toBeNull();
    const merged = mergeCompletions(existing, [
      new Date('2026-12-02T08:00:00Z'),
      new Date('2026-12-05T21:30:00Z'),
    ]);
    expect(merged.completions.map((at) => at.toISOString())).toEqual([
      '2026-12-02T08:00:00.000Z',
      '2026-12-05T21:30:00.000Z',
    ]);
    expect(merged.lastCompletedAt.toISOString()).toBe('2026-12-05T21:30:00.000Z');
  });
});
