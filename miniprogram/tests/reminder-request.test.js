import { describe, expect, it } from 'vitest';
const { buildReminderInput } = require('../utils/reminder-request');

const habit = {
  id: 'local-habit-1',
  name: '英语听力',
  maxIntervalDays: 3,
  reminderTime: '21:00',
};

describe('buildReminderInput', () => {
  it('builds a deadline request from the calculated due date', () => {
    expect(buildReminderInput({
      habit,
      remoteHabitId: 'remote-habit-1',
      dueDate: '2026-11-25',
      kind: 'deadline',
      timezoneOffsetMinutes: -60,
    })).toEqual({
      habitId: 'remote-habit-1',
      kind: 'deadline',
      localDate: '2026-11-25',
      localTime: '21:00',
      timezoneOffsetMinutes: -60,
    });
  });

  it('uses the chosen time and current local date for later today', () => {
    expect(buildReminderInput({
      habit,
      remoteHabitId: 'remote-habit-1',
      kind: 'later_today',
      laterTime: '22:00',
      now: new Date(2026, 10, 22, 17, 0),
      timezoneOffsetMinutes: -60,
    })).toMatchObject({
      kind: 'later_today',
      localDate: '2026-11-22',
      localTime: '22:00',
    });
  });
});
