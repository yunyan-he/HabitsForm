// Everything the cloud needs to find or create this device's habit. Local
// completions travel with it, so the cloud catches up after an offline or
// failed sync. A completion still inside its undo window is left out.
function remoteHabitInput(habit, { excludeCompletedAt = null, now = new Date() } = {}) {
  return {
    clientId: habit.id,
    createdAt: habit.createdAt,
    name: habit.name,
    maxIntervalDays: habit.maxIntervalDays,
    reminderTime: habit.reminderTime,
    timezoneOffsetMinutes: now.getTimezoneOffset(),
    completions: (habit.completions || []).filter((value) => value !== excludeCompletedAt),
  };
}

module.exports = { remoteHabitInput };
