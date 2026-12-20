import { describe, expect, it } from 'vitest';

const { remoteHabitInput } = require('../utils/remote-habit-input');

const habit = {
  id: '1733000000000-abc',
  name: '阅读',
  maxIntervalDays: 3,
  reminderTime: '21:00',
  createdAt: '2026-12-01T10:00:00.000Z',
  completions: ['2026-12-02T08:00:00.000Z', '2026-12-04T08:00:00.000Z'],
};

describe('remote habit input', () => {
  it('sends the local completion history so the cloud can catch up', () => {
    const input = remoteHabitInput(habit);
    expect(input.clientId).toBe(habit.id);
    expect(input.completions).toEqual(habit.completions);
    expect(Number.isInteger(input.timezoneOffsetMinutes)).toBe(true);
  });

  it('leaves out a completion that can still be undone', () => {
    const input = remoteHabitInput(habit, { excludeCompletedAt: '2026-12-04T08:00:00.000Z' });
    expect(input.completions).toEqual(['2026-12-02T08:00:00.000Z']);
  });

  it('handles habits created before completions were stored', () => {
    expect(remoteHabitInput({ ...habit, completions: undefined }).completions).toEqual([]);
  });
});
