// Deployed independently in reminders and sendDueReminders. Tests check parity.
const DAY = 86400000;
const MIN = 60000;
const labels = { before: '明天截止', deadline: '今天截止', overdue: '已逾期', review: '调整节奏' };

// Derive every slot from the current habit so edits and completions invalidate
// the old cycle without having to cancel a second queue of scheduled messages.
function slots(habit, now = new Date()) {
  const plan = habit.personalPlan;
  if (!plan || habit.archivedAt) return [];
  const offset = Number(habit.timezoneOffsetMinutes || 0) * MIN;
  const day = (at) => Math.floor((+new Date(at) - offset) / DAY);
  const anchor = day(habit.lastCompletedAt || habit.createdAt);
  const due = anchor + habit.maxIntervalDays;
  const today = day(now);
  const result = [];
  function add(d, time, kind) {
    const [h, m] = time.split(':').map(Number);
    const at = d * DAY + offset + (h * 60 + m) * MIN;
    // Small grace period for the five-minute timer. Never replay yesterday.
    if (d < today || at < +now - 15 * MIN || at <= (plan.lastAt || 0)
      || at < plan.since || result.some((s) => s.at === at)) return;
    const localDate = new Date(d * DAY).toISOString().slice(0, 10);
    result.push({ at, localDate, localTime: time, kind, label: localDate + ' ' + time + ' · ' + labels[kind] });
  }
  if (plan.before) {
    if (due - 1 > anchor) add(due - 1, habit.reminderTime, 'before');
    add(due, habit.reminderTime, 'deadline');
  }
  if (plan.overdue) {
    // Use an evening fallback when the chosen clock is in the morning.
    const evening = habit.reminderTime < '12:00' ? '21:00' : habit.reminderTime;
    add(due + 1, '09:00', 'overdue');
    const start = Math.max(today, due + 1);
    for (let d = start; d <= start + Math.min(plan.credits + 3, 31); d++) {
      add(d, d === due + 1 ? evening : habit.reminderTime, d === due + 7 ? 'review' : 'overdue');
    }
  }
  return result.sort((a, b) => a.at - b.at);
}
function summary(habit, now = new Date()) {
  const p = habit.personalPlan;
  if (!p) return null;
  const upcoming = slots(habit, now).filter((s) => p.credits || s.at > +now);
  return { before: p.before, overdue: p.overdue, credits: p.credits,
    next: p.credits && upcoming.length ? upcoming[0].label : '',
    missing: upcoming[p.credits]?.label || '', outcome: p.outcome || '',
    reviewed: p.reviewed === String(+(new Date(habit.lastCompletedAt || habit.createdAt))) + '/' + habit.maxIntervalDays };
}
module.exports = { slots, summary };
