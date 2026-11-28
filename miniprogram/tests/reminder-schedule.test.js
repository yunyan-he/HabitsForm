import { describe, expect, it } from 'vitest';
const {
  localDateTimeToUtcIso,
  nextDeadlineSchedule,
  validateLocalDateTime,
} = require('../utils/reminder-schedule');

describe('localDateTimeToUtcIso', () => {
  it('converts Berlin winter local time to UTC', () => {
    expect(localDateTimeToUtcIso('2026-11-15', '21:00', -60))
      .toBe('2026-11-15T20:00:00.000Z');
  });

  it('converts China local time to UTC', () => {
    expect(localDateTimeToUtcIso('2026-11-15', '21:00', -480))
      .toBe('2026-11-15T13:00:00.000Z');
  });

  it('handles conversion across the UTC day boundary', () => {
    expect(localDateTimeToUtcIso('2026-11-15', '00:30', -480))
      .toBe('2026-11-14T16:30:00.000Z');
  });
});

describe('validateLocalDateTime', () => {
  it('rejects invalid calendar dates and times', () => {
    expect(() => validateLocalDateTime('2026-02-30', '21:00', -60)).toThrow('日期无效');
    expect(() => validateLocalDateTime('2026-11-15', '24:00', -60)).toThrow('时间无效');
    expect(() => validateLocalDateTime('2026-11-15', '21:00', 900)).toThrow('时区无效');
  });
});

describe('nextDeadlineSchedule', () => {
  it('uses the due date and habit reminder time', () => {
    expect(nextDeadlineSchedule({
      dueDate: '2026-11-15',
      reminderTime: '21:00',
      timezoneOffsetMinutes: -60,
    })).toEqual({
      localDate: '2026-11-15',
      localTime: '21:00',
      timezoneOffsetMinutes: -60,
      scheduledAt: '2026-11-15T20:00:00.000Z',
    });
  });
});
