const KIND_KEYS = { deadline: 'deadline', later_today: 'laterToday' };

function pendingJobFilter(openid, habitId, kind) {
  return { _openid: openid, habitId, kind, status: 'pending' };
}

function summarizeJobs(jobs = []) {
  return jobs.reduce((summary, job) => {
    const key = KIND_KEYS[job.kind];
    if (key && !summary[key]) summary[key] = job;
    return summary;
  }, { deadline: null, laterToday: null });
}

module.exports = { pendingJobFilter, summarizeJobs };
