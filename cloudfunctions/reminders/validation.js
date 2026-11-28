const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{2}):(\d{2})$/;
const KINDS = new Set(['deadline', 'later_today']);

class InputError extends Error {
  constructor(message) {
    super(message);
    this.name = 'InputError';
    this.code = 'INVALID_INPUT';
  }
}

function validateId(value, label = '标识') {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) throw new InputError(`${label}无效`);
  return value;
}

function validateKind(value) {
  if (!KINDS.has(value)) throw new InputError('提醒类型无效');
  return value;
}

function normalizeReminderInput(input = {}, now = new Date()) {
  const habitId = validateId(input.habitId, '习惯标识');
  const kind = validateKind(input.kind);

  const dateMatch = DATE_PATTERN.exec(input.localDate || '');
  if (!dateMatch) throw new InputError('提醒日期无效');
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw new InputError('提醒日期无效');
  }

  const timeMatch = TIME_PATTERN.exec(input.localTime || '');
  const hour = timeMatch ? Number(timeMatch[1]) : -1;
  const minute = timeMatch ? Number(timeMatch[2]) : -1;
  if (!timeMatch || hour > 23 || minute > 59) throw new InputError('提醒时间无效');

  const offset = Number(input.timezoneOffsetMinutes);
  if (!Number.isInteger(offset) || offset < -840 || offset > 840) throw new InputError('时区无效');
  const scheduledAt = new Date(Date.UTC(year, month - 1, day, hour, minute) + offset * 60000);
  if (scheduledAt.getTime() <= now.getTime()) throw new InputError('提醒时间必须在未来');

  return {
    habitId,
    kind,
    localDate: input.localDate,
    localTime: input.localTime,
    timezoneOffsetMinutes: offset,
    scheduledAt,
  };
}

module.exports = { InputError, normalizeReminderInput, validateId, validateKind };
