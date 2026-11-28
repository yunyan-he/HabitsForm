const { dateKey } = require('./habit-state');

function buildReminderInput({
  habit,
  remoteHabitId,
  dueDate,
  kind,
  laterDate,
  laterTime,
  now = new Date(),
  timezoneOffsetMinutes = now.getTimezoneOffset(),
}) {
  return {
    habitId: remoteHabitId,
    kind,
    localDate: kind === 'later_today' ? (laterDate || dateKey(now)) : dueDate,
    localTime: kind === 'later_today' ? laterTime : habit.reminderTime,
    timezoneOffsetMinutes,
  };
}

module.exports = { buildReminderInput };
