// Notion「dnd-lite 待上線素材」資料庫 → data/mh-materials.json 的同步邏輯
//
// 流程（由 scripts/sync-notion-materials.mjs 串起來，GitHub Actions 每天跑一次）：
//   1. createNotionClient().queryPending()：抓「狀態＝待上線」的列
//   2. planSync()：一列一列依合併規則（mhCatalogMerge.mjs）併進目錄，算出每列的新狀態與上線結果
//   3. 測試通過、推上 main 之後，才用 updatePage() 把那些列改成「已上線」或「需確認」
//   4. runPrune()：「已上線」超過 30 天沒動的列移到 Notion 垃圾桶（30 天內可還原）
//
// 這段完全不用 AI：Notion 裡的內容由每週掃描（Claude 看圖辨識）寫進去，這裡只做機械式的合併。

import fs from 'node:fs';
import path from 'node:path';
import { mergeMaterials, fieldLabel, serializeCatalog } from './mhCatalogMerge.mjs';

/** Notion 資料庫的欄位名稱（要跟 Notion 上的欄位名稱一模一樣） */
export const PROPS = {
  name: '素材名稱',
  nameEn: '英文名',
  rarity: 'CR',
  source: '來源',
  description: '說明',
  weaponDecoration: '可鑲武器',
  armorDecoration: '可鑲防具',
  weaponEffect: '武器鑲嵌效果',
  armorEffect: '防具鑲嵌效果',
  uncertain: '不確定',
  status: '狀態',
  result: '上線結果',
};

/** 狀態欄的選項 */
export const STATUS = {
  pending: '待上線',
  done: '已上線',
  review: '需確認',
};

const NOTION_API = 'https://api.notion.com/v1';
const NOTION_VERSION = '2025-09-03';
/** Notion 一段 rich_text 最多 2000 字 */
const RICH_TEXT_LIMIT = 2000;

/** 取出 title / rich_text 屬性的純文字（多段接起來） */
function plainText(prop) {
  const parts = prop?.title ?? prop?.rich_text ?? [];
  return parts.map((p) => p.plain_text ?? p.text?.content ?? '').join('').trim();
}

/**
 * Notion 頁面（API 回傳的 page 物件）→ 辨識結果格式的素材（與 SCAN.md 的格式相同）
 * @param {{ id?: string, properties?: Record<string, any> }} page
 */
export function pageToMaterial(page) {
  const p = page?.properties ?? {};
  return {
    name: plainText(p[PROPS.name]),
    nameEn: plainText(p[PROPS.nameEn]),
    rarity: plainText(p[PROPS.rarity]),
    source: plainText(p[PROPS.source]),
    description: plainText(p[PROPS.description]),
    weaponDecoration: p[PROPS.weaponDecoration]?.checkbox === true,
    armorDecoration: p[PROPS.armorDecoration]?.checkbox === true,
    weaponEffect: plainText(p[PROPS.weaponEffect]),
    armorEffect: plainText(p[PROPS.armorEffect]),
    uncertain: plainText(p[PROPS.uncertain]),
  };
}

/**
 * 依序把每一列併進目錄，並算出每列要改成的狀態與上線結果文字。不會改動傳入的 catalog。
 * @param {Record<string, any>[]} catalog data/mh-materials.json 的內容
 * @param {{ id: string, properties?: Record<string, any> }[]} pages Notion 上「待上線」的列
 * @returns {{ catalog: Record<string, any>[], changed: boolean, updates: { pageId: string, status: string, note: string }[] }}
 */
export function planSync(catalog, pages) {
  let current = catalog;
  let changed = false;
  const updates = [];

  for (const page of pages) {
    const m = pageToMaterial(page);
    if (!m.name) {
      updates.push({ pageId: page.id, status: STATUS.review, note: '沒有素材名稱' });
      continue;
    }

    // 一列一列合併，才知道每列各自的結果
    const r = mergeMaterials(current, [m]);
    current = r.catalog;
    if (r.changed) changed = true;

    const parts = [];
    if (r.added.length) parts.push('新增');
    if (r.filled.length) parts.push(`補欄位：${r.filled[0].fields.map(fieldLabel).join('、')}`);
    if (r.conflicts.length) {
      const diffs = r.conflicts.map((c) => `${fieldLabel(c.field)} 目錄 ${c.current}，這列 ${c.extracted}`);
      parts.push(`和目錄不同、沒有改：${diffs.join('；')}`);
    }
    if (!parts.length) parts.push('目錄已有，不用改');
    if (r.aliases.length) parts.push(`用英文名對到目錄的「${r.aliases[0].catalogName}」`);

    // 合併時額外發現的問題（例如 CR 格式不對）；這列原本「不確定」欄的文字不重複寫
    const mergeNote = r.notes[0]?.note ?? '';
    const extra = mergeNote.replace(m.uncertain, '').replace(/^；|；$/g, '').trim();
    if (extra) parts.push(extra);

    updates.push({
      pageId: page.id,
      status: r.conflicts.length ? STATUS.review : STATUS.done,
      note: parts.join('；'),
    });
  }

  return { catalog: current, changed, updates };
}

/**
 * 最小的 Notion API 用戶端（只做這個同步需要的事：查列、改列、把列移到垃圾桶）
 * @param {{ token: string, fetch?: typeof fetch }} opts
 */
export function createNotionClient({ token, fetch: fetchImpl = globalThis.fetch }) {
  async function call(path, { method = 'GET', body } = {}) {
    const res = await fetchImpl(`${NOTION_API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Notion-Version': NOTION_VERSION,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Notion API ${method} ${path} 失敗（HTTP ${res.status}）：${text.slice(0, 300)}`);
    }
    return res.json();
  }

  /** 依條件抓資料庫的所有列（先由資料庫 ID 找 data source，再自動翻頁） */
  async function queryAll(databaseId, filter) {
    const db = await call(`/databases/${databaseId}`);
    const dataSourceId = db.data_sources?.[0]?.id;
    if (!dataSourceId) throw new Error('找不到資料庫的 data source，請確認資料庫 ID 與 integration 權限');

    const pages = [];
    let cursor;
    do {
      const body = { filter, page_size: 100 };
      if (cursor) body.start_cursor = cursor;
      const r = await call(`/data_sources/${dataSourceId}/query`, { method: 'POST', body });
      pages.push(...(r.results ?? []));
      cursor = r.has_more ? r.next_cursor : undefined;
    } while (cursor);
    return pages;
  }

  return {
    /** 從資料庫 ID 找到它的 data source，抓出所有「狀態＝待上線」的列（自動翻頁） */
    async queryPending(databaseId) {
      return queryAll(databaseId, { property: PROPS.status, select: { equals: STATUS.pending } });
    },

    /**
     * 抓出「狀態＝已上線」且最後編輯早於 days 天前的列（給清理用）
     * 用「最後編輯時間」判斷：列被改成已上線時會更新；之後又被手動改過的，會從那時重新算
     */
    async queryStaleDone(databaseId, { days, now = Date.now() }) {
      const before = new Date(now - days * 24 * 60 * 60 * 1000).toISOString();
      return queryAll(databaseId, {
        and: [
          { property: PROPS.status, select: { equals: STATUS.done } },
          { timestamp: 'last_edited_time', last_edited_time: { before } },
        ],
      });
    },

    /** 把列移到 Notion 垃圾桶（Notion 會保留 30 天，期間可以從垃圾桶還原） */
    async trashPage(pageId) {
      return call(`/pages/${pageId}`, { method: 'PATCH', body: { in_trash: true } });
    },

    /** 改一列的狀態並寫上線結果 */
    async updatePage({ pageId, status, note }) {
      return call(`/pages/${pageId}`, {
        method: 'PATCH',
        body: {
          properties: {
            [PROPS.status]: { select: { name: status } },
            [PROPS.result]: { rich_text: [{ text: { content: String(note ?? '').slice(0, RICH_TEXT_LIMIT) } }] },
          },
        },
      });
    },
  };
}

/**
 * 排程第 1 步：抓待上線的列、合併進目錄（有變更才寫檔），每列的結果存到 outPath 給第 3 步用
 * @param {{ client: { queryPending: (databaseId: string) => Promise<any[]> }, databaseId: string, catalogPath: string, outPath: string }} opts
 */
export async function runPlan({ client, databaseId, catalogPath, outPath }) {
  const pages = await client.queryPending(databaseId);
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const plan = planSync(catalog, pages);
  if (plan.changed) fs.writeFileSync(catalogPath, serializeCatalog(plan.catalog));
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(plan.updates, null, 2)}\n`);
  return { changed: plan.changed, rows: pages.length, updates: plan.updates };
}

/**
 * 排程第 3 步（測試通過、推上 main 之後）：依結果檔更新 Notion 每一列的狀態與上線結果
 * @param {{ client: { updatePage: (u: { pageId: string, status: string, note: string }) => Promise<unknown> }, inPath: string }} opts
 */
export async function runMark({ client, inPath }) {
  const updates = JSON.parse(fs.readFileSync(inPath, 'utf8'));
  for (const u of updates) await client.updatePage(u);
  return updates.length;
}

/**
 * 排程第 4 步：把「已上線」超過 days 天沒動的列移到 Notion 垃圾桶，讓資料庫不會一直變長
 * @param {{ client: { queryStaleDone: (databaseId: string, o: { days: number, now: number }) => Promise<{ id: string }[]>, trashPage: (pageId: string) => Promise<unknown> }, databaseId: string, days: number, now?: number }} opts
 * @returns {Promise<number>} 移到垃圾桶的列數
 */
export async function runPrune({ client, databaseId, days, now = Date.now() }) {
  const pages = await client.queryStaleDone(databaseId, { days, now });
  for (const p of pages) await client.trashPage(p.id);
  return pages.length;
}
