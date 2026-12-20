const { personalGrant } = require('../../utils/subscription');
const { createHabit, updateHabit } = require('../../utils/habit-store');
const {
  DEFAULT_REMINDER_TIME_STORAGE_KEY,
  defaultReminderTime,
} = require('../../utils/default-reminder-time');

Page({
  data: {
    name: '',
    maxIntervalDays: 3,
    intervals: [1, 2, 3, 7],
    reminderTime: '21:00',
    canSubmit: false, before: true, overdue: true, subscribe: false, saving: false,
  },

  onLoad() {
    this.setData({
      reminderTime: defaultReminderTime(wx.getStorageSync(DEFAULT_REMINDER_TIME_STORAGE_KEY)),
    });
  },

  onNameInput(event) {
    const name = event.detail.value;
    this.setData({ name, canSubmit: name.trim().length > 0 });
  },

  selectInterval(event) {
    this.setData({ maxIntervalDays: Number(event.currentTarget.dataset.value) });
  },

  selectTime(event) { this.setData({ reminderTime: event.detail.value }); },

  toggle(event) { this.setData({ [event.currentTarget.dataset.key]: event.detail.value }); },

  async submit() {
    if (!this.data.canSubmit || this.data.saving) return;
    this.setData({ saving: true });
    const { before, overdue, subscribe } = this.data;
    const grant = subscribe && (before || overdue) ? await personalGrant() : null;
    const habit = createHabit({
      name: this.data.name,
      maxIntervalDays: this.data.maxIntervalDays,
      reminderTime: this.data.reminderTime,
    });
    updateHabit(habit.id, { pendingPlan: { settings: { before, overdue }, ...grant } });
    wx.redirectTo({ url: `/pages/detail/index?id=${habit.id}` });
  },
});
