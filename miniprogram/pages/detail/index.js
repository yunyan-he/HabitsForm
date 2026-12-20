const {
  createCompletionTransition,
  dateKey,
  getHabitState,
  undoCompletionTransition,
} = require('../../utils/habit-state');
const { getHabit, removeHabit, updateHabit } = require('../../utils/habit-store');
const { afterHours, customTimeToday, nextPickerValueToday } = require('../../utils/later-reminder');
const { buildReminderInput } = require('../../utils/reminder-request');
const {
  deadlineSyncFailed,
  deadlineSyncing,
  deadlineRescheduleFailed,
  reconcileDeadline,
  withReminder,
} = require('../../utils/reminder-state');
const {
  reminderFromJob,
  reminderPresentation,
  reminderRefreshPresentation,
} = require('../../utils/reminder-presentation');
const { habits: cloudHabits, operationId, reminders } = require('../../services/cloud-client');

const { personalGrant } = require('../../utils/subscription');
const { remoteHabitInput } = require('../../utils/remote-habit-input');

const HOURS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'));
const CONFETTI = Array.from({ length: 12 }, (_, index) => ({
  id: `confetti-${index}`,
  className: `confetti-piece-${(index % 6) + 1}`,
}));

function statusCopy(state) {
  if (state.status === 'overdue') return { badge: `逾期 ${state.overdueDays} 天`, title: `${state.daysSince} 天没有完成了`, copy: '中断只是信息，不是失败。现在做一次，下一段节奏就从今天重新开始。' };
  if (state.status === 'due_today') return { badge: '今天不做就会超出间隔', title: `${state.daysSince} 天没有完成`, copy: '今天完成，就仍然在你设定的节奏里。' };
  if (state.status === 'due_soon') return { badge: '明天截止', title: '还剩 1 天', copy: '你仍在安全期内。' };
  if (state.status === 'completed_today') return { badge: '今天已完成', title: '已经记下来了', copy: '下一段节奏从今天重新开始。' };
  return { badge: `还剩 ${state.remainingDays} 天`, title: `还剩 ${state.remainingDays} 天`, copy: '现在一切都在节奏里。' };
}

function formatTimestamp(value) {
  if (!value) return '还没有完成记录';
  const date = new Date(value);
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日 · ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

Page({
  data: {
    id: '', plan: null, renewOnComplete: false, planBusy: false,
    habit: null,
    habitMissing: false,
    state: null,
    copy: null,
    showTimePicker: false,
    hours: HOURS,
    minutes: MINUTES,
    pickerValue: [0, 0],
    customTime: '00:00',
    completionPending: false,
    showCelebration: false,
    showUndo: false,
    showLaterReminder: false,
    showDeadlineSetup: false,
    laterReminderCopy: '',
    deadlineReminderCopy: '',
    deadlineSyncCopy: '',
    failedReminderCopy: '',
    failedReminderActionCopy: '',
    failedReminderKind: '',
    reminderBusy: false,
    reminderBusyAction: '',
    reminderStatusBusy: false,
    reminderStatusErrorCopy: '',
    reminderStatusActionCopy: '',
    deleting: false,
    confetti: CONFETTI,
  },

  onLoad(options) { this.setData({ id: options.id }); },

  onShow() {
    this.loadHabit();
    this.refreshReminderStatus();
  },

  onHide() { this.finalizeCompletion(); },

  onUnload() {
    this.pageUnloaded = true;
    this.finalizeCompletion();
  },

  loadHabit() {
    const habit = getHabit(this.data.id);
    if (!habit) {
      this.setData({ habit: null, habitMissing: true });
      return;
    }
    const state = getHabitState(habit);
    const presentation = reminderPresentation({
      habitState: state,
      reminders: habit.reminders,
      today: dateKey(new Date()),
    });
    this.setData({
      habit: {
        ...habit,
        lastCompletedLabel: formatTimestamp(habit.lastCompletedAt),
        completionLabels: [...habit.completions].reverse().map(formatTimestamp),
      },
      habitMissing: false,
      state,
      copy: statusCopy(state),
      ...presentation,
    });
  },

  async refreshReminderStatus() {
    if (this.data.reminderStatusBusy) {
      this.refreshAgain = true;
      return;
    }
    const alreadyFailed = Boolean(this.data.reminderStatusErrorCopy);
    this.setData({
      reminderStatusBusy: true,
      ...reminderRefreshPresentation({ failed: alreadyFailed, busy: true }),
    });
    try {
      const habit = getHabit(this.data.id);
      if (!habit) {
        this.setData({ reminderStatusBusy: false, ...reminderRefreshPresentation({ failed: false, busy: false }) });
        return;
      }
      const remoteHabit = await this.remoteHabitFor(habit);
      if (habit.completionSyncPending && !this.pendingCompletion) {
        await this.syncCompletionReminders(habit, remoteHabit._id);
      }
      if (habit.pendingPlan) {
        await reminders.plan(remoteHabit._id, habit.pendingPlan);
        updateHabit(habit.id, { pendingPlan: null });
      }
      const status = await reminders.status(remoteHabit._id);
      const current = getHabit(this.data.id);
      const remoteDeadline = reminderFromJob(status.plan ? null : status.deadline, 'deadline');
      updateHabit(this.data.id, {
        reminders: {
          deadline: reconcileDeadline(current?.reminders?.deadline, remoteDeadline),
          laterToday: reminderFromJob(status.laterToday, 'later_today'),
        },
      });
      if (!this.pageUnloaded) {
        this.setData({
          plan: status.plan || null, renewOnComplete: Boolean(current?.renewOnComplete),
          reminderStatusBusy: false,
          ...reminderRefreshPresentation({ failed: false, busy: false }),
        });
        this.loadHabit();
      }
    } catch (error) {
      console.error('refresh reminder status failed', { code: error.code, message: error.message });
      if (!this.pageUnloaded) {
        this.setData({
          reminderStatusBusy: false,
          ...reminderRefreshPresentation({ failed: true, busy: false }),
        });
      }
    } finally {
      if (this.refreshAgain && !this.pageUnloaded) {
        this.refreshAgain = false;
        this.refreshReminderStatus();
      }
    }
  },

  retryReminderStatus() {
    this.refreshReminderStatus();
  },

  toggleRenew(event) {
    const renewOnComplete = event.detail.value;
    updateHabit(this.data.id, { renewOnComplete });
    this.setData({ renewOnComplete });
  },

  async changePlan(options = {}, requestGrant = false) {
    if (this.data.planBusy || this.data.reminderStatusBusy || this.data.reminderStatusErrorCopy) {
      wx.showToast({ title: '请先刷新提醒状态', icon: 'none' });
      return;
    }
    this.setData({ planBusy: true });
    try {
      const grant = requestGrant ? await personalGrant() : null;
      if (requestGrant && !grant) {
        wx.showToast({ title: '本次未增加微信提醒', icon: 'none' });
        return;
      }
      const habit = getHabit(this.data.id);
      const pendingPlan = { ...options, ...grant };
      updateHabit(habit.id, { pendingPlan });
      const remote = await this.remoteHabitFor(habit);
      const plan = await reminders.plan(remote._id, pendingPlan);
      updateHabit(habit.id, { pendingPlan: null });
      if (!this.pageUnloaded) {
        this.setData({ plan });
        if (requestGrant) this.refreshReminderStatus();
      }
    } catch (error) {
      if (!this.pageUnloaded) {
        this.setData({ ...reminderRefreshPresentation({ failed: true, busy: false }) });
        this.refreshReminderStatus();
      }
    } finally {
      if (!this.pageUnloaded) this.setData({ planBusy: false });
    }
  },

  startPlan() { this.changePlan({ settings: { before: true, overdue: true } }); },
  renewPlan() { this.changePlan({}, true); },
  togglePlan(event) {
    const { before, overdue } = this.data.plan;
    this.changePlan({ settings: { before, overdue, [event.currentTarget.dataset.key]: event.detail.value } });
  },
  continuePlan() { this.changePlan({ review: true }); },
  pauseOverdue() { this.changePlan({ settings: { before: this.data.plan.before, overdue: false } }); },

  goHome() {
    wx.switchTab({ url: '/pages/home/index' });
  },

  openCompanions() {
    wx.navigateTo({ url: `/pages/companions/index?habit=${encodeURIComponent(this.data.id)}` });
  },

  completeNow() {
    if (this.data.completionPending) return;
    const habit = getHabit(this.data.id);
    if (!habit) return;

    const plan = this.data.plan;
    if (this.data.renewOnComplete && (plan?.before || plan?.overdue)) this.renewPlan();
    const transition = {
      ...createCompletionTransition(habit),
      operationId: operationId(),
    };
    const nextState = getHabitState(transition.after);
    transition.after = withReminder(
      transition.after,
      'deadline',
      deadlineSyncing(nextState.dueDate, transition.after.reminderTime),
    );
    this.pendingCompletion = transition;
    updateHabit(this.data.id, this.pendingCompletion.after);
    this.setData({
      completionPending: true,
      showCelebration: true,
      showUndo: true,
    });
    this.loadHabit();

    clearTimeout(this.celebrationTimer);
    clearTimeout(this.undoTimer);
    this.celebrationTimer = setTimeout(() => {
      this.setData({ showCelebration: false });
    }, 1000);
    this.undoTimer = setTimeout(() => this.finalizeCompletion(), 5000);
  },

  undoCompletion() {
    if (!this.data.completionPending || !this.pendingCompletion) return;
    clearTimeout(this.celebrationTimer);
    clearTimeout(this.undoTimer);
    const restored = undoCompletionTransition(this.pendingCompletion);
    updateHabit(this.data.id, (current) => ({ ...restored,
      pendingPlan: current.pendingPlan || null, renewOnComplete: current.renewOnComplete }));
    this.pendingCompletion = null;
    this.setData({
      completionPending: false,
      showCelebration: false,
      showUndo: false,
    });
    this.loadHabit();
    wx.showToast({ title: '已撤销', icon: 'none' });
  },

  finalizeCompletion() {
    if (!this.data.completionPending) return;
    clearTimeout(this.celebrationTimer);
    clearTimeout(this.undoTimer);
    const transition = this.pendingCompletion;
    this.pendingCompletion = null;
    this.setData({
      completionPending: false,
      showCelebration: false,
      showUndo: false,
    });
    if (transition) this.commitCompletion(transition);
  },

  async commitCompletion(transition) {
    // Marked before any network call, so a failure or a closed app is retried
    // on the next visit instead of leaving the cloud on the old deadline.
    updateHabit(this.data.id, (currentHabit) => ({ ...currentHabit, completionSyncPending: true }));
    try {
      const habit = transition.after;
      const timezoneOffsetMinutes = new Date().getTimezoneOffset();
      const remoteHabit = await this.remoteHabitFor(habit);
      await cloudHabits.complete(remoteHabit._id, transition.operationId, habit.lastCompletedAt);
      await this.syncCompletionReminders(habit, remoteHabit._id, timezoneOffsetMinutes);
      if (!this.pageUnloaded) {
        this.loadHabit();
        this.refreshReminderStatus();
      }
    } catch (error) {
      console.error('commit completion failed', { code: error.code, message: error.message });
      updateHabit(this.data.id, (currentHabit) => withReminder(
        currentHabit,
        'deadline',
        deadlineSyncFailed(currentHabit.reminders.deadline || deadlineSyncing(
          getHabitState(currentHabit).dueDate,
          currentHabit.reminderTime,
        )),
      ));
      if (!this.pageUnloaded) this.loadHabit();
      wx.showToast({ title: '完成已记录，稍后自动同步', icon: 'none' });
    }
  },

  remindLater() { this.chooseLaterReminder('create'); },

  modifyLaterReminder() { this.chooseLaterReminder('edit'); },

  chooseLaterReminder(mode) {
    this.laterReminderMode = mode;
    wx.showActionSheet({
      itemList: ['1 小时后', '3 小时后', '自由设置'],
      success: (result) => {
        if (result.tapIndex === 0) this.applyLaterOption(afterHours(1));
        if (result.tapIndex === 1) this.applyLaterOption(afterHours(3));
        if (result.tapIndex === 2) this.openCustomTimePicker();
      },
    });
  },

  applyLaterOption(option) {
    if (this.laterReminderMode === 'edit') this.rescheduleLaterReminder(option);
    else this.requestReminderPermission('later_today', option);
  },

  openCustomTimePicker() {
    const now = new Date();
    const pickerValue = nextPickerValueToday(now);
    if (!pickerValue) {
      wx.showToast({ title: '今天已没有可选时间，请选择 1 小时后', icon: 'none' });
      return;
    }
    const [hour, minute] = pickerValue;
    this.setData({
      showTimePicker: true,
      pickerValue,
      customTime: `${HOURS[hour]}:${MINUTES[minute]}`,
    });
  },

  onCustomTimeChange(event) {
    const [hour, minute] = event.detail.value;
    this.setData({
      pickerValue: [hour, minute],
      customTime: `${HOURS[hour]}:${MINUTES[minute]}`,
    });
  },

  closeCustomTimePicker() { this.setData({ showTimePicker: false }); },

  confirmCustomTime() {
    try {
      const option = customTimeToday(this.data.customTime);
      this.setData({ showTimePicker: false });
      this.applyLaterOption(option);
    } catch (error) {
      wx.showToast({ title: error.message, icon: 'none' });
    }
  },

  async remoteHabitFor(habit) {
    const pendingAt = this.pendingCompletion?.after?.lastCompletedAt || null;
    return cloudHabits.create(remoteHabitInput(habit, { excludeCompletedAt: pendingAt }));
  },

  // Moves the cloud deadline job to the cycle that follows the latest local
  // completion, then clears the retry marker.
  async syncCompletionReminders(habit, remoteHabitId, timezoneOffsetMinutes = new Date().getTimezoneOffset()) {
    const state = getHabitState(habit);
    const result = await reminders.complete(buildReminderInput({
      habit,
      remoteHabitId,
      dueDate: state.dueDate,
      kind: 'deadline',
      timezoneOffsetMinutes,
    }));
    updateHabit(this.data.id, (currentHabit) => ({
      ...withReminder(currentHabit, 'deadline', result.deadline ? {
        ...currentHabit.reminders.deadline,
        ...result.deadline,
        type: 'deadline',
        label: `${result.deadline.localDate} · ${result.deadline.localTime}`,
      } : null),
      completionSyncPending: false,
    }));
  },

  async rescheduleLaterReminder(option) {
    if (this.data.reminderBusy) return;
    this.setData({ reminderBusy: true, reminderBusyAction: 'modify' });
    try {
      const habit = getHabit(this.data.id);
      const remoteHabit = await this.remoteHabitFor(habit);
      await reminders.reschedule(buildReminderInput({
        habit,
        remoteHabitId: remoteHabit._id,
        dueDate: getHabitState(habit).dueDate,
        kind: 'later_today',
        laterDate: option.localDate,
        laterTime: option.localTime,
      }));
      updateHabit(this.data.id, (current) => withReminder(current, 'later_today', {
        type: 'later_today', localDate: option.localDate, localTime: option.localTime,
        time: option.localTime, label: option.label, status: 'pending',
      }));
      this.loadHabit();
      wx.showToast({ title: '提醒时间已修改' });
    } catch (error) {
      wx.showToast({ title: error.message || '修改失败', icon: 'none' });
    } finally {
      this.setData({ reminderBusy: false, reminderBusyAction: '' });
    }
  },

  async cancelLaterReminder() {
    if (this.data.reminderBusy) return;
    this.setData({ reminderBusy: true, reminderBusyAction: 'cancel' });
    try {
      const habit = getHabit(this.data.id);
      const remoteHabit = await this.remoteHabitFor(habit);
      await reminders.cancel(remoteHabit._id, 'later_today');
      updateHabit(this.data.id, (current) => withReminder(current, 'later_today', null));
      this.loadHabit();
      wx.showToast({ title: '稍后提醒已取消', icon: 'none' });
    } catch (error) {
      wx.showToast({ title: error.message || '取消失败', icon: 'none' });
    } finally {
      this.setData({ reminderBusy: false, reminderBusyAction: '' });
    }
  },

  retryReminder() {
    const habit = getHabit(this.data.id);
    const deadline = habit?.reminders?.deadline;
    if (habit?.completionSyncPending) {
      this.refreshReminderStatus();
    } else if (deadline?.status === 'reschedule_failed') {
      this.retryDeadlineReschedule();
    } else if (this.data.failedReminderKind === 'deadline') {
      this.offerReminderPermission('下一次截止提醒', 'deadline');
    } else {
      this.remindLater();
    }
  },

  async retryDeadlineReschedule() {
    if (this.data.reminderBusy) return;
    this.setData({ reminderBusy: true, reminderBusyAction: 'move' });
    try {
      const habit = getHabit(this.data.id);
      const deadline = habit?.reminders?.deadline;
      if (!habit || deadline?.status !== 'reschedule_failed') return;
      const remoteHabit = await this.remoteHabitFor(habit);
      const moved = await reminders.reschedule(buildReminderInput({
        habit,
        remoteHabitId: remoteHabit._id,
        dueDate: deadline.targetLocalDate,
        kind: 'deadline',
      }));
      updateHabit(this.data.id, (current) => withReminder(current, 'deadline', {
        ...deadline,
        localDate: moved.localDate,
        localTime: moved.localTime,
        time: moved.localTime,
        label: `${moved.localDate} · ${moved.localTime}`,
        status: 'pending',
        targetLocalDate: undefined,
        targetLocalTime: undefined,
      }));
      this.loadHabit();
      wx.showToast({ title: '截止提醒已移动' });
    } catch (error) {
      wx.showToast({ title: error.message || '提醒移动失败', icon: 'none' });
    } finally {
      this.setData({ reminderBusy: false, reminderBusyAction: '' });
    }
  },

  enableDeadlineReminder() {
    if (this.data.reminderBusy) return;
    this.offerReminderPermission('下一次截止提醒', 'deadline');
  },

  editMaxInterval() {
    const habit = getHabit(this.data.id);
    wx.showModal({
      title: '调整最大间隔',
      content: '填写 1–365 天。尚未发送的截止提醒会一起移动。',
      editable: true,
      placeholderText: String(habit.maxIntervalDays),
      confirmText: '保存',
      success: (result) => {
        if (!result.confirm) return;
        const days = Number(result.content);
        if (!Number.isInteger(days) || days < 1 || days > 365) {
          wx.showToast({ title: '请输入 1–365 的整数', icon: 'none' });
          return;
        }
        this.saveMaxInterval(days);
      },
    });
  },

  async saveMaxInterval(days) {
    if (this.data.reminderBusy) return;
    this.setData({ reminderBusy: true, reminderBusyAction: 'interval' });
    try {
      const original = getHabit(this.data.id);
      const remoteHabit = await this.remoteHabitFor(original);
      await cloudHabits.update(remoteHabit._id, { maxIntervalDays: days });
      const updated = updateHabit(this.data.id, { maxIntervalDays: days });
      const deadline = updated.reminders.deadline;
      if (deadline?.status === 'pending') {
        const state = getHabitState(updated);
        try {
          const moved = await reminders.reschedule(buildReminderInput({
            habit: updated,
            remoteHabitId: remoteHabit._id,
            dueDate: state.dueDate,
            kind: 'deadline',
          }));
          updateHabit(this.data.id, (current) => withReminder(current, 'deadline', {
            ...deadline,
            localDate: moved.localDate,
            localTime: moved.localTime,
            time: moved.localTime,
            label: `${moved.localDate} · ${moved.localTime}`,
            status: 'pending',
          }));
        } catch (error) {
          updateHabit(this.data.id, (current) => withReminder(
            current,
            'deadline',
            deadlineRescheduleFailed(deadline, state.dueDate, updated.reminderTime),
          ));
          this.loadHabit();
          wx.showToast({ title: '最大间隔已更新，提醒移动失败', icon: 'none' });
          return;
        }
      }
      this.loadHabit();
      this.refreshReminderStatus();
      wx.showToast({ title: '最大间隔已更新' });
    } catch (error) {
      wx.showToast({ title: error.message || '更新失败', icon: 'none' });
    } finally {
      this.setData({ reminderBusy: false, reminderBusyAction: '' });
    }
  },

  offerReminderPermission(label, kind) {
    wx.showModal({
      title: '开启微信提醒？',
      content: `微信需要逐次允许通知。本次允许可用于发送一条${label}。`,
      confirmText: '继续',
      success: (result) => { if (result.confirm) this.requestReminderPermission(kind); },
    });
  },

  requestReminderPermission(kind = 'deadline', laterOption = null) {
    const templateId = getApp().globalData.reminderTemplateId;
    if (!templateId) {
      wx.showToast({ title: '提醒模板尚未配置', icon: 'none' });
      return;
    }
    wx.requestSubscribeMessage({
      tmplIds: [templateId],
      success: async (result) => {
        if (result[templateId] !== 'accept') {
          wx.showToast({ title: '你没有允许这次提醒', icon: 'none' });
          return;
        }
        this.setData({ reminderBusy: true, reminderBusyAction: 'enable' });
        try {
          const habit = getHabit(this.data.id);
          const state = getHabitState(habit);
          const remoteHabit = await this.remoteHabitFor(habit);
          const reminderJob = await reminders.create(buildReminderInput({
            habit,
            remoteHabitId: remoteHabit._id,
            dueDate: state.dueDate,
            kind,
            laterDate: laterOption?.localDate,
            laterTime: laterOption?.localTime,
          }));
          if (kind === 'later_today') {
            updateHabit(this.data.id, (currentHabit) => withReminder(currentHabit, kind, {
                type: 'later_today',
                localDate: laterOption.localDate,
                time: laterOption.localTime,
                label: laterOption.label,
                status: 'pending',
              }));
          } else {
            updateHabit(this.data.id, (currentHabit) => withReminder(currentHabit, kind, {
              type: 'deadline',
              id: reminderJob._id,
              localDate: state.dueDate,
              time: habit.reminderTime,
              label: `${state.dueDate} · ${habit.reminderTime}`,
              status: reminderJob.status,
            }));
          }
          this.loadHabit();
          wx.showToast({ title: '提醒已开启' });
        } catch (error) {
          console.error('schedule reminder failed', { code: error.code, message: error.message });
          wx.showToast({ title: error.message || '提醒设置失败', icon: 'none' });
        } finally {
          this.setData({ reminderBusy: false, reminderBusyAction: '' });
        }
      },
      fail: () => wx.showToast({ title: '未开启微信提醒', icon: 'none' }),
    });
  },

  deleteHabit() {
    if (this.data.deleting) return;
    wx.showModal({
      title: '删除这个习惯？',
      content: '习惯、完成记录和待发送提醒都会删除。',
      confirmText: '删除',
      confirmColor: '#b94a45',
      success: async (result) => {
        if (!result.confirm) return;
        this.setData({ deleting: true });
        try {
          const habit = getHabit(this.data.id);
          const remoteHabit = await this.remoteHabitFor(habit);
          await cloudHabits.remove(remoteHabit._id);
          removeHabit(this.data.id);
          if (!this.pageUnloaded) wx.navigateBack();
        } catch (error) {
          if (!this.pageUnloaded) this.setData({ deleting: false });
          wx.showToast({ title: error.message || '删除失败', icon: 'none' });
        }
      },
    });
  },
});
