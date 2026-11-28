const { normalizeReminderState } = require('./reminder-state');

function toDate(value) {
  return value instanceof Date ? value : new Date(value);
}

function dateParts(value) {
  const date = toDate(value);
  return {
    year: date.getFullYear(),
    month: date.getMonth(),
    day: date.getDate(),
  };
}

function dateKey(value) {
  const { year, month, day } = dateParts(value);
  return [year, String(month + 1).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
}

function dayNumber(value) {
  const { year, month, day } = dateParts(value);
  return Date.UTC(year, month, day) / 86400000;
}

function daysBetween(from, to) {
  return dayNumber(to) - dayNumber(from);
}

function addCalendarDays(value, amount) {
  const { year, month, day } = dateParts(value);
  const result = new Date(year, month, day + amount, 12, 0, 0);
  return dateKey(result);
}

function getHabitState(habit, now = new Date()) {
  const anchor = habit.lastCompletedAt || habit.createdAt;
  const daysSince = daysBetween(anchor, now);
  const remainingDays = habit.maxIntervalDays - daysSince;
  const completionCount = (habit.completions || []).length;

  let status = 'safe';
  if (habit.lastCompletedAt && dateKey(habit.lastCompletedAt) === dateKey(now)) {
    status = 'completed_today';
  } else if (remainingDays < 0) {
    status = 'overdue';
  } else if (remainingDays === 0) {
    status = 'due_today';
  } else if (remainingDays === 1) {
    status = 'due_soon';
  }

  return {
    status,
    daysSince,
    remainingDays,
    overdueDays: Math.max(0, -remainingDays),
    dueDate: addCalendarDays(anchor, habit.maxIntervalDays),
    completionCount,
  };
}

function recordCompletion(habit, completedAt = new Date().toISOString()) {
  const reminders = normalizeReminderState(habit);
  return {
    ...habit,
    lastCompletedAt: completedAt,
    completions: [...(habit.completions || []), completedAt],
    reminder: null,
    reminders: { ...reminders, laterToday: null },
  };
}

function cloneHabit(habit) {
  return JSON.parse(JSON.stringify(habit));
}

function createCompletionTransition(habit, completedAt = new Date().toISOString()) {
  const before = cloneHabit(habit);
  return {
    before,
    after: recordCompletion(before, completedAt),
  };
}

function undoCompletionTransition(transition) {
  return cloneHabit(transition.before);
}

module.exports = {
  addCalendarDays,
  createCompletionTransition,
  dateKey,
  daysBetween,
  getHabitState,
  recordCompletion,
  undoCompletionTransition,
};
