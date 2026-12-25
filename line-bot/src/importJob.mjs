// 一張圖的完整流程（不碰檔案與網路，方便測試）：
// 分類 → 抽取 → 合併進目錄 → 產出新的 JSON 文字、commit／PR 標題內文、LINE 回覆文字

import { mergeMaterials, serializeCatalog } from './catalog.mjs';
import { prTitle, renderPrBody, renderLineMessage } from './summary.mjs';

/**
 * @param {object} args
 * @param {{ data: string, mediaType: string }} args.image
 * @param {object[]} args.catalog 目前的 data/mh-materials.json
 * @param {(image) => Promise<{ is_material_table: boolean, reason: string }>} args.classify
 * @param {(image, catalog) => Promise<{ monster: object, materials: object[] }>} args.extract
 * @param {{ runUrl?: string, messageId?: string }} [args.meta]
 * @returns {Promise<
 *   | { status: 'skipped', reason: string }
 *   | { status: 'empty' | 'unchanged' | 'changed', result: object, catalogText: string, commitTitle: string, prTitle: string, prBody: string, lineText: (link: { type: 'commit'|'pr', url: string } | null) => string }
 * >}
 */
export async function runImport({ image, catalog, classify, extract, meta = {} }) {
  const verdict = await classify(image);
  if (!verdict.is_material_table) return { status: 'skipped', reason: verdict.reason };

  const extracted = await extract(image, catalog);
  const merged = mergeMaterials(catalog, extracted.materials);
  const result = { ...merged, monster: extracted.monster };

  const status = extracted.materials.length === 0 ? 'empty' : merged.changed ? 'changed' : 'unchanged';
  return {
    status,
    result,
    catalogText: serializeCatalog(merged.catalog),
    // commit 與（主分支推不上去時的）PR 共用同一組標題與內文
    commitTitle: prTitle(result),
    prTitle: prTitle(result),
    prBody: renderPrBody(result, meta),
    lineText: (link) => renderLineMessage(result, link),
  };
}
