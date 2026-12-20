const cloud = require('wx-server-sdk');
const {
  InputError, clientTime,
  mergeCompletions,
  normalizeCreateInput,
  normalizeHistory,
  normalizeOperationId,
  normalizeUpdateInput,
  validateAction,
  validateHabitId,
} = require('./validation');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const command = db.command;
const habits = db.collection('habits');
const reminderJobs = db.collection('reminder_jobs');

function publicHabit(document) {
  if (!document) return null;
  const { _openid, recentOperationIds, ...safe } = document;
  return safe;
}

async function ownedHabit(id, openid) {
  const result = await habits.where({ _id: id, _openid: openid }).limit(1).get();
  if (!result.data.length) {
    const error = new Error('习惯不存在');
    error.code = 'NOT_FOUND';
    throw error;
  }
  return result.data[0];
}

async function list(openid) {
  const result = await habits
    .where({ _openid: openid, archivedAt: null })
    .orderBy('createdAt', 'desc')
    .limit(100)
    .get();
  return result.data.map(publicHabit);
}

async function get(event, openid) {
  return publicHabit(await ownedHabit(validateHabitId(event.id), openid));
}

async function create(event, openid) {
  const input = normalizeCreateInput(event.input);
  const createdAt = clientTime(event.input.createdAt);
  const history = normalizeHistory(event.input.completions, createdAt);
  if (input.clientId) {
    const existing = await habits
      .where({ _openid: openid, clientId: input.clientId })
      .limit(1)
      .get();
    if (existing.data.length) {
      const current = existing.data[0];
      // Completions recorded on this device while offline or before the
      // habit reached the cloud are merged, so reminders use the real anchor.
      const merged = mergeCompletions(current.completions || [], history);
      if (!merged) return publicHabit(current);
      await habits.where({ _id: current._id, _openid: openid }).update({
        data: { ...merged, updatedAt: db.serverDate() },
      });
      return publicHabit({ ...current, ...merged });
    }
  }

  const now = db.serverDate();
  const document = {
    _openid: openid,
    ...input,
    createdAt,
    updatedAt: now,
    lastCompletedAt: history.length ? history[history.length - 1] : null,
    completions: history,
    recentOperationIds: [],
    archivedAt: null,
  };
  const result = await habits.add({ data: document });
  return publicHabit({ _id: result._id, ...document });
}

async function complete(event, openid) {
  const id = validateHabitId(event.id);
  const operationId = normalizeOperationId(event.operationId);
  const current = await ownedHabit(id, openid);
  if ((current.recentOperationIds || []).includes(operationId)) return publicHabit(current);

  const now = clientTime(event.completedAt);
  // The same completion may already have arrived through create's history merge.
  const known = (current.completions || []).some((value) => +new Date(value) === +now);
  const completions = (known ? [...current.completions] : [...(current.completions || []), now])
    .sort((a, b) => +new Date(a) - +new Date(b)).slice(-500);
  const recentOperationIds = [...(current.recentOperationIds || []), operationId].slice(-20);
  await habits.where({
    _id: id,
    _openid: openid,
    recentOperationIds: command.nin([operationId]),
  }).update({
    data: {
      lastCompletedAt: completions[completions.length - 1],
      completions,
      recentOperationIds,
      updatedAt: db.serverDate(),
    },
  });
  return publicHabit(await ownedHabit(id, openid));
}

async function update(event, openid) {
  const id = validateHabitId(event.id);
  const input = normalizeUpdateInput(event.input);
  await ownedHabit(id, openid);
  await habits.where({ _id: id, _openid: openid }).update({
    data: { ...input, updatedAt: db.serverDate() },
  });
  return publicHabit(await ownedHabit(id, openid));
}

async function remove(event, openid) {
  const id = validateHabitId(event.id);
  await ownedHabit(id, openid);
  await reminderJobs.where({ _openid: openid, habitId: id, status: 'pending' }).update({
    data: { status: 'cancelled', cancelledAt: db.serverDate() },
  });
  await habits.where({ _id: id, _openid: openid }).remove();
  return { id, deleted: true };
}

exports.main = async (event = {}) => {
  const openid = cloud.getWXContext().OPENID;
  if (!openid) return { ok: false, error: { code: 'UNAUTHENTICATED', message: '无法识别当前微信用户' } };

  try {
    const action = validateAction(event.action);
    let data;
    if (action === 'list') data = await list(openid);
    if (action === 'get') data = await get(event, openid);
    if (action === 'create') data = await create(event, openid);
    if (action === 'update') data = await update(event, openid);
    if (action === 'complete') data = await complete(event, openid);
    if (action === 'delete') data = await remove(event, openid);
    return { ok: true, data };
  } catch (error) {
    const known = error instanceof InputError || error.code === 'NOT_FOUND';
    if (!known) console.error('habits function failed', { code: error.code, message: error.message });
    return {
      ok: false,
      error: {
        code: known ? error.code : 'INTERNAL_ERROR',
        message: known ? error.message : '服务暂时不可用，请稍后重试',
      },
    };
  }
};
