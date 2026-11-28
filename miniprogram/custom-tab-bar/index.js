Component({
  data: {
    selected: 0,
    tabs: [
      { pagePath: '/pages/home/index', text: '习惯' },
      { pagePath: '/pages/settings/index', text: '设置' }
    ]
  },

  methods: {
    switchTab(event) {
      const { index, path } = event.currentTarget.dataset;
      if (index === this.data.selected) return;
      wx.switchTab({ url: path });
    }
  }
});
