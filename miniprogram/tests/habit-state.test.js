import { describe, expect, it } from 'vitest';

const {
  addCalendarDays,
  createCompletionTransition,
  getHabitState,
  recordCompletion,
  undoCompletionTransition,
} = require('../utils/habit-state');

describe('habit state', () => {
  it('makes the third day the due date for a three-day interval', () => {
    const habit = {
      createdAt: '2026-11-01T08:00:00+01:00',
      lastCompletedAt: '2026-11-01T20:00:00+01:00',
      maxIntervalDays: 3,
    };

    expect(getHabitState(habit, '2026-11-03T12:00:00+01:00').status).toBe('due_soon');
    expect(getHabitState(habit, '2026-11-04T09:00:00+01:00').status).toBe('due_today');
  });

  it('becomes overdue only after the due date has ended', () => {
    const habit = {
      createdAt: '2026-11-01T08:00:00+01:00',
      lastCompletedAt: '2026-11-01T20:00:00+01:00',
      maxIntervalDays: 3,
    };

    const state = getHabitState(habit, '2026-11-05T09:00:00+01:00');

    expect(state.status).toBe('overdue');
    expect(state.daysSince).toBe(4);
    expect(state.overdueDays).toBe(1);
  });

  it('uses creation time as the initial anchor without creating a completion', () => {
    const habit = {
      createdAt: '2026-11-01T08:00:00+01:00',
      lastCompletedAt: null,
      maxIntervalDays: 3,
    };

    const state = getHabitState(habit, '2026-11-04T09:00:00+01:00');

    expect(state.status).toBe('due_today');
    expect(state.completionCount).toBe(0);
  });

  it('records a completion and moves the next due date', () => {
    const habit = {
      id: 'english',
      createdAt: '2026-11-01T08:00:00+01:00',
      lastCompletedAt: '2026-11-01T20:00:00+01:00',
      maxIntervalDays: 3,
      completions: ['2026-11-01T20:00:00+01:00'],
    };

    const updated = recordCompletion(habit, '2026-11-04T19:30:00+01:00');

    expect(updated.lastCompletedAt).toBe('2026-11-04T19:30:00+01:00');
    expect(updated.completions).toHaveLength(2);
    expect(addCalendarDays(updated.lastCompletedAt, 3)).toBe('2026-11-07');
  });

  it('restores the completion record and pending reminder when completion is undone', () => {
    const habit = {
      id: 'english',
      createdAt: '2026-11-01T08:00:00+01:00',
      lastCompletedAt: '2026-11-01T20:00:00+01:00',
      maxIntervalDays: 3,
      completions: ['2026-11-01T20:00:00+01:00'],
      reminder: {
        type: 'later_today',
        localDate: '2026-11-04',
        time: '22:00',
        label: '今天 22:00',
      },
    };

    const transition = createCompletionTransition(habit, '2026-11-04T19:30:00+01:00');
    expect(transition.after.reminder).toBeNull();
    expect(transition.after.reminders.laterToday).toBeNull();
    expect(transition.after.completions).toHaveLength(2);

    const restored = undoCompletionTransition(transition);
    expect(restored).toEqual(habit);
    expect(restored).not.toBe(habit);
  });

  it('clears only the later reminder when recording completion', () => {
    const habit = {
      createdAt: '2026-11-01T08:00:00+01:00',
      lastCompletedAt: null,
      maxIntervalDays: 3,
      completions: [],
      reminders: {
        deadline: { id: 'deadline-1', status: 'pending' },
        laterToday: { id: 'later-1', status: 'pending' },
      },
    };

    const updated = recordCompletion(habit, '2026-11-04T19:30:00+01:00');

    expect(updated.reminders.deadline).toEqual(habit.reminders.deadline);
    expect(updated.reminders.laterToday).toBeNull();
  });
});
