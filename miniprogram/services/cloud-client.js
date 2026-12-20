function getCloud() {
  const app = getApp();
  if (!app.globalData.cloudAvailable || !wx.cloud) {
    const error = new Error('云端服务尚未开启');
    error.code = 'CLOUD_UNAVAILABLE';
    throw error;
  }
  return wx.cloud;
}

async function call(name, data) {
  const result = await getCloud().callFunction({ name, data });
  const payload = result && result.result;
  if (!payload || payload.ok !== true) {
    const error = new Error(payload?.error?.message || '云端服务暂时不可用');
    error.code = payload?.error?.code || 'CLOUD_CALL_FAILED';
    throw error;
  }
  return payload.data;
}

function operationId() {
  return `${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

const habits = {
  list: () => call('habits', { action: 'list' }),
  get: (id) => call('habits', { action: 'get', id }),
  create: (input) => call('habits', { action: 'create', input }),
  update: (id, input) => call('habits', { action: 'update', id, input }),
  complete: (id, idempotencyKey = operationId(), completedAt) => call('habits', {
    action: 'complete',
    id,
    operationId: idempotencyKey, completedAt,
  }),
  remove: (id) => call('habits', { action: 'delete', id }),
};

const reminders = {
  plan: (habitId, options) => call('reminders', { action: 'plan', habitId, ...options }),
  create: (input) => call('reminders', { action: 'create', input }),
  cancel: (habitId, kind) => call('reminders', { action: 'cancel', habitId, kind }),
  complete: (input) => call('reminders', { action: 'complete', input }),
  reschedule: (input) => call('reminders', { action: 'reschedule', input }),
  status: (habitId) => call('reminders', { action: 'status', habitId }),
};

module.exports = { call, habits, operationId, reminders };
