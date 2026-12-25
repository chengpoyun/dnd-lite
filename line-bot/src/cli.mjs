// bin/ 腳本共用的小工具（純函式，有測試）
import { renderLineMessage } from './summary.mjs';

/** 解析 --key value、--key=value 與不帶值的旗標 */
export function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    if (eq !== -1) {
      out[arg.slice(2, eq)] = arg.slice(eq + 1);
    } else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) {
      out[arg.slice(2)] = argv[++i];
    } else {
      out[arg.slice(2)] = true;
    }
  }
  return out;
}

const EXT_TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp' };

/** 本機測試用：依副檔名決定 media type */
export function mediaTypeFromPath(path) {
  const ext = String(path).split('.').pop().toLowerCase();
  const type = EXT_TYPES[ext];
  if (!type) throw new Error(`不支援的圖片格式：.${ext}（請用 jpg、png、gif、webp）`);
  return type;
}

/** media type → 存檔副檔名 */
export function extFromMediaType(mediaType) {
  return { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp' }[mediaType] ?? 'bin';
}

/**
 * 從 notify 的參數決定要附的連結：寫進主分支的 commit 優先，其次是改開的 PR
 * @returns {{ type: 'commit' | 'pr', url: string } | null}
 */
export function linkFromArgs(args) {
  const pick = (v) => (typeof v === 'string' && v ? v : '');
  if (pick(args['commit-url'])) return { type: 'commit', url: args['commit-url'] };
  if (pick(args['pr-url'])) return { type: 'pr', url: args['pr-url'] };
  return null;
}

/**
 * 依處理結果決定要回到群組的文字；回傳 null = 不發訊息
 * @param {{ status: string, result?: object }} outcome bin/import-image.mjs 寫出的 result.json
 * @param {{ type: 'commit' | 'pr', url: string } | null} link
 */
export function notifyTextFor(outcome, link) {
  switch (outcome.status) {
    case 'skipped':
      return null; // 不是素材表的照片，安靜略過
    case 'changed':
      if (!link) {
        const name = outcome.result?.monster?.name || '素材表';
        return `辨識出「${name}」的新資料，但專案沒有更新（可能是專案測試沒過），已記錄在 GitHub Actions。`;
      }
      return renderLineMessage(outcome.result, link);
    case 'unchanged':
      return renderLineMessage(outcome.result, null);
    case 'empty':
      return '這張看起來是素材表，但讀不出素材內容。可以換一張比較清楚、沒有裁切的截圖再傳一次。';
    default:
      return '素材表辨識失敗了，已記錄在 GitHub Actions，可以稍後再傳一次。';
  }
}
