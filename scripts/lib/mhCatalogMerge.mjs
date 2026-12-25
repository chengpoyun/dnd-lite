// 素材合併規則：辨識結果（每週從 LINE 素材表整理出的素材）→ data/mh-materials.json
// 從私人 repo dnd-lite-line-inbox 的 src/catalog.mjs 搬來；Notion 待上線素材每日同步（scripts/sync-notion-materials.mjs）使用
//
// 合併原則（保守，避免機器人把人工整理過的資料改壞）：
//   1. 目錄沒有的素材 → 加在檔案最後面（與目前手動新增的習慣一致）。
//   2. 目錄已有的素材 → 只補「目前是空的」欄位（英文名、CR、來源、說明、鑲嵌旗標、鑲嵌效果文字）。
//   3. 已有值、但跟辨識結果不同 → 不覆寫，列進 conflicts，寫進 Notion 那列的「上線結果」給人確認。
//   4. 對應方式：先比中文名稱；對不到再比英文名稱（只留小寫英數，忽略大小寫與符號）。
//   5. 數值加成（statBonuses）不由機器人產生，只寫效果文字（note）；既有的 statBonuses 一律保留。

/** 英文名正規化：只留小寫英數（與 services/mhMaterialCatalog.ts 的規則相同） */
export function normalizeEnName(s) {
  return (s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

const str = (v) => (typeof v === 'string' ? v.trim() : '');
const bool = (v) => v === true;
const CR_PATTERN = /^\d+(\/\d+)?$/;

/**
 * 整理模型回傳的素材清單：去空白、檢查 CR 格式、丟掉沒有名稱的、同名只留第一筆。
 * @param {unknown} materials
 */
export function sanitizeMaterials(materials) {
  if (!Array.isArray(materials)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of materials) {
    if (!raw || typeof raw !== 'object') continue;
    const m = {
      name: str(raw.name),
      nameEn: str(raw.nameEn),
      rarity: str(raw.rarity).replace(/^CR\s*/i, ''),
      source: str(raw.source),
      description: str(raw.description),
      weaponDecoration: bool(raw.weaponDecoration),
      armorDecoration: bool(raw.armorDecoration),
      weaponEffect: str(raw.weaponEffect),
      armorEffect: str(raw.armorEffect),
      uncertain: str(raw.uncertain),
    };
    if (!m.name || seen.has(m.name)) continue;
    if (m.rarity && !CR_PATTERN.test(m.rarity)) {
      m.uncertain = [m.uncertain, `CR 讀到「${m.rarity}」，格式不對，未填入`].filter(Boolean).join('；');
      m.rarity = '';
    }
    seen.add(m.name);
    out.push(m);
  }
  return out;
}

/** 單筆辨識結果 → 目錄條目（欄位順序與現有檔案一致；空值不寫出） */
export function toCatalogEntry(m) {
  const entry = {
    name: m.name,
    nameEn: m.nameEn,
    rarity: m.rarity ? m.rarity : null,
    source: m.source || '採集',
  };
  if (m.description) entry.description = m.description;
  if (m.weaponDecoration) entry.weaponDecoration = true;
  if (m.armorDecoration) entry.armorDecoration = true;
  const effects = {};
  if (m.weaponEffect) effects.weapon = { note: m.weaponEffect };
  if (m.armorEffect) effects.armor = { note: m.armorEffect };
  if (Object.keys(effects).length) entry.decorationEffects = effects;
  return entry;
}

const isBlank = (v) => v === null || v === undefined || v === '';

/**
 * 把辨識結果合併進目錄。不會改動傳入的 catalog。
 * @param {Record<string, any>[]} catalog data/mh-materials.json 的內容
 * @param {Record<string, any>[]} rawMaterials 模型回傳的素材（會先經過 sanitizeMaterials）
 */
export function mergeMaterials(catalog, rawMaterials) {
  const next = structuredClone(catalog);
  const byName = new Map(next.map((e) => [e.name, e]));
  const byEn = new Map(next.filter((e) => e.nameEn).map((e) => [normalizeEnName(e.nameEn), e]));

  const added = [];
  const filled = [];
  const conflicts = [];
  const aliases = [];
  const notes = [];
  const unchanged = [];

  for (const m of sanitizeMaterials(rawMaterials)) {
    if (m.uncertain) notes.push({ name: m.name, note: m.uncertain });

    let entry = byName.get(m.name);
    if (!entry && m.nameEn) {
      entry = byEn.get(normalizeEnName(m.nameEn));
      if (entry) aliases.push({ catalogName: entry.name, extractedName: m.name });
    }

    // 1. 目錄沒有 → 新增
    if (!entry) {
      const created = toCatalogEntry(m);
      next.push(created);
      byName.set(created.name, created);
      if (created.nameEn) byEn.set(normalizeEnName(created.nameEn), created);
      added.push(created);
      continue;
    }

    // 2./3. 目錄已有 → 補空白欄位，不同的值列為衝突
    const fields = [];
    const conflict = (field, current, extracted) => conflicts.push({ name: entry.name, field, current, extracted });

    for (const [field, value] of [['nameEn', m.nameEn], ['rarity', m.rarity], ['source', m.source], ['description', m.description]]) {
      if (!value) continue;
      if (isBlank(entry[field])) {
        entry[field] = value;
        fields.push(field);
      } else if (String(entry[field]).trim() !== value) {
        conflict(field, entry[field], value);
      }
    }

    // 鑲嵌旗標只會從 false 補成 true；目錄是 true、圖上沒標，不視為衝突（截圖可能裁掉）
    if (m.weaponDecoration && !entry.weaponDecoration) {
      entry.weaponDecoration = true;
      fields.push('weaponDecoration');
    }
    if (m.armorDecoration && !entry.armorDecoration) {
      entry.armorDecoration = true;
      fields.push('armorDecoration');
    }

    for (const [kind, text] of [['weapon', m.weaponEffect], ['armor', m.armorEffect]]) {
      if (!text) continue;
      const current = entry.decorationEffects?.[kind]?.note;
      if (isBlank(current)) {
        entry.decorationEffects = entry.decorationEffects ?? {};
        entry.decorationEffects[kind] = { ...(entry.decorationEffects[kind] ?? {}), note: text };
        fields.push(`decorationEffects.${kind}`);
      } else if (current.trim() !== text) {
        conflict(`decorationEffects.${kind}`, current, text);
      }
    }

    if (fields.length) filled.push({ name: entry.name, fields });
    else if (!conflicts.some((c) => c.name === entry.name)) unchanged.push(entry.name);
  }

  return {
    catalog: next,
    added,
    filled,
    conflicts,
    aliases,
    notes,
    unchanged,
    changed: added.length > 0 || filled.length > 0,
  };
}

/** 輸出成與 repo 現有檔案相同的格式（2 空格縮排、中文不跳脫、結尾換行） */
export function serializeCatalog(catalog) {
  return `${JSON.stringify(catalog, null, 2)}\n`;
}

/** 欄位代號 → 中文名稱（摘要與 Notion 上線結果用） */
export const FIELD_LABELS = {
  nameEn: '英文名',
  rarity: 'CR',
  source: '來源',
  description: '說明',
  weaponDecoration: '可鑲武器',
  armorDecoration: '可鑲防具',
  'decorationEffects.weapon': '武器鑲嵌效果',
  'decorationEffects.armor': '防具鑲嵌效果',
};

/** 欄位代號轉中文；沒有對應就原樣回傳 */
export const fieldLabel = (f) => FIELD_LABELS[f] ?? f;
