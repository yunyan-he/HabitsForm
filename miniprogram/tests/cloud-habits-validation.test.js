import { describe, expect, it } from 'vitest';

const {
  normalizeCreateInput,
  normalizeUpdateInput,
  validateAction,
  validateHabitId,
} = require('../../cloudfunctions/habits/validation');

describe('cloud habits validation', () => {
  it('normalizes a valid habit without accepting an owner from the client', () => {
    expect(normalizeCreateInput({
      name: '  英语听力  ',
      maxIntervalDays: '3',
      reminderTime: '21:00',
      timezoneOffsetMinutes: -60,
      openid: 'forged-owner',
    })).toEqual({
      name: '英语听力',
      maxIntervalDays: 3,
      reminderTime: '21:00',
      timezoneOffsetMinutes: -60,
      clientId: null,
    });
  });

  it.each([
    [{ name: '', maxIntervalDays: 3, reminderTime: '21:00', timezoneOffsetMinutes: -60 }, '习惯名称'],
    [{ name: 'a'.repeat(41), maxIntervalDays: 3, reminderTime: '21:00', timezoneOffsetMinutes: -60 }, '习惯名称'],
    [{ name: '听力', maxIntervalDays: 0, reminderTime: '21:00', timezoneOffsetMinutes: -60 }, '最大间隔'],
    [{ name: '听力', maxIntervalDays: 366, reminderTime: '21:00', timezoneOffsetMinutes: -60 }, '最大间隔'],
    [{ name: '听力', maxIntervalDays: 3, reminderTime: '24:00', timezoneOffsetMinutes: -60 }, '提醒时间'],
    [{ name: '听力', maxIntervalDays: 3, reminderTime: '21:00', timezoneOffsetMinutes: 900 }, '时区'],
  ])('rejects invalid create input', (input, message) => {
    expect(() => normalizeCreateInput(input)).toThrow(message);
  });

  it('allows only supported actions and safe document ids', () => {
    expect(validateAction('complete')).toBe('complete');
    expect(() => validateAction('adminList')).toThrow('操作无效');
    expect(validateHabitId('abc_123-xyz')).toBe('abc_123-xyz');
    expect(() => validateHabitId('bad/id')).toThrow('习惯标识');
  });

  it('validates maximum interval updates', () => {
    expect(normalizeUpdateInput({ maxIntervalDays: '7' })).toEqual({ maxIntervalDays: 7 });
    expect(() => normalizeUpdateInput({ maxIntervalDays: 0 })).toThrow('最大间隔');
  });
});
