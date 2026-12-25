// 命令列參數與通知文字的決定
import { describe, it, expect } from 'vitest';
import { parseArgs, mediaTypeFromPath, notifyTextFor, linkFromArgs } from '../src/cli.mjs';

describe('linkFromArgs', () => {
  it('有 --commit-url 就用 commit，其次 --pr-url，都沒有回傳 null', () => {
    expect(linkFromArgs({ 'commit-url': 'https://c', 'pr-url': 'https://p' })).toEqual({ type: 'commit', url: 'https://c' });
    expect(linkFromArgs({ 'commit-url': '', 'pr-url': 'https://p' })).toEqual({ type: 'pr', url: 'https://p' });
    expect(linkFromArgs({ 'commit-url': '', 'pr-url': '' })).toBeNull();
    expect(linkFromArgs({})).toBeNull();
  });
});

describe('parseArgs', () => {
  it('讀 --key value 與旗標', () => {
    expect(parseArgs(['--message-id', '123', '--dry-run', '--catalog', 'a.json'])).toEqual({ 'message-id': '123', 'dry-run': true, catalog: 'a.json' });
  });
  it('--key=value 也可以', () => {
    expect(parseArgs(['--file=x.png'])).toEqual({ file: 'x.png' });
  });
});

describe('mediaTypeFromPath', () => {
  it('依副檔名判斷圖片格式', () => {
    expect(mediaTypeFromPath('a.JPG')).toBe('image/jpeg');
    expect(mediaTypeFromPath('a.jpeg')).toBe('image/jpeg');
    expect(mediaTypeFromPath('b.png')).toBe('image/png');
    expect(mediaTypeFromPath('c.webp')).toBe('image/webp');
    expect(() => mediaTypeFromPath('d.heic')).toThrow(/heic/);
  });
});

describe('notifyTextFor', () => {
  const result = { monster: { name: '新怪物' }, added: [{ name: 'a' }], filled: [], conflicts: [], aliases: [], notes: [], unchanged: [], changed: true };

  it('不是素材表 → 不發訊息（群組其他照片不會被打擾）', () => {
    expect(notifyTextFor({ status: 'skipped', reason: '生活照' }, null)).toBeNull();
  });
  it('有變更且已寫進主分支 → 附 commit 連結', () => {
    expect(notifyTextFor({ status: 'changed', result }, { type: 'commit', url: 'https://c' })).toContain('https://c');
  });
  it('有變更但改開 PR → 附 PR 連結', () => {
    expect(notifyTextFor({ status: 'changed', result }, { type: 'pr', url: 'https://pr' })).toContain('https://pr');
  });
  it('有變更但沒寫進去也沒開 PR（例如專案測試沒過）→ 說明沒有更新，不假裝成功', () => {
    const text = notifyTextFor({ status: 'changed', result }, null);
    expect(text).toMatch(/沒有更新/);
    expect(text).toContain('新怪物');
  });
  it('已收錄 → 說明沒有要更新', () => {
    expect(notifyTextFor({ status: 'unchanged', result: { ...result, added: [], changed: false } }, null)).toContain('已經都在目錄裡');
  });
  it('是素材表但讀不出來 → 請重拍', () => {
    expect(notifyTextFor({ status: 'empty', result }, null)).toMatch(/讀不出/);
  });
  it('流程出錯 → 說明失敗', () => {
    expect(notifyTextFor({ status: 'error' }, null)).toMatch(/失敗/);
  });
});
