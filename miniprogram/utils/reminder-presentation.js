function isPending(reminder) {
  return reminder?.status === 'pending';
}

function reminderPresentation({ habitState, reminders = {}, today }) {
  const later = reminders.laterToday;
  const deadline = reminders.deadline;
  const hasPendingLater = isPending(later);
  const hasDeadlineToday = isPending(deadline) && deadline.localDate === today;
  const needsTodayAction = ['due_today', 'overdue'].includes(habitState.status);
  const failed = later?.status === 'failed'
    ? later
    : (['failed', 'sync_failed', 'reschedule_failed'].includes(deadline?.status) ? deadline : null);
  const hasPendingDeadline = isPending(deadline);
  const isDeadlineSyncing = deadline?.status === 'syncing';

  let deadlineReminderCopy = '';
  if (hasPendingDeadline) {
    const time = deadline.localTime || deadline.time;
    if (deadline.localDate === today) {
      deadlineReminderCopy = `今天 ${time} 会提醒`;
    } else {
      const [, month, day] = (deadline.localDate || '').split('-').map(Number);
      deadlineReminderCopy = month && day
        ? `${month} 月 ${day} 日 ${time} 会提醒`
        : `${deadline.localDate} ${time} 会提醒`;
    }
  }

  return {
    showLaterReminder: needsTodayAction && !hasPendingLater && !hasDeadlineToday,
    showDeadlineSetup: !hasPendingDeadline
      && !['failed', 'sync_failed', 'syncing', 'reschedule_failed'].includes(deadline?.status),
    laterReminderCopy: hasPendingLater
      ? (later.label || `今天 ${later.localTime || later.time}`)
      : '',
    deadlineReminderCopy,
    deadlineSyncCopy: isDeadlineSyncing ? '正在安排下一次截止提醒…' : '',
    failedReminderCopy: failed
      ? (failed.status === 'sync_failed'
        ? '下一次截止提醒安排失败'
        : (failed.status === 'reschedule_failed'
          ? '最大间隔已更新，但截止提醒移动失败'
          : '微信提醒发送失败'))
      : '',
    failedReminderActionCopy: failed
      ? (failed.status === 'reschedule_failed' ? '重新移动' : '重新开启')
      : '',
    failedReminderKind: failed?.type || '',
  };
}

function reminderFromJob(job, type) {
  if (!job) return null;
  const time = job.localTime;
  return {
    id: job._id,
    type,
    localDate: job.localDate,
    localTime: time,
    time,
    label: type === 'later_today' ? `今天 ${time}` : `${job.localDate} · ${time}`,
    status: job.status,
  };
}

function reminderRefreshPresentation({ failed, busy }) {
  if (!failed) return { reminderStatusErrorCopy: '', reminderStatusActionCopy: '' };
  return {
    reminderStatusErrorCopy: '暂时无法确认提醒状态',
    reminderStatusActionCopy: busy ? '正在加载…' : '重新加载',
  };
}

module.exports = { reminderFromJob, reminderPresentation, reminderRefreshPresentation };
