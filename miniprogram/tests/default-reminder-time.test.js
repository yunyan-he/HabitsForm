import { describe, expect, it } from 'vitest';

const { defaultReminderTime } = require('../utils/default-reminder-time');

describe('default reminder time', () => {
  it('uses the time saved in settings for a new habit', () => {
    expect(defaultReminderTime('08:30')).toBe('08:30');
  });

  it('uses 21:00 when no preference has been saved', () => {
    expect(defaultReminderTime('')).toBe('21:00');
    expect(defaultReminderTime()).toBe('21:00');
  });

  it('falls back safely when old storage contains an invalid value', () => {
    expect(defaultReminderTime('25:80')).toBe('21:00');
    expect(defaultReminderTime('8:30')).toBe('21:00');
  });
});
