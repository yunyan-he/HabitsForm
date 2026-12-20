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

// A tap just before midnight can reach the server on the next day after undo.
function clientTime(value, fallback = new Date()) {
  if (value == null) return fallback;
  const date = new Date(value);
  if (!Number.isFinite(+date) || +date < 0 || +date > +fallback + 60000) throw new InputError('请检查设备时间');
  return date;
}

// Local completion history uploaded with create. Invalid entries are dropped
// instead of rejected, so one bad record never blocks all cloud sync.
function normalizeHistory(values, createdAt, now = new Date()) {
  if (!Array.isArray(values)) return [];
  const floor = +new Date(createdAt) - 86400000;
  const ceiling = +now + 60000;
  const times = values
    .map((value) => +new Date(value))
    .filter((at) => Number.isFinite(at) && at >= floor && at <= ceiling);
  return [...new Set(times)].sort((a, b) => a - b).slice(-500).map((at) => new Date(at));
}

// Union by timestamp; returns null when nothing new needs to be written.
function mergeCompletions(existing = [], incoming = []) {
  const known = new Set(existing.map((value) => +new Date(value)));
  const added = incoming.filter((value) => !known.has(+new Date(value)));
  if (!added.length) return null;
  const completions = [...existing, ...added]
    .map((value) => new Date(value))
    .sort((a, b) => a - b)
    .slice(-500);
  return { completions, lastCompletedAt: completions[completions.length - 1] };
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
  clientTime,
  InputError,
  mergeCompletions,
  normalizeCreateInput,
  normalizeHistory,
  normalizeOperationId,
  normalizeUpdateInput,
  validateAction,
  validateHabitId,
};
