import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function source(relativePath) {
  return readFileSync(resolve(process.cwd(), 'miniprogram', relativePath), 'utf8');
}

describe('interaction contracts', () => {
  it('lets users reach the detail page before asking for reminder permission', () => {
    expect(source('pages/create/index.js')).not.toContain('created=1');
    expect(source('pages/detail/index.js')).not.toContain("offerReminderPermission('第一次截止提醒'");
    expect(source('pages/detail/index.wxml')).toContain('截止提醒未开启');
  });

  it('keeps visible progress copy for slow reminder operations', () => {
    const detail = source('pages/detail/index.wxml');
    expect(detail).toContain('修改中…');
    expect(detail).toContain('取消中…');
    expect(detail).toContain('正在调整…');
    expect(detail).toContain('正在处理…');
  });

  it('shows a recovery page instead of a blank detail screen', () => {
    const detail = source('pages/detail/index.wxml');
    expect(detail).toContain('这个习惯不存在');
    expect(detail).toContain('返回习惯列表');
  });

  it('exposes meaningful labels for icon-only and custom controls', () => {
    expect(source('pages/home/index.wxml')).toContain('aria-label="新建习惯"');
    expect(source('custom-tab-bar/index.wxml')).toContain('aria-label="{{item.text}}"');
  });

  it('shows the current interaction-audit version', () => {
    expect(source('pages/settings/index.wxml')).toContain('v0.2.7');
  });

  it('retries a failed completion sync instead of only asking for a new reminder', () => {
    const detail = source('pages/detail/index.js');
    expect(detail).toContain('completionSyncPending: true');
    expect(detail).toContain('if (habit.completionSyncPending && !this.pendingCompletion)');
    expect(detail).not.toContain('cloudHabits.create({');
  });
});
