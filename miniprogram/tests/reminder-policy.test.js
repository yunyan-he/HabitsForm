import { describe, expect, it } from 'vitest';

const { pendingJobFilter, summarizeJobs } = require('../../cloudfunctions/reminders/policy');

describe('cloud reminder policy', () => {
  it('only replaces a pending reminder of the same kind', () => {
    expect(pendingJobFilter('user', 'habit', 'deadline')).toEqual({
      _openid: 'user', habitId: 'habit', kind: 'deadline', status: 'pending',
    });
  });

  it('targets later and deadline jobs independently during completion', () => {
    expect(pendingJobFilter('user', 'habit', 'later_today')).toEqual({
      _openid: 'user', habitId: 'habit', kind: 'later_today', status: 'pending',
    });
    expect(pendingJobFilter('user', 'habit', 'deadline')).toEqual({
      _openid: 'user', habitId: 'habit', kind: 'deadline', status: 'pending',
    });
  });

  it('returns the newest job for each reminder kind', () => {
    const deadline = { kind: 'deadline', status: 'pending', id: 'd2' };
    const later = { kind: 'later_today', status: 'sent', id: 'l2' };
    expect(summarizeJobs([deadline, later, { kind: 'deadline', id: 'd1' }])).toEqual({
      deadline,
      laterToday: later,
    });
  });
});
