const STORAGE_KEY = 'habitsform.habits.v1';
const { emptyReminderState, normalizeReminderState } = require('./reminder-state');

function normalizeHabit(habit) {
  return {
    ...habit,
    reminder: null,
    reminders: normalizeReminderState(habit),
  };
}

function listHabits() {
  return (wx.getStorageSync(STORAGE_KEY) || []).map(normalizeHabit);
}

function saveHabits(habits) {
  wx.setStorageSync(STORAGE_KEY, habits);
  return habits;
}

function getHabit(id) {
  return listHabits().find((habit) => habit.id === id) || null;
}

function createHabit(input) {
  const now = new Date().toISOString();
  const habit = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name: input.name.trim(),
    maxIntervalDays: Number(input.maxIntervalDays),
    reminderTime: input.reminderTime,
    createdAt: now,
    lastCompletedAt: null,
    completions: [],
    reminder: null,
    reminders: emptyReminderState(),
  };
  saveHabits([habit, ...listHabits()]);
  return habit;
}

function updateHabit(id, updater) {
  let updated = null;
  const habits = listHabits().map((habit) => {
    if (habit.id !== id) return habit;
    updated = typeof updater === 'function' ? updater(habit) : { ...habit, ...updater };
    return updated;
  });
  saveHabits(habits);
  return updated;
}

function removeHabit(id) {
  saveHabits(listHabits().filter((habit) => habit.id !== id));
}

module.exports = { createHabit, getHabit, listHabits, removeHabit, updateHabit };
