// PR 標題／內文與 LINE 回覆文字（純函式）

const FIELD_LABELS = {
  nameEn: '英文名',
  rarity: 'CR',
  source: '來源',
  description: '說明',
  weaponDecoration: '可鑲武器',
  armorDecoration: '可鑲防具',
  'decorationEffects.weapon': '武器鑲嵌效果',
  'decorationEffects.armor': '防具鑲嵌效果',
};
const label = (f) => `${FIELD_LABELS[f] ?? f}（\`${f}\`）`;
const monsterName = (r) => r.monster?.name || '素材表';
const LINE_LIMIT = 5000;

/** PR 標題，沿用 CHANGELOG「資料：」的寫法 */
export function prTitle(r) {
  return `資料：MH素材目錄更新 ${monsterName(r)}（新增 ${r.added.length} 筆、補欄位 ${r.filled.length} 筆）—LINE 自動辨識`;
}

/** 表格內的文字：換行與 | 會破壞 Markdown 表格 */
const cell = (v) => String(v ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

/**
 * PR 內文（Markdown）
 * @param {ReturnType<import('./catalog.mjs').mergeMaterials> & { monster?: object }} r
 * @param {{ runUrl?: string, messageId?: string }} meta
 */
export function renderPrBody(r, meta = {}) {
  const lines = [];
  const m = r.monster ?? {};
  lines.push('LINE 群組貼的魔物素材表圖片，由機器人用 Claude 辨識後自動寫入。只新增素材或補空白欄位；有錯請直接修改 `data/mh-materials.json`。', '');
  lines.push(`- 怪物：${m.name || '（未辨識）'}${m.nameEn ? ` (${m.nameEn})` : ''}${m.cr ? `，CR ${m.cr}` : ''}`);
  if (meta.runUrl) lines.push(`- 原圖：到 [這次的 Actions 執行紀錄](${meta.runUrl}) 下載 artifact「line-image」`);
  if (meta.messageId) lines.push(`- LINE 訊息 ID：${meta.messageId}`);
  lines.push('');

  if (r.added.length) {
    lines.push(`## 新增 ${r.added.length} 筆`, '', '| 中文名 | 英文名 | CR | 來源 | 武器 | 防具 |', '|---|---|---|---|---|---|');
    for (const e of r.added) {
      lines.push(`| ${cell(e.name)} | ${cell(e.nameEn)} | ${cell(e.rarity ?? '')} | ${cell(e.source)} | ${e.weaponDecoration ? '⚔️' : ''} | ${e.armorDecoration ? '🛡️' : ''} |`);
    }
    lines.push('');
  }
  if (r.filled.length) {
    lines.push(`## 補上空白欄位 ${r.filled.length} 筆`, '');
    for (const f of r.filled) lines.push(`- ${f.name}：${f.fields.map(label).join('、')}`);
    lines.push('');
  }
  if (r.conflicts.length) {
    lines.push(`## 與目錄不同、未自動修改 ${r.conflicts.length} 處`, '', '目錄原本的值保留不動。若圖上的才對，請手動改。', '', '| 素材 | 欄位 | 目錄現在 | 圖上辨識 |', '|---|---|---|---|');
    for (const c of r.conflicts) lines.push(`| ${cell(c.name)} | ${label(c.field)} | ${cell(c.current)} | ${cell(c.extracted)} |`);
    lines.push('');
  }
  if (r.aliases.length) {
    lines.push('## 中文名不同、以英文名對到既有素材', '');
    for (const a of r.aliases) lines.push(`- 圖上「${a.extractedName}」→ 目錄「${a.catalogName}」`);
    lines.push('');
  }
  if (r.notes.length) {
    lines.push('## 辨識時不確定的地方', '');
    for (const n of r.notes) lines.push(`- ${n.name}：${n.note}`);
    lines.push('');
  }
  lines.push('鑲嵌效果只寫入文字（`note`）；需要實際生效的數值加成（`statBonuses`）請合併前另外補。');
  return lines.join('\n');
}

/**
 * 回到 LINE 群組的文字
 * @param {object} r mergeMaterials 的結果（含 monster）
 * @param {{ type: 'commit' | 'pr', url: string } | null} link 寫進主分支的 commit，或主分支推不上去時改開的 PR
 */
export function renderLineMessage(r, link) {
  const name = monsterName(r);
  const conflictLine = r.conflicts.length ? `\n有 ${r.conflicts.length} 處和目錄寫法不同，沒有自動修改。` : '';
  if (!r.changed) {
    return `辨識了「${name}」的素材表，內容已經都在目錄裡，沒有要更新的。${conflictLine}`.slice(0, LINE_LIMIT);
  }

  let head = link?.type === 'pr'
    ? `辨識了「${name}」的素材表：新增 ${r.added.length}、補欄位 ${r.filled.length}`
    : `辨識了「${name}」的素材表，已更新到專案：新增 ${r.added.length}、補欄位 ${r.filled.length}`;
  if (r.conflicts.length) head += `、與目錄不同 ${r.conflicts.length}（未自動改）`;
  head += '。';

  let tail = '';
  if (link?.type === 'pr') tail = `\n主分支沒辦法直接更新，開了 PR，合併後才會生效：\n${link.url}`;
  else if (link?.url) tail = `\n${link.url}`;

  const added = r.added.length ? `\n新增：${r.added.map((e) => e.name).join('、')}` : '';
  const room = LINE_LIMIT - head.length - tail.length;
  const addedText = added.length > room ? `${added.slice(0, Math.max(0, room - 1))}…` : added;
  return `${head}${addedText}${tail}`.slice(0, LINE_LIMIT);
}
