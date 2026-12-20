const HOUR = 3600000;
const COPY = {
  before: ['即将截止', '今天截止，轻轻提醒TA吧'],
  encourage: ['好友为你加油', ''],
  overdue: ['已超出间隔', 'TA尚未完成，可以关心一下'],
  completed: ['已完成', 'TA完成了这次习惯，为TA加油吧'],
  nudge: ['好友提醒', '陪伴你的好友来轻轻提醒你啦'],
};

// Match the existing calendar-day habit model. The deadline is the end of day N,
// not the user's personal notification time on that day.
function deadline(habit) {
  const offset = Number(habit.timezoneOffsetMinutes || 0) * 60000;
  const local = new Date(new Date(habit.lastCompletedAt || habit.createdAt).getTime() - offset);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(),
    local.getUTCDate() + habit.maxIntervalDays + 1) + offset);
}

function cycle(habit) {
  return `${new Date(habit.lastCompletedAt || habit.createdAt).getTime()}_${deadline(habit).getTime()}`;
}

function candidates(habit, relationship, now = new Date()) {
  const due = deadline(habit).getTime();
  const current = cycle(habit);
  const events = [];
  if (now.getTime() >= due) events.push({ kind: 'overdue', key: current });
  else if (now.getTime() >= due - 12 * HOUR) events.push({ kind: 'before', key: current });
  let previous = habit.createdAt;
  for (const completedAt of habit.completions || []) {
    const time = new Date(completedAt).getTime();
    if (time > new Date(relationship.acceptedAt).getTime()) {
      const late = time >= +deadline({ ...habit, lastCompletedAt: previous });
      events.push({ kind: 'completed', key: String(time), completedAt: new Date(time), late });
    }
    previous = completedAt;
  }
  return events;
}

function relevant(event, habit, relationship, now = new Date()) {
  if (!habit || habit.archivedAt || !relationship || relationship.status !== 'active') return false;
  if (event.generation !== new Date(relationship.acceptedAt).getTime()) return false;
  if (event.kind === 'completed') return (habit.completions || []).some(
    (value) => new Date(value).getTime() === new Date(event.completedAt).getTime(),
  );
  if (event.kind === 'nudge') return event.cycle === cycle(habit)
    && now.getTime() - new Date(event.createdAt).getTime() < 24 * HOUR;
  const due = deadline(habit).getTime();
  return event.cycle === cycle(habit) && (event.kind === 'before'
    ? now.getTime() >= due - 12 * HOUR && now.getTime() < due
    : now.getTime() >= due);
}

function deliveryWindow(event, habit, now = new Date()) {
  if (event.kind === 'completed' && +now - +new Date(event.completedAt) >= 24 * HOUR) return 'expired';
  if (event.kind === 'overdue' && +now < +deadline(habit) + 9 * HOUR) return 'morning';
  return 'ready';
}

function snapshot(habit, now = new Date()) {
  const due = deadline(habit);
  const offset = Number(habit.timezoneOffsetMinutes || 0) * 60000;
  const dueDate = new Date(due.getTime() - 1 - offset).toISOString().slice(0, 10);
  return {
    name: habit.name, maxIntervalDays: habit.maxIntervalDays,
    lastCompletedAt: habit.lastCompletedAt || null,
    dueDate, deadlineAt: due, updatedAt: habit.updatedAt,
    status: now >= due ? '已超出间隔' : now.getTime() >= due.getTime() - 12 * HOUR ? '即将截止' : '按自己的节奏继续',
  };
}

function messageData(event, habit, fields) {
  const copy = event.kind === 'completed' && event.late
    ? ['逾期后完成', '这次晚了一点，TA已经完成啦']
    : COPY[event.kind];
  const at = new Date(event.completedAt || event.createdAt);
  const offset = Number(habit.timezoneOffsetMinutes || 0) * 60000;
  const localTime = new Date(at.getTime() - offset).toISOString().slice(0, 16).replace('T', ' ');
  return {
    [fields.habitName]: { value: habit.name.slice(0, 20) },
    [fields.status]: { value: copy[0] },
    [fields.time]: { value: localTime },
    [fields.content]: { value: copy[1] },
    [fields.nextStep]: { value: event.kind === 'nudge' ? '打开查看，按自己的节奏继续' : '打开查看最新状态' },
  };
}

function initialHistory(input, habit, now = new Date()) {
  if (!input || (habit.completions || []).length || habit.lastCompletedAt) return null;
  const createdAt = new Date(input.createdAt);
  const values = input.completions;
  if (!Number.isFinite(+createdAt) || createdAt > now || !Array.isArray(values) || values.length > 500) {
    throw new Error('本机历史记录无效，请先检查习惯记录');
  }
  const completions = [...new Set(values.map((value) => +new Date(value)))].sort((a, b) => a - b).map((value) => new Date(value));
  if (completions.some((at) => !Number.isFinite(+at) || at < createdAt || at > now)) throw new Error('本机完成时间无效');
  return { createdAt, completions, lastCompletedAt: completions.at(-1) || null };
}

module.exports = { deliveryWindow, HOUR, COPY, deadline, cycle, candidates, relevant, snapshot, messageData, initialHistory };
