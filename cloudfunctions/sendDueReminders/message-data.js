function formatReminderTime(localDate, localTime) {
  const [year, month, day] = String(localDate).split('-').map(Number);
  return `${year}年${month}月${day}日 ${localTime}`;
}

function buildMessageData(job, fields) {
  const isDeadline = job.kind === 'deadline';
  return {
    [fields.habitName]: { value: String(job.habitName || '这个习惯').slice(0, 20) },
    [fields.status]: { value: isDeadline ? '今天截止' : '稍后提醒' },
    [fields.reminderTime]: { value: formatReminderTime(job.localDate, job.localTime) },
    [fields.reminderContent]: {
      value: isDeadline ? '今天不完成将超过最大间隔' : '你设定的稍后提醒到了',
    },
    [fields.nextStep]: { value: '点击记录完成或设置稍后提醒' },
  };
}

module.exports = { buildMessageData, formatReminderTime };
