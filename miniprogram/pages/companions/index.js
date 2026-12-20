const { call, habits, operationId } = require('../../services/cloud-client');
const { getHabit } = require('../../utils/habit-store');
const { request } = require('../../utils/subscription');
const { remoteHabitInput } = require('../../utils/remote-habit-input');
const STATUS = { morning: '已逾期，早上 9 点后再尝试微信通知', expired: '仅保留动态，不再补发', in_app: '已送到陪伴页', queued: '等待发送', sending: '发送结果待确认', sent: '微信已受理发送',
  needs_authorization: '站内已记录，缺少微信授权', not_configured: '站内已记录，微信模板未配置',
  failed: '微信发送失败，站内记录仍保留', cancelled: '状态变化，通知已取消' };
function date(value) {
  if (!value) return '尚无记录';
  const at = new Date(value);
  return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')} ${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
}
function display(relation) {
  return { ...relation,
    statusLabel: { active: '陪伴中', invited: '等待好友接受', ended: '已结束' }[relation.status],
    lastCompletedLabel: date(relation.habit?.lastCompletedAt), updatedLabel: date(relation.habit?.updatedAt),
    activity: (relation.activity || []).map((event) => ({ ...event, timeLabel: date(event.createdAt), statusLabel: STATUS[event.status] || '等待确认' })),
  };
}
Page({
  data: { renew: false, loading: true, busy: false, error: '', mode: 'list', invitation: null,
    shareToken: '', relation: null, relations: [], habit: null, remoteHabitId: '' },
  onLoad(options) {
    this.options = options;
    if (options.relation) this.setData({ renew: !!wx.getStorageSync('renew.' + options.relation) });
    this.setData({ mode: options.token ? 'invitation' : options.habit ? 'owner' : options.relation ? 'relation' : 'list' });
  },
  onShow() { this.refresh(); },
  onPullDownRefresh() { this.refresh().finally(() => wx.stopPullDownRefresh()); },
  async refresh() {
    this.setData({ loading: true, error: '' });
    try {
      if (this.data.mode === 'invitation') {
        this.setData({ invitation: await call('companions', { action: 'preview', token: this.options.token }) });
      } else if (this.data.mode === 'owner') {
        const habit = getHabit(this.options.habit);
        if (!habit) throw new Error('本机找不到这个习惯');
        const remote = await habits.create(remoteHabitInput(habit));
        const all = await call('companions', { action: 'list' });
        const relation = all.find((item) => item.role === 'owner' && item.habitId === remote._id);
        this.setData({ habit, remoteHabitId: remote._id, relation: relation ? display(relation) : null });
      } else if (this.options.relation) {
        this.setData({ relation: display(await call('companions', { action: 'get', id: this.options.relation })) });
      } else {
        this.setData({ relations: (await call('companions', { action: 'list' })).map(display) });
      }
    } catch (error) {
      this.setData({ error: error.message || '加载失败，请重试', relation: null, relations: [], invitation: null });
    } finally { this.setData({ loading: false }); }
  },
  async run(action, extra = {}) {
    if (this.data.busy) return null;
    this.setData({ busy: true, error: '' });
    try { return await call('companions', { action, id: this.data.relation?.id, ...extra }); }
    catch (error) { this.setData({ error: error.message || '操作失败，请重试' }); return null; }
    finally { this.setData({ busy: false }); }
  },
  async createInvitation() {
    const confirmed = await new Promise((resolve) => wx.showModal({ title: '邀请好友陪伴',
      content: '好友接受后可查看这项习惯的名称、最大间隔、最近完成和截止时间，并订阅截止前12小时、逾期和完成通知。不共享其他习惯或私人笔记。新邀请会使旧邀请失效。',
      confirmText: '生成邀请', success: (result) => resolve(result.confirm), fail: () => resolve(false) }));
    if (!confirmed) return;
    const habit = getHabit(this.options.habit);
    const invitation = await this.run('invite', { habitId: this.data.remoteHabitId,
      initialHistory: { createdAt: habit.createdAt, completions: habit.completions || [] } });
    if (invitation) { this.setData({ shareToken: invitation.token }); await this.refresh(); }
  },
  onShareAppMessage() {
    if (this.data.shareToken) return { title: '愿意陪我养成这个习惯吗？', path: `/pages/companions/index?token=${encodeURIComponent(this.data.shareToken)}` };
    return { title: '按自己的节奏，继续习惯', path: '/pages/home/index' };
  },
  acceptInvitation() { return this.interact('accept'); },
  declineInvitation() { wx.switchTab({ url: '/pages/home/index' }); },
  openRelation(event) { wx.navigateTo({ url: `/pages/companions/index?relation=${event.currentTarget.dataset.id}` }); },
  toggleRenew(event) {
    const renew = event.detail.value;
    this.setData({ renew });
    if (this.data.relation) wx.setStorageSync('renew.' + this.data.relation.id, renew);
  },
  subscribe() { return this.interact('subscribe'); },
  nudge() { return this.interact('nudge'); },
  encourage() { return this.interact('encourage'); },
  async interact(action) {
    if (this.data.busy) return;
    const source = this.data.relation || this.data.invitation;
    if (!source) return;
    const kinds = source.role === 'owner' ? ['nudge'] : ['before', 'overdue', 'completed'];
    const ids = kinds.map((key) => source.templates?.[key]).filter(Boolean);
    const ask = action === 'subscribe' || this.data.renew;
    this.setData({ busy: true, error: '' });
    try {
      const accepted = ask ? await request(ids) : [];
      let id = source.id;
      if (action === 'accept') {
        const result = await call('companions', { action, token: this.options.token });
        id = result.id;
        this.options = { relation: id };
        wx.setStorageSync('renew.' + id, this.data.renew);
        this.setData({ mode: 'relation' });
      } else if (action !== 'subscribe') {
        await call('companions', { action, id });
      }
      let note = { accept: '已接受陪伴', nudge: '提醒已记入陪伴页', encourage: '鼓励已记入陪伴页' }[action] || '';
      if (accepted.length) {
        try {
          await call('companions', { action: 'grant', id, nonce: operationId(), templateIds: accepted });
          note += ' 已记录微信订阅';
        } catch (_) { note += ' 订阅未确认，请重试'; }
      } else if (ask) note += ids.length ? ' 本次未增加订阅' : ' 暂无可用微信模板';
      await this.refresh();
      wx.showToast({ title: note.trim(), icon: 'none' });
    } catch (error) {
      this.setData({ error: error.message || '操作失败，请重试' });
    } finally { this.setData({ busy: false }); }
  },
  async endRelationship() {
    const confirmed = await new Promise((resolve) => wx.showModal({ title: '结束这项陪伴？',
      content: '好友将无法继续查看习惯状态，后续陪伴通知也会停止。',
      success: (result) => resolve(result.confirm), fail: () => resolve(false) }));
    if (!confirmed) return;
    const ended = await this.run('end');
    if (ended) { this.setData({ shareToken: '' }); await this.refresh(); }
  },
});
