import { describe, expect, it } from 'vitest';
const {
  afterHours,
  customTimeToday,
  nextPickerValueToday,
} = require('../utils/later-reminder');

describe('later reminder choices', () => {
  it('creates a one-hour option without showing past fixed times', () => {
    expect(afterHours(1, new Date(2026, 10, 22, 20, 5))).toEqual({
      localDate: '2026-11-22',
      localTime: '21:05',
      label: '今天 21:05',
    });
  });

  it('moves a three-hour option across midnight', () => {
    expect(afterHours(3, new Date(2026, 10, 22, 23, 15))).toEqual({
      localDate: '2026-11-23',
      localTime: '02:15',
      label: '明天 02:15',
    });
  });

  it('starts the custom picker at the nearest future five-minute value', () => {
    expect(nextPickerValueToday(new Date(2026, 10, 22, 8, 7))).toEqual([8, 10]);
    expect(nextPickerValueToday(new Date(2026, 10, 22, 8, 10))).toEqual([8, 15]);
  });

  it('uses the last available minute when the next five-minute value crosses midnight', () => {
    expect(nextPickerValueToday(new Date(2026, 10, 22, 23, 56))).toEqual([23, 59]);
  });

  it('reports that today has no selectable minute after 23:59 begins', () => {
    expect(nextPickerValueToday(new Date(2026, 10, 22, 23, 59, 10))).toBeNull();
  });

  it('rejects a custom time that has already passed today', () => {
    expect(() => customTimeToday('18:00', new Date(2026, 10, 22, 20, 5)))
      .toThrow('这个时间已经过去了');
  });
});
