const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{2}):(\d{2})$/;

function validateLocalDateTime(localDate, localTime, timezoneOffsetMinutes) {
  const dateMatch = DATE_PATTERN.exec(localDate);
  if (!dateMatch) throw new Error('日期无效');

  const [, yearText, monthText, dayText] = dateMatch;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year
    || check.getUTCMonth() !== month - 1
    || check.getUTCDate() !== day
  ) throw new Error('日期无效');

  const timeMatch = TIME_PATTERN.exec(localTime);
  if (!timeMatch) throw new Error('时间无效');
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (hour > 23 || minute > 59) throw new Error('时间无效');

  const offset = Number(timezoneOffsetMinutes);
  if (!Number.isInteger(offset) || offset < -840 || offset > 840) {
    throw new Error('时区无效');
  }

  return { year, month, day, hour, minute, timezoneOffsetMinutes: offset };
}

function localDateTimeToUtcIso(localDate, localTime, timezoneOffsetMinutes) {
  const value = validateLocalDateTime(localDate, localTime, timezoneOffsetMinutes);
  const utcTime = Date.UTC(
    value.year,
    value.month - 1,
    value.day,
    value.hour,
    value.minute,
  ) + value.timezoneOffsetMinutes * 60 * 1000;
  return new Date(utcTime).toISOString();
}

function nextDeadlineSchedule({ dueDate, reminderTime, timezoneOffsetMinutes }) {
  return {
    localDate: dueDate,
    localTime: reminderTime,
    timezoneOffsetMinutes,
    scheduledAt: localDateTimeToUtcIso(dueDate, reminderTime, timezoneOffsetMinutes),
  };
}

module.exports = {
  localDateTimeToUtcIso,
  nextDeadlineSchedule,
  validateLocalDateTime,
};
