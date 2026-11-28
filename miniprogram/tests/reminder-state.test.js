import { describe, expect, it } from 'vitest';

const {
  deadlineSyncFailed,
  deadlineSyncing,
  deadlineRescheduleFailed,
  normalizeReminderState,
  reconcileDeadline,
  withReminder,
} = require('../utils/reminder-state');

describe('local reminder state', () => {
  it('migrates a legacy later reminder without losing it', () => {
    const later = { type: 'later_today', label: '今天 22:00' };
    expect(normalizeReminderState({ reminder: later })).toEqual({
      deadline: null,
      laterToday: later,
    });
  });

  it('updates only the requested reminder kind', () => {
    const habit = { reminders: { deadline: { id: 'd1' }, laterToday: { id: 'l1' } } };
    expect(withReminder(habit, 'deadline', { id: 'd2' }).reminders).toEqual({
      deadline: { id: 'd2' },
      laterToday: { id: 'l1' },
    });
  });

  it('creates persistent syncing and failed deadline states', () => {
    const syncing = deadlineSyncing('2026-11-25', '21:00', '2026-11-22T20:00:00.000Z');
    expect(syncing).toEqual({
      type: 'deadline', status: 'syncing', localDate: '2026-11-25',
      localTime: '21:00', time: '21:00', syncStartedAt: '2026-11-22T20:00:00.000Z',
    });
    expect(deadlineSyncFailed(syncing)).toEqual({ ...syncing, status: 'sync_failed' });
  });

  it('does not let a stale cloud response overwrite an active completion sync', () => {
    const local = deadlineSyncing('2026-11-25', '21:00', '2026-11-22T20:00:00.000Z');
    const staleRemote = { type: 'deadline', status: 'pending', localDate: '2026-11-22', localTime: '21:00' };
    expect(reconcileDeadline(local, staleRemote, '2026-11-22T20:00:10.000Z')).toEqual(local);
  });

  it('turns an abandoned completion sync into a retryable failure', () => {
    const local = deadlineSyncing('2026-11-25', '21:00', '2026-11-22T20:00:00.000Z');
    expect(reconcileDeadline(local, null, '2026-11-22T20:00:31.000Z').status).toBe('sync_failed');
  });

  it('preserves the intended deadline when moving a reminder fails', () => {
    const previous = {
      type: 'deadline', status: 'pending', localDate: '2026-11-26',
      localTime: '21:00', time: '21:00',
    };
    expect(deadlineRescheduleFailed(previous, '2026-11-28', '21:00')).toEqual({
      ...previous,
      status: 'reschedule_failed',
      targetLocalDate: '2026-11-28',
      targetLocalTime: '21:00',
    });
  });

  it('does not let the old cloud deadline hide a failed reminder move', () => {
    const local = deadlineRescheduleFailed(
      { type: 'deadline', status: 'pending', localDate: '2026-11-26', localTime: '21:00' },
      '2026-11-28',
      '21:00',
    );
    const staleRemote = { type: 'deadline', status: 'pending', localDate: '2026-11-26', localTime: '21:00' };
    expect(reconcileDeadline(local, staleRemote)).toEqual(local);
  });
});
