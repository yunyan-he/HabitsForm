const ACTIONS = new Set(['list', 'get', 'create', 'update', 'complete', 'delete']);
const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

class InputError extends Error {
  constructor(message) {
    super(message);
    this.name = 'InputError';
    this.code = 'INVALID_INPUT';
  }
}

function validateAction(value) {
  if (!ACTIONS.has(value)) throw new InputError('操作无效');
  return value;
}

function validateHabitId(value) {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) {
    throw new InputError('习惯标识无效');
  }
  return value;
}

function normalizeTimezoneOffset(value) {
  const offset = Number(value);
  if (!Number.isInteger(offset) || offset < -840 || offset > 840) {
    throw new InputError('时区无效');
  }
  return offset;
}

function normalizeCreateInput(input = {}) {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < 1 || name.length > 40) {
    throw new InputError('习惯名称需要 1–40 个字符');
  }

  const maxIntervalDays = Number(input.maxIntervalDays);
  if (!Number.isInteger(maxIntervalDays) || maxIntervalDays < 1 || maxIntervalDays > 365) {
    throw new InputError('最大间隔需要在 1–365 天之间');
  }

  if (typeof input.reminderTime !== 'string' || !TIME_PATTERN.test(input.reminderTime)) {
    throw new InputError('提醒时间无效');
  }

  let clientId = null;
  if (input.clientId !== undefined && input.clientId !== null && input.clientId !== '') {
    clientId = validateHabitId(input.clientId);
  }

  return {
    name,
    maxIntervalDays,
    reminderTime: input.reminderTime,
    timezoneOffsetMinutes: normalizeTimezoneOffset(input.timezoneOffsetMinutes),
    clientId,
  };
}

function normalizeOperationId(value) {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) {
    throw new InputError('操作标识无效');
  }
  return value;
}

function normalizeUpdateInput(input = {}) {
  const maxIntervalDays = Number(input.maxIntervalDays);
  if (!Number.isInteger(maxIntervalDays) || maxIntervalDays < 1 || maxIntervalDays > 365) {
    throw new InputError('最大间隔需要在 1–365 天之间');
  }
  return { maxIntervalDays };
}

module.exports = {
  InputError,
  normalizeCreateInput,
  normalizeOperationId,
  normalizeUpdateInput,
  validateAction,
  validateHabitId,
};
