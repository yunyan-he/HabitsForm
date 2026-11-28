const { getHabitState } = require('../../utils/habit-state');
const { listHabits } = require('../../utils/habit-store');

const STATUS_ORDER = { overdue: 0, due_today: 1, due_soon: 2, safe: 3, completed_today: 4 };

function displayState(state) {
  if (state.status === 'overdue') return { label: `逾期 ${state.overdueDays} 天`, tone: 'overdue' };
  if (state.status === 'due_today') return { label: '今天截止', tone: 'due' };
  if (state.status === 'due_soon') return { label: '明天截止', tone: 'soon' };
  if (state.status === 'completed_today') return { label: '今天已完成', tone: 'done' };
  return { label: `还剩 ${state.remainingDays} 天`, tone: 'safe' };
}

Page({
  data: { habits: [], urgentCount: 0, overdueCount: 0 },

  onShow() {
    this.loadHabits();
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }
  },
  onPullDownRefresh() { this.loadHabits(); wx.stopPullDownRefresh(); },

  loadHabits() {
    const habits = listHabits()
      .map((habit) => {
        const state = getHabitState(habit);
        return { ...habit, state, display: displayState(state) };
      })
      .sort((a, b) => STATUS_ORDER[a.state.status] - STATUS_ORDER[b.state.status]);

    this.setData({
      habits,
      urgentCount: habits.filter((habit) => ['overdue', 'due_today'].includes(habit.state.status)).length,
      overdueCount: habits.filter((habit) => habit.state.status === 'overdue').length,
    });
  },

  openHabit(event) {
    wx.navigateTo({ url: `/pages/detail/index?id=${event.currentTarget.dataset.id}` });
  },

  createHabit() { wx.navigateTo({ url: '/pages/create/index' }); },
});
