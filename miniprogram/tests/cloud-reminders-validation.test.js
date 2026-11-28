import { describe, expect, it } from 'vitest';

const {
  normalizeReminderInput,
  validateKind,
} = require('../../cloudfunctions/reminders/validation');

describe('cloud reminder validation', () => {
  it('converts a local deadline into UTC', () => {
    expect(normalizeReminderInput({
      habitId: 'habit_1',
      kind: 'deadline',
      localDate: '2026-11-15',
      localTime: '21:00',
      timezoneOffsetMinutes: -60,
    }, new Date('2026-11-12T12:00:00Z'))).toEqual({
      habitId: 'habit_1',
      kind: 'deadline',
      localDate: '2026-11-15',
      localTime: '21:00',
      timezoneOffsetMinutes: -60,
      scheduledAt: new Date('2026-11-15T20:00:00.000Z'),
    });
  });

  it('rejects past reminders and unknown kinds', () => {
    const now = new Date('2026-11-15T20:00:01Z');
    expect(() => normalizeReminderInput({
      habitId: 'habit_1', kind: 'later_today', localDate: '2026-11-15',
      localTime: '21:00', timezoneOffsetMinutes: -60,
    }, now)).toThrow('未来');
    expect(() => normalizeReminderInput({
      habitId: 'habit_1', kind: 'weekly', localDate: '2026-11-16',
      localTime: '21:00', timezoneOffsetMinutes: -60,
    }, now)).toThrow('类型');
  });

  it('requires a reminder kind when cancelling a job', () => {
    expect(validateKind('deadline')).toBe('deadline');
    expect(validateKind('later_today')).toBe('later_today');
    expect(() => validateKind()).toThrow('类型');
  });
});
