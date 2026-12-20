function formatReminderTime(localDate, localTime) {
  const [year, month, day] = String(localDate).split('-').map(Number);
  return `${year}年${month}月${day}日 ${localTime}`;
}

function buildMessageData(job, fields) {
  const [status, content, action] = ({
    before: ['明天截止', '明天是截止日，今天也可以提前完成'],
    deadline: ['今天截止', '今天不完成将超过最大间隔'],
    overdue: ['已逾期', '今天做一次，就能重新开始'],
    review: ['调整节奏', '已经逾期七天，要调整间隔吗？', '查看间隔、继续或暂停提醒'],
  })[job.kind] || ['稍后提醒', '你设定的稍后提醒到了'];
  return {
    [fields.habitName]: { value: String(job.habitName || '这个习惯').slice(0, 20) },
    [fields.status]: { value: status },
    [fields.reminderTime]: { value: formatReminderTime(job.localDate, job.localTime) },
    [fields.reminderContent]: {
      value: content,
    },
    [fields.nextStep]: { value: action || '点击记录完成或设置稍后提醒' },
  };
}

module.exports = { buildMessageData, formatReminderTime };
