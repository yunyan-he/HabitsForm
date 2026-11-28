const cloud = require('wx-server-sdk');
const config = require('./config');
const { buildMessageData } = require('./message-data');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const command = db.command;
const jobs = db.collection('reminder_jobs');

function configurationReady() {
  return Boolean(
    config.templateId
    && config.fields.habitName
    && config.fields.reminderTime
    && config.fields.status
    && config.fields.reminderContent
    && config.fields.nextStep,
  );
}

async function lock(job) {
  const result = await jobs.where({ _id: job._id, status: 'pending' }).update({
    data: {
      status: 'sending',
      attemptCount: command.inc(1),
      sendingStartedAt: db.serverDate(),
    },
  });
  return result.stats.updated === 1;
}

async function send(job) {
  if (!await lock(job)) return { id: job._id, outcome: 'skipped' };
  try {
    await cloud.openapi.subscribeMessage.send({
      touser: job._openid,
      templateId: config.templateId,
      page: `pages/detail/index?id=${encodeURIComponent(job.clientHabitId || job.habitId)}`,
      miniprogramState: config.miniprogramState,
      lang: 'zh_CN',
      data: buildMessageData(job, config.fields),
    });
    await jobs.doc(job._id).update({
      data: { status: 'sent', sentAt: db.serverDate(), lastErrorCode: null },
    });
    return { id: job._id, outcome: 'sent' };
  } catch (error) {
    await jobs.doc(job._id).update({
      data: {
        status: 'failed',
        failedAt: db.serverDate(),
        lastErrorCode: String(error.errCode || error.code || 'UNKNOWN').slice(0, 64),
      },
    });
    console.error('subscription message failed', {
      jobId: job._id,
      code: error.errCode || error.code || 'UNKNOWN',
    });
    return { id: job._id, outcome: 'failed' };
  }
}

exports.main = async () => {
  if (!configurationReady()) {
    console.warn('sendDueReminders skipped: template fields are not configured');
    return { ok: false, error: { code: 'REMINDER_NOT_CONFIGURED' } };
  }

  const due = await jobs.where({
    status: 'pending',
    authorizationState: 'accepted',
    scheduledAt: command.lte(new Date()),
  }).orderBy('scheduledAt', 'asc').limit(20).get();
  const results = [];
  for (const job of due.data) results.push(await send(job));
  return { ok: true, processed: results.length, results };
};
