import { describe, expect, it } from 'vitest';
const { buildMessageData } = require('../../cloudfunctions/sendDueReminders/message-data');

const fields = {
  habitName: 'thing31',
  status: 'short_thing21',
  reminderTime: 'time30',
  reminderContent: 'thing2',
  nextStep: 'thing22',
};

describe('buildMessageData', () => {
  it('fills every configured template field for a deadline reminder', () => {
    expect(buildMessageData({
      habitName: '英语听力',
      kind: 'deadline',
      localDate: '2026-11-22',
      localTime: '21:00',
    }, fields)).toEqual({
      thing31: { value: '英语听力' },
      short_thing21: { value: '今天截止' },
      time30: { value: '2026年11月22日 21:00' },
      thing2: { value: '今天不完成将超过最大间隔' },
      thing22: { value: '点击记录完成或设置稍后提醒' },
    });
  });

  it('uses the alternate copy for a later-today reminder', () => {
    const data = buildMessageData({
      habitName: '英语听力',
      kind: 'later_today',
      localDate: '2026-11-22',
      localTime: '22:00',
    }, fields);

    expect(data.short_thing21).toEqual({ value: '稍后提醒' });
    expect(data.thing2).toEqual({ value: '你设定的稍后提醒到了' });
  });
});
