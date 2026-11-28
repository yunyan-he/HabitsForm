const { dateKey } = require('./habit-state');

function timeKey(value) {
  return `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`;
}

function pickerValueFromDate(value = new Date()) {
  return [value.getHours(), value.getMinutes()];
}

function nextPickerValueToday(now = new Date()) {
  const currentMinute = now.getHours() * 60 + now.getMinutes();
  if (currentMinute >= 23 * 60 + 59) return null;

  const nextFiveMinute = Math.ceil((currentMinute + 1) / 5) * 5;
  const nextMinute = Math.min(nextFiveMinute, 23 * 60 + 59);
  return [Math.floor(nextMinute / 60), nextMinute % 60];
}

function optionFromDate(value, now) {
  const dayDifference = Math.round(
    (new Date(value.getFullYear(), value.getMonth(), value.getDate())
      - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000,
  );
  const dayLabel = dayDifference === 0 ? '今天' : dayDifference === 1 ? '明天' : `${value.getMonth() + 1}月${value.getDate()}日`;
  return {
    localDate: dateKey(value),
    localTime: timeKey(value),
    label: `${dayLabel} ${timeKey(value)}`,
  };
}

function afterHours(hours, now = new Date()) {
  const value = new Date(now.getTime() + hours * 60 * 60 * 1000);
  value.setSeconds(0, 0);
  return optionFromDate(value, now);
}

function customTimeToday(localTime, now = new Date()) {
  const [hour, minute] = localTime.split(':').map(Number);
  const value = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0, 0);
  if (value.getTime() <= now.getTime()) throw new Error('这个时间已经过去了');
  return optionFromDate(value, now);
}

module.exports = {
  afterHours,
  customTimeToday,
  nextPickerValueToday,
  pickerValueFromDate,
  timeKey,
};
