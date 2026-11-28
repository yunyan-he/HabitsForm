import { describe, expect, it } from 'vitest';

const {
  reminderFromJob,
  reminderPresentation,
  reminderRefreshPresentation,
} = require('../utils/reminder-presentation');

describe('reminder presentation', () => {
  const dueToday = { status: 'due_today' };

  it('shows later reminder only when action is due and no reminder is pending', () => {
    expect(reminderPresentation({ habitState: dueToday, today: '2026-11-22' }).showLaterReminder).toBe(true);
    expect(reminderPresentation({ habitState: { status: 'safe' }, today: '2026-11-22' }).showLaterReminder).toBe(false);
  });

  it('hides later reminder when a deadline reminder will arrive today', () => {
    const result = reminderPresentation({
      habitState: dueToday,
      today: '2026-11-22',
      reminders: { deadline: { status: 'pending', localDate: '2026-11-22', time: '21:00' } },
    });
    expect(result.showLaterReminder).toBe(false);
    expect(result.deadlineReminderCopy).toBe('今天 21:00 会提醒');
  });

  it('keeps a future deadline reminder visible with its scheduled date and time', () => {
    const result = reminderPresentation({
      habitState: { status: 'safe' },
      today: '2026-11-22',
      reminders: { deadline: { status: 'pending', localDate: '2026-11-25', time: '21:00' } },
    });
    expect(result.showDeadlineSetup).toBe(false);
    expect(result.deadlineReminderCopy).toBe('11 月 25 日 21:00 会提醒');
  });

  it('offers a persistent setup action when no deadline reminder is active', () => {
    const result = reminderPresentation({
      habitState: { status: 'safe' },
      today: '2026-11-22',
      reminders: {},
    });
    expect(result.showDeadlineSetup).toBe(true);
    expect(result.deadlineReminderCopy).toBe('');
  });

  it('uses the failure retry state instead of also showing the setup action', () => {
    const result = reminderPresentation({
      habitState: { status: 'safe' },
      today: '2026-11-22',
      reminders: { deadline: { type: 'deadline', status: 'failed' } },
    });
    expect(result.showDeadlineSetup).toBe(false);
    expect(result.failedReminderKind).toBe('deadline');
  });

  it('keeps completion reminder synchronization visible until it finishes', () => {
    const result = reminderPresentation({
      habitState: { status: 'completed_today' },
      today: '2026-11-22',
      reminders: { deadline: { type: 'deadline', status: 'syncing' } },
    });
    expect(result.deadlineSyncCopy).toBe('正在安排下一次截止提醒…');
    expect(result.showDeadlineSetup).toBe(false);
    expect(result.failedReminderCopy).toBe('');
  });

  it('keeps a completion synchronization failure visible with a retry action', () => {
    const result = reminderPresentation({
      habitState: { status: 'completed_today' },
      today: '2026-11-22',
      reminders: { deadline: { type: 'deadline', status: 'sync_failed' } },
    });
    expect(result.deadlineSyncCopy).toBe('');
    expect(result.showDeadlineSetup).toBe(false);
    expect(result.failedReminderCopy).toBe('下一次截止提醒安排失败');
    expect(result.failedReminderKind).toBe('deadline');
  });

  it('explains that an interval changed even when its reminder did not move', () => {
    const result = reminderPresentation({
      habitState: { status: 'safe' },
      today: '2026-11-22',
      reminders: { deadline: { type: 'deadline', status: 'reschedule_failed' } },
    });
    expect(result.showDeadlineSetup).toBe(false);
    expect(result.failedReminderCopy).toBe('最大间隔已更新，但截止提醒移动失败');
    expect(result.failedReminderActionCopy).toBe('重新移动');
    expect(result.failedReminderKind).toBe('deadline');
  });

  it('shows the existing later reminder instead of another action', () => {
    const result = reminderPresentation({
      habitState: dueToday,
      today: '2026-11-22',
      reminders: { laterToday: { status: 'pending', time: '22:00' } },
    });
    expect(result.showLaterReminder).toBe(false);
    expect(result.laterReminderCopy).toBe('今天 22:00');
  });

  it('normalizes a cloud job for local display', () => {
    expect(reminderFromJob({
      _id: 'job-1', localDate: '2026-11-22', localTime: '22:00', status: 'pending',
    }, 'later_today')).toEqual({
      id: 'job-1', type: 'later_today', localDate: '2026-11-22', localTime: '22:00',
      time: '22:00', label: '今天 22:00', status: 'pending',
    });
  });

  it('surfaces a failed reminder with its retry kind', () => {
    const result = reminderPresentation({
      habitState: dueToday,
      today: '2026-11-22',
      reminders: { laterToday: { type: 'later_today', status: 'failed' } },
    });
    expect(result.failedReminderCopy).toBe('微信提醒发送失败');
    expect(result.failedReminderKind).toBe('later_today');
  });

  it('keeps an unverified cloud status visible until retry succeeds', () => {
    expect(reminderRefreshPresentation({ failed: true, busy: false })).toEqual({
      reminderStatusErrorCopy: '暂时无法确认提醒状态',
      reminderStatusActionCopy: '重新加载',
    });
    expect(reminderRefreshPresentation({ failed: true, busy: true })).toEqual({
      reminderStatusErrorCopy: '暂时无法确认提醒状态',
      reminderStatusActionCopy: '正在加载…',
    });
    expect(reminderRefreshPresentation({ failed: false, busy: false })).toEqual({
      reminderStatusErrorCopy: '',
      reminderStatusActionCopy: '',
    });
  });
});
