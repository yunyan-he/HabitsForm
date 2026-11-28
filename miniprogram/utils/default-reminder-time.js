const DEFAULT_REMINDER_TIME = '21:00';
const DEFAULT_REMINDER_TIME_STORAGE_KEY = 'habitsform.defaultReminderTime';

function defaultReminderTime(value) {
  if (typeof value !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return DEFAULT_REMINDER_TIME;
  }
  return value;
}

module.exports = {
  DEFAULT_REMINDER_TIME,
  DEFAULT_REMINDER_TIME_STORAGE_KEY,
  defaultReminderTime,
};
