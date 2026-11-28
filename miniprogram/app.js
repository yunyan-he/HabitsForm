const cloudConfig = require('./config/cloud');

App({
  onLaunch() {
    if (!wx.cloud) {
      this.globalData.cloudAvailable = false;
      return;
    }

    const options = { traceUser: true };
    if (cloudConfig.envId) options.env = cloudConfig.envId;

    try {
      wx.cloud.init(options);
      this.globalData.cloudAvailable = true;
    } catch (error) {
      this.globalData.cloudAvailable = false;
      console.warn('云开发尚未可用');
    }
  },

  globalData: {
    cloudAvailable: false,
    reminderTemplateId: cloudConfig.reminderTemplateId,
  },
});
