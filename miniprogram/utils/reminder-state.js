const REMINDER_KINDS = ['deadline', 'later_today'];
const DEADLINE_SYNC_TIMEOUT_MS = 30000;

function emptyReminderState() {
  return { deadline: null, laterToday: null };
}

function normalizeReminderState(habit = {}) {
  const reminders = habit.reminders || {};
  const legacyLater = habit.reminder?.type === 'later_today' ? habit.reminder : null;
  const legacyDeadline = habit.reminder?.type === 'deadline' ? habit.reminder : null;

  return {
    deadline: reminders.deadline || legacyDeadline,
    laterToday: reminders.laterToday || legacyLater,
  };
}

function withReminder(habit, kind, reminder) {
  const reminders = normalizeReminderState(habit);
  if (!REMINDER_KINDS.includes(kind)) throw new Error('提醒类型无效');

  return {
    ...habit,
    reminder: null,
    reminders: {
      ...reminders,
      [kind === 'deadline' ? 'deadline' : 'laterToday']: reminder,
    },
  };
}

function deadlineSyncing(localDate, localTime, syncStartedAt = new Date().toISOString()) {
  return {
    type: 'deadline',
    status: 'syncing',
    localDate,
    localTime,
    time: localTime,
    syncStartedAt,
  };
}

function deadlineSyncFailed(reminder) {
  return { ...reminder, type: 'deadline', status: 'sync_failed' };
}

function deadlineRescheduleFailed(reminder, targetLocalDate, targetLocalTime) {
  return {
    ...reminder,
    type: 'deadline',
    status: 'reschedule_failed',
    targetLocalDate,
    targetLocalTime,
  };
}

function reconcileDeadline(local, remote, now = new Date().toISOString()) {
  if (local?.status === 'reschedule_failed') {
    const moved = remote?.status === 'pending' && remote.localDate === local.targetLocalDate;
    return moved ? remote : local;
  }
  if (local?.status !== 'syncing') return remote;
  if (remote?.status === 'pending' && remote.localDate === local.localDate) return remote;
  const elapsed = new Date(now).getTime() - new Date(local.syncStartedAt).getTime();
  return elapsed > DEADLINE_SYNC_TIMEOUT_MS ? deadlineSyncFailed(local) : local;
}

module.exports = {
  deadlineRescheduleFailed,
  deadlineSyncFailed,
  deadlineSyncing,
  emptyReminderState,
  normalizeReminderState,
  reconcileDeadline,
  withReminder,
};
