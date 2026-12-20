const cloud = require('wx-server-sdk');
const crypto = require('crypto');
const config = require('./config');
const { deliveryWindow, HOUR, COPY, cycle, candidates, relevant, snapshot, messageData, initialHistory } = require('./policy');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database({ throwOnNotFound: false });
const command = db.command;
const hash = (value) => crypto.createHash('sha256').update(value).digest('hex');
const relations = db.collection('companion_relations');
const events = db.collection('companion_events');

function fail(message) { throw new Error(message); }
function id(value) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(value)) fail('链接或标识无效');
  return value;
}
async function read(store, collection, key) {
  const result = await store.collection(collection).doc(key).get();
  return result.data || null;
}
function template(kind) {
  const t = config.templates[kind];
  return t && t.id && ['habitName', 'status', 'time', 'content', 'nextStep'].every((key) => t.fields[key]) ? t : null;
}
function templates() {
  return Object.fromEntries(Object.keys(COPY).map((kind) => [kind, template(kind)?.id || '']));
}
function participant(relation, openid) {
  return relation && (relation.owner === openid || relation.companion === openid);
}
function safeEvent(event) {
  return { id: event._id, kind: event.kind, label: event.kind === 'completed' && event.late ? '逾期后完成' : COPY[event.kind][0],
    createdAt: event.completedAt || event.createdAt,
    status: event.status, errorCode: event.errorCode || null };
}
async function view(relation, openid) {
  if (!participant(relation, openid)) fail('无法查看这项陪伴');
  const habit = await read(db, 'habits', relation.habitId);
  const activity = await events.where({ relationId: relation._id }).orderBy('createdAt', 'desc').limit(20).get();
  const credit = await read(db, 'companion_credits', hash(openid));
  const kinds = relation.owner === openid ? ['nudge'] : ['before', 'overdue', 'completed'];
  const subscriptions = kinds.map((kind) => {
    const key = template(kind)?.id;
    return { kind, label: COPY[kind][0], configured: Boolean(key), count: key ? credit?.counts?.[hash(key)] || 0 : 0 };
  });
  return { canEncourage: Boolean(habit?.lastCompletedAt && +new Date(habit.lastCompletedAt) > +new Date(relation.acceptedAt)), subscriptions, id: relation._id, habitId: relation.owner === openid ? relation.habitId : null,
    role: relation.owner === openid ? 'owner' : 'companion', status: relation.status,
    habit: relation.status === 'ended' ? null : habit ? snapshot(habit) : null, templates: templates(),
    activity: relation.status === 'ended' ? [] : activity.data.filter((event) => event.generation === new Date(relation.acceptedAt).getTime()
      && (relation.owner === openid || event.recipient === openid || event.actor === openid)).map(safeEvent) };
}

async function invite(event, openid) {
  const habitId = id(event.habitId);
  const relationId = hash(`habit:${habitId}`);
  return db.runTransaction(async (tx) => {
    const habit = await read(tx, 'habits', habitId);
    if (!habit || habit._openid !== openid || habit.archivedAt) fail('习惯不存在');
    const current = await read(tx, 'companion_relations', relationId);
    if (current?.status === 'active') fail('请先解除现有陪伴');
    const history = initialHistory(event.initialHistory, habit);
    const token = crypto.randomBytes(24).toString('hex');
    const now = new Date();
    if (history) await tx.collection('habits').doc(habitId).update({ data: { ...history, updatedAt: now } });
    await tx.collection('companion_relations').doc(relationId).set({ data: {
      habitId, owner: openid, companion: null, status: 'invited',
      tokenHash: hash(token), expiresAt: new Date(now.getTime() + 48 * HOUR), createdAt: now,
    } });
    return { token, id: relationId, expiresAt: new Date(now.getTime() + 48 * HOUR) };
  });
}

async function resolveInvitation(token, store = db) {
  if (typeof token !== 'string' || !/^[a-f0-9]{48}$/.test(token)) fail('邀请无效');
  const result = await store.collection('companion_relations').where({ tokenHash: hash(token) }).limit(1).get();
  const relation = result.data[0];
  if (!relation || relation.status !== 'invited' || new Date(relation.expiresAt) <= new Date()) fail('邀请已失效，请重新邀请');
  return relation;
}

async function accept(event, openid) {
  const invitation = await resolveInvitation(event.token);
  return db.runTransaction(async (tx) => {
    const relation = await read(tx, 'companion_relations', invitation._id);
    if (!relation || relation.status !== 'invited' || relation.tokenHash !== hash(event.token)
      || new Date(relation.expiresAt) <= new Date()) fail('邀请已失效，请重新邀请');
    if (relation.owner === openid) fail('不能接受自己的邀请');
    const habit = await read(tx, 'habits', relation.habitId);
    if (!habit || habit.archivedAt) fail('习惯已删除');
    await tx.collection('companion_relations').doc(relation._id).update({ data: {
      companion: openid, status: 'active', acceptedAt: new Date(), tokenHash: null,
    } });
    return { id: relation._id };
  });
}

async function grant(event, openid) {
  const nonce = id(event.nonce);
  const accepted = [...new Set(Array.isArray(event.templateIds) ? event.templateIds : [])];
  const allowed = Object.values(templates()).filter(Boolean);
  if (!accepted.length || accepted.length > 3 || accepted.some((value) => !allowed.includes(value))) fail('订阅模板无效');
  return db.runTransaction(async (tx) => {
    const relation = await read(tx, 'companion_relations', id(event.id));
    if (!participant(relation, openid) || relation.status !== 'active') fail('陪伴已结束');
    const kinds = relation.owner === openid ? ['nudge'] : ['before', 'overdue', 'completed'];
    if (accepted.some((value) => !kinds.some((kind) => templates()[kind] === value))) fail('订阅对象无效');
    const receiptId = hash(`${openid}:${nonce}`);
    if (await read(tx, 'companion_grants', receiptId)) return { recorded: true };
    const key = hash(openid);
    const current = await read(tx, 'companion_credits', key);
    const counts = { ...(current?.counts || {}) };
    for (const value of accepted) counts[hash(value)] = (counts[hash(value)] || 0) + 1;
    await tx.collection('companion_credits').doc(key).set({ data: { counts } });
    await tx.collection('companion_grants').doc(receiptId).set({ data: { createdAt: new Date() } });
    return { recorded: true };
  });
}

async function nudge(event, openid) {
  return db.runTransaction(async (tx) => {
    const relation = await read(tx, 'companion_relations', id(event.id));
    if (!relation || relation.status !== 'active' || relation.companion !== openid) fail('无法提醒');
    if (relation.lastNudgedAt && Date.now() - new Date(relation.lastNudgedAt).getTime() < 24 * HOUR) fail('今天已经提醒过啦');
    const habit = await read(tx, 'habits', relation.habitId);
    if (!habit || habit.archivedAt) fail('习惯已删除');
    const now = new Date();
    const key = hash(`${relation._id}:nudge:${now.getTime()}`);
    await tx.collection('companion_events').doc(key).set({ data: {
      relationId: relation._id, habitId: habit._id, kind: 'nudge', cycle: cycle(habit),
      generation: new Date(relation.acceptedAt).getTime(),
      recipient: relation.owner, actor: openid, status: 'queued', createdAt: now,
    } });
    await tx.collection('companion_relations').doc(relation._id).update({ data: { lastNudgedAt: now } });
    return { recorded: true, message: '提醒已记下，微信通知仍需发送确认' };
  });
}

async function encourage(event, openid) {
  return db.runTransaction(async (tx) => {
    const relation = await read(tx, 'companion_relations', id(event.id));
    if (relation?.status !== 'active' || relation.companion !== openid) fail('无法送出鼓励');
    const habit = await read(tx, 'habits', relation.habitId);
    if (!habit || habit.archivedAt || !habit.lastCompletedAt || +new Date(habit.lastCompletedAt) <= +new Date(relation.acceptedAt)) {
      fail('等好友下次完成后再为 TA 加油吧');
    }
    const generation = +new Date(relation.acceptedAt);
    const key = hash([relation._id, generation, 'encourage', +new Date(habit.lastCompletedAt)].join(':'));
    if (await read(tx, 'companion_events', key)) return { recorded: true };
    await tx.collection('companion_events').doc(key).set({ data: {
      relationId: relation._id, habitId: habit._id, kind: 'encourage', generation,
      recipient: relation.owner, actor: openid, status: 'in_app', createdAt: new Date(),
    } });
    return { recorded: true };
  });
}

async function materialize(relation) {
  const habit = await read(db, 'habits', relation.habitId);
  if (!habit || habit.archivedAt) return;
  for (const candidate of candidates(habit, relation)) {
    const key = hash(`${relation._id}:${new Date(relation.acceptedAt).getTime()}:${candidate.kind}:${candidate.key}`);
    await db.runTransaction(async (tx) => {
      const current = await read(tx, 'companion_relations', relation._id);
      const latestHabit = await read(tx, 'habits', relation.habitId);
      const event = { relationId: relation._id, habitId: relation.habitId, recipient: relation.companion,
        generation: new Date(relation.acceptedAt).getTime(),
        kind: candidate.kind, cycle: candidate.key, createdAt: new Date(),
        ...(candidate.completedAt ? { completedAt: candidate.completedAt, late: candidate.late } : {}), status: 'queued' };
      if (!current || current.acceptedAt?.getTime() !== relation.acceptedAt?.getTime()
        || !relevant(event, latestHabit, current) || await read(tx, 'companion_events', key)) return;
      await tx.collection('companion_events').doc(key).set({ data: event });
    });
  }
}

async function deliver(event) {
  const locked = await db.runTransaction(async (tx) => {
    const latest = await read(tx, 'companion_events', event._id);
    if (!latest || !['queued', 'morning', 'needs_authorization', 'not_configured'].includes(latest.status)) return null;
    const relation = await read(tx, 'companion_relations', event.relationId);
    const habit = await read(tx, 'habits', event.habitId);
    const ref = tx.collection('companion_events').doc(event._id);
    if (!relevant(latest, habit, relation)) {
      await ref.update({ data: { status: 'cancelled' } }); return null;
    }
    const window = deliveryWindow(latest, habit);
    if (window !== 'ready') {
      if (latest.status !== window) await ref.update({ data: { status: window } });
      return null;
    }
    const t = template(event.kind);
    if (!t) { await ref.update({ data: { status: 'not_configured' } }); return null; }
    const key = hash(event.recipient);
    const credit = await read(tx, 'companion_credits', key);
    const counts = { ...(credit?.counts || {}) };
    const templateKey = hash(t.id);
    if (!(counts[templateKey] > 0)) {
      await ref.update({ data: { status: 'needs_authorization' } }); return null;
    }
    counts[templateKey] -= 1;
    await tx.collection('companion_credits').doc(key).set({ data: { counts } });
    await ref.update({ data: { status: 'sending', attemptedAt: new Date() } });
    return { habit, t };
  });
  if (!locked) return;
  try {
    const response = await cloud.openapi.subscribeMessage.send({
      touser: event.recipient, templateId: locked.t.id,
      page: `pages/companions/index?relation=${event.relationId}`,
      miniprogramState: config.miniprogramState, lang: 'zh_CN',
      data: messageData(event, locked.habit, locked.t.fields),
    });
    if (response.errCode) throw Object.assign(new Error('发送失败'), { errCode: response.errCode });
    await db.runTransaction(async (tx) => {
      const current = await read(tx, 'companion_events', event._id);
      if (current?.status === 'sending') await tx.collection('companion_events').doc(event._id)
        .update({ data: { status: 'sent', sentAt: new Date() } });
    });
  } catch (error) {
    // Do not retry an uncertain send: it could consume another authorization or
    // notify the recipient twice. The durable inbox entry remains available.
    await db.runTransaction(async (tx) => {
      const current = await read(tx, 'companion_events', event._id);
      if (current?.status === 'sending') await tx.collection('companion_events').doc(event._id)
        .update({ data: { status: 'failed', errorCode: String(error.errCode || error.code || 'UNKNOWN').slice(0, 64) } });
    });
  }
}

async function sweep() {
  // Cursor pagination avoids permanently starving relationships after the first page.
  let cursor = '';
  let processed = 0;
  while (true) {
    const batch = await relations.where({ status: 'active', _id: command.gt(cursor) }).orderBy('_id', 'asc').limit(50).get();
    if (!batch.data.length) break;
    for (const relation of batch.data) { await materialize(relation); processed += 1; }
    cursor = batch.data[batch.data.length - 1]._id;
  }
  cursor = '';
  while (true) {
    const batch = await events.where({ status: command.in(['queued', 'morning', 'needs_authorization', 'not_configured']),
      _id: command.gt(cursor) }).orderBy('_id', 'asc').limit(50).get();
    if (!batch.data.length) break;
    for (const event of batch.data) await deliver(event);
    cursor = batch.data[batch.data.length - 1]._id;
  }
  return { processed };
}

exports.main = async (event = {}) => {
  const openid = cloud.getWXContext().OPENID;
  try {
    if (!openid) {
      if (event.Type !== 'Timer') fail('无法识别微信用户');
      return { ok: true, data: await sweep() };
    }
    let data;
    if (event.action === 'invite') data = await invite(event, openid);
    else if (event.action === 'preview') {
      const relation = await resolveInvitation(event.token);
      const habit = await read(db, 'habits', relation.habitId);
      if (!habit || habit.archivedAt) fail('习惯已删除');
      // Invitation bearers see only the explicitly shared habit name and interval.
      data = { templates: templates(), name: habit.name, maxIntervalDays: habit.maxIntervalDays, self: relation.owner === openid };
    } else if (event.action === 'accept') data = await accept(event, openid);
    else if (event.action === 'grant') data = await grant(event, openid);
    else if (event.action === 'encourage') data = await encourage(event, openid);
    else if (event.action === 'nudge') data = await nudge(event, openid);
    else if (event.action === 'end') {
      data = await db.runTransaction(async (tx) => {
        const relation = await read(tx, 'companion_relations', id(event.id));
        if (!participant(relation, openid)) fail('无法修改这项陪伴');
        await tx.collection('companion_relations').doc(relation._id).update({ data: { status: 'ended', tokenHash: null, endedAt: new Date() } });
        return { ended: true };
      });
    } else if (event.action === 'get') data = await view(await read(db, 'companion_relations', id(event.id)), openid);
    else if (event.action === 'list') {
      const result = await relations.where(command.or([{ owner: openid }, { companion: openid }]))
        .orderBy('createdAt', 'desc').limit(100).get();
      data = [];
      for (const relation of result.data) data.push(await view(relation, openid));
    } else fail('操作无效');
    return { ok: true, data };
  } catch (error) {
    console.error('companions failed', { code: error.code || 'ERROR' });
    return { ok: false, error: { code: 'COMPANION_ERROR', message: error.code ? '陪伴服务暂时不可用，请稍后重试' : error.message } };
  }
};
