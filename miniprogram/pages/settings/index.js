const {
  DEFAULT_REMINDER_TIME_STORAGE_KEY,
  defaultReminderTime,
} = require('../../utils/default-reminder-time');

Page({
  data: { defaultReminderTime: '21:00' },

  onShow() {
    this.setData({
      defaultReminderTime: defaultReminderTime(wx.getStorageSync(DEFAULT_REMINDER_TIME_STORAGE_KEY)),
    });
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
    }
  },

  changeTime(event) {
    wx.setStorageSync(DEFAULT_REMINDER_TIME_STORAGE_KEY, event.detail.value);
    this.setData({ defaultReminderTime: event.detail.value });
  },

  openCompanions() { wx.navigateTo({ url: '/pages/companions/index' }); },

  showReminderInfo() {
    wx.showModal({
      title: '关于微信提醒',
      content: '普通小程序的提醒需要逐次授权。完成习惯或选择稍后提醒时，我们会邀请你授权下一条消息。',
      showCancel: false,
    });
  },
});
