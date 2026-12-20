const cloud = require('wx-server-sdk');
const config = require('./config');
const { InputError, normalizeReminderInput, validateId, validateKind } = require('./validation');
const { pendingJobFilter, summarizeJobs } = require('./policy');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const { summary } = require('./schedule');
const crypto = require('crypto');
const db = cloud.database({ throwOnNotFound: false });
const habits = db.collection('habits');
const jobs = db.collection('reminder_jobs');

async function assertOwnedHabit(habitId, openid) {
  const result = await habits.where({ _id: habitId, _openid: openid }).limit(1).get();
  if (!result.data.length) {
    const error = new Error('习惯不存在');
    error.code = 'NOT_FOUND';
    throw error;
  }
  return result.data[0];
}

async function create(event, openid) {
  if (!config.templateId) {
    const error = new Error('提醒模板尚未配置');
    error.code = 'REMINDER_NOT_CONFIGURED';
    throw error;
  }
  const input = normalizeReminderInput(event.input);
  const habit = await assertOwnedHabit(input.habitId, openid);
  if (habit.personalPlan && input.kind === 'deadline') throw new InputError('请在个人提醒中调整');
  await jobs.where(pendingJobFilter(openid, input.habitId, input.kind)).update({
    data: { status: 'cancelled', cancelledAt: db.serverDate() },
  });

  const dedupeKey = `${openid}:${input.habitId}:${input.kind}:${input.scheduledAt.toISOString()}`;
  const existing = await jobs.where({ _openid: openid, dedupeKey }).limit(1).get();
  if (existing.data.length) return existing.data[0];

  const document = {
    _openid: openid,
    ...input,
    habitName: habit.name,
    clientHabitId: habit.clientId || input.habitId,
    templateId: config.templateId,
    authorizationState: 'accepted',
    status: 'pending',
    attemptCount: 0,
    lastErrorCode: null,
    sentAt: null,
    dedupeKey,
    createdAt: db.serverDate(),
  };
  const result = await jobs.add({ data: document });
  return { _id: result._id, ...document };
}

async function cancel(event, openid) {
  const habitId = validateId(event.habitId, '习惯标识');
  const kind = validateKind(event.kind);
  await jobs.where(pendingJobFilter(openid, habitId, kind)).update({
    data: { status: 'cancelled', cancelledAt: db.serverDate() },
  });
  return { habitId, kind, cancelled: true };
}

async function reschedule(event, openid) {
  const input = normalizeReminderInput(event.input);
  await assertOwnedHabit(input.habitId, openid);
  const result = await jobs.where(pendingJobFilter(openid, input.habitId, input.kind)).update({
    data: {
      localDate: input.localDate,
      localTime: input.localTime,
      timezoneOffsetMinutes: input.timezoneOffsetMinutes,
      scheduledAt: input.scheduledAt,
      dedupeKey: `${openid}:${input.habitId}:${input.kind}:${input.scheduledAt.toISOString()}`,
      updatedAt: db.serverDate(),
    },
  });
  if (!result.stats.updated) {
    const error = new Error('原提醒已经失效，请重新开启');
    error.code = 'NOT_FOUND';
    throw error;
  }
  return { ...input, status: 'pending' };
}

async function complete(event, openid) {
  const input = normalizeReminderInput({ ...event.input, kind: 'deadline' });
  await assertOwnedHabit(input.habitId, openid);

  const cancelledLater = await jobs
    .where(pendingJobFilter(openid, input.habitId, 'later_today'))
    .update({ data: { status: 'cancelled', cancelledAt: db.serverDate() } });

  const dedupeKey = `${openid}:${input.habitId}:deadline:${input.scheduledAt.toISOString()}`;
  const movedDeadline = await jobs
    .where(pendingJobFilter(openid, input.habitId, 'deadline'))
    .update({
      data: {
        localDate: input.localDate,
        localTime: input.localTime,
        timezoneOffsetMinutes: input.timezoneOffsetMinutes,
        scheduledAt: input.scheduledAt,
        dedupeKey,
        updatedAt: db.serverDate(),
      },
    });

  return {
    habitId: input.habitId,
    cancelledLater: cancelledLater.stats.updated,
    movedDeadline: movedDeadline.stats.updated,
    deadline: movedDeadline.stats.updated ? {
      localDate: input.localDate,
      localTime: input.localTime,
      scheduledAt: input.scheduledAt,
      status: 'pending',
    } : null,
  };
}

async function plan(event, openid) {
  const habitId = validateId(event.habitId);
  const nonce = event.nonce ? validateId(event.nonce) : null;
  if (nonce && (!config.templateId || event.templateId !== config.templateId)) throw new InputError('请重新允许提醒');
  const settings = event.settings;
  if (settings && (typeof settings.before !== 'boolean' || typeof settings.overdue !== 'boolean')) {
    throw new InputError('提醒设置无效');
  }
  const legacy = await jobs.where(pendingJobFilter(openid, habitId, 'deadline')).limit(1).get();
  return db.runTransaction(async (tx) => {
    const ref = tx.collection('habits').doc(habitId);
    const habit = (await ref.get()).data;
    if (!habit || habit._openid !== openid || habit.archivedAt) throw new InputError('习惯不存在');
    const now = Date.now();
    const p = { before: true, overdue: true, credits: 0, since: now, ...habit.personalPlan };
    if (settings) {
      if (settings.before !== p.before || settings.overdue !== p.overdue) p.since = now;
      p.before = settings.before;
      p.overdue = settings.overdue;
    }
    if (event.review) p.reviewed = String(+new Date(habit.lastCompletedAt || habit.createdAt)) + '/' + habit.maxIntervalDays;
    if (legacy.data.length) {
      const old = tx.collection('reminder_jobs').doc(legacy.data[0]._id);
      const job = (await old.get()).data;
      if (job?.status === 'pending') {
        if (job.authorizationState === 'accepted' && job.templateId === config.templateId) p.credits++;
        await old.update({ data: { status: 'migrated' } });
      }
    }
    if (nonce) {
      const key = crypto.createHash('sha256').update(openid + ':' + nonce).digest('hex');
      const receipt = tx.collection('reminder_jobs').doc(key);
      if (!(await receipt.get()).data) {
        if (!p.credits) p.since = now;
        p.credits++;
        await receipt.set({ data: { status: 'grant', createdAt: new Date() } });
      }
    }
    await ref.update({ data: { personalPlan: p, personalActive: (p.before || p.overdue) && p.credits > 0 } });
    return summary({ ...habit, personalPlan: p });
  });
}

async function status(event, openid) {
  const habitId = validateId(event.habitId, '习惯标识');
  const result = await jobs
    .where({ _openid: openid, habitId })
    .orderBy('createdAt', 'desc')
    .limit(20)
    .get();
  const habit = await assertOwnedHabit(habitId, openid);
  return { ...summarizeJobs(result.data), plan: summary(habit) };
}

exports.main = async (event = {}) => {
  const openid = cloud.getWXContext().OPENID;
  try {
    if (!openid) throw Object.assign(new Error('无法识别当前微信用户'), { code: 'UNAUTHENTICATED' });
    let data;
    if (event.action === 'create') data = await create(event, openid);
    else if (event.action === 'cancel') data = await cancel(event, openid);
    else if (event.action === 'reschedule') data = await reschedule(event, openid);
    else if (event.action === 'complete') data = await complete(event, openid);
    else if (event.action === 'plan') data = await plan(event, openid);
    else if (event.action === 'status') data = await status(event, openid);
    else throw new InputError('操作无效');
    return { ok: true, data };
  } catch (error) {
    const knownCodes = ['INVALID_INPUT', 'NOT_FOUND', 'UNAUTHENTICATED', 'REMINDER_NOT_CONFIGURED'];
    const known = error instanceof InputError || knownCodes.includes(error.code);
    if (!known) console.error('reminders function failed', { code: error.code, message: error.message });
    return {
      ok: false,
      error: {
        code: known ? error.code : 'INTERNAL_ERROR',
        message: known ? error.message : '提醒服务暂时不可用',
      },
    };
  }
};
