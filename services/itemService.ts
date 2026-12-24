/**
 * ItemService - 道具管理服務
 *
 * 架構：
 * - character_items: 角色物品表，每筆都是角色自己的獨立資料（不再有共用的全域物品庫）
 * - 「獲得物品」的目錄改由本地 JSON 維護（見 services/mhMaterialCatalog.ts、
 *   services/generalItemCatalog.ts），選取後直接複製資料到 character_items，
 *   不再依賴 DB 裡的共用資料表
 *
 * 功能：
 * - 取得角色物品列表（含 display values）
 * - 新增/更新/刪除物品
 * - 插槽鑲嵌
 *
 * 資料隔離：
 * - 使用 RLS 政策確保用戶只能操作自己的角色物品
 */

import { supabase } from '../lib/supabase';
import type { StatBonusEditorValue } from '../components/StatBonusEditor';

export type ItemCategory = '裝備' | '藥水' | 'MH素材' | '雜項';

/** 鑲嵌插槽中的素材快照（存於 character_items.sockets，鑲嵌時複製、素材本身會被消耗） */
export interface DecorationSocket {
  decoration_name: string;
  note: string;
  stat_bonuses?: StatBonusEditorValue;
}

/** 素材鑲入某一種裝備類型（武器／護甲）時的效果；note 與 stat_bonuses 皆可留空（純無效果） */
export interface DecorationEffect {
  note: string;
  stat_bonuses?: StatBonusEditorValue;
}

/** 素材依鑲入的裝備類型分別設定的效果；鑲嵌時只套用「目標裝備實際類型」對應的那一份，兩者互不影響 */
export interface DecorationEffects {
  weapon?: DecorationEffect;
  armor?: DecorationEffect;
}

export type DecorationKind = 'weapon' | 'armor';

// 角色物品（character_items 表）：每筆都是角色自己的獨立資料，不再關聯共用物品庫
export interface CharacterItem {
  id: string;
  character_id: string;
  quantity: number;
  is_magic: boolean;
  is_magic_override?: boolean | null;
  
  // Override 欄位
  name_override?: string | null;
  /** 英文名稱（純顯示用） */
  name_en_override?: string | null;
  /** 來源（MH素材掉落自哪隻怪物，採集素材為「採集」；純顯示用） */
  source_override?: string | null;
  /** 稀有度：MH素材存 CR 數字（以文字存），其他類別存 D&D 標準稀有度文字 */
  rarity_override?: string | null;
  description_override?: string | null;
  category_override?: ItemCategory | null;
  /** 覆寫：此角色版物品是否影響角色數值 */
  affects_stats?: boolean;
  /** 覆寫：裝備類專用，此物品是否無須裝備中即可套用加值 */
  applies_unequipped?: boolean;
  /** 此角色版物品的數值加成（存入 character_items.stat_bonuses） */
  stat_bonuses?: StatBonusEditorValue;
  /** 裝備類型 */
  equipment_kind_override?: string | null;
  /** 穿戴的具體槽位，裝備類必填 */
  equipment_slot?: string | null;
  /** 是否穿戴中，僅 true 時計入角色數值 */
  is_equipped?: boolean;
  /** 覆寫：鑲嵌插槽數 */
  decoration_slots?: number | null;
  /** 覆寫：是否可鑲入武器插槽 */
  weapon_decoration?: boolean;
  /** 覆寫：是否可鑲入護甲插槽 */
  armor_decoration?: boolean;
  /** 覆寫：依鑲入武器／護甲分別設定的效果 */
  decoration_effects?: DecorationEffects | null;
  /** 插槽鑲嵌狀態快照，長度應等於 displayDecorationSlots，null 表示空插槽 */
  sockets?: (DecorationSocket | null)[] | null;
  /** 是否已加入★列表（收藏） */
  is_favorite?: boolean;
  /** 跨所有分類篩選畫面共用的拖曳排序值（見 utils/fractionalOrder.ts），null 表示尚未排序過 */
  sort_order?: number | null;
  created_at: string;
  updated_at: string;
}

// 帶有 display helper 的 CharacterItem 類型
export interface CharacterItemWithDetails extends CharacterItem {
  displayName: string;
  /** 顯示用英文名稱，沒有時為 null */
  displayNameEn: string | null;
  /** 顯示用來源，沒有時為 null */
  displaySource: string | null;
  /** 顯示用稀有度，沒有時為 null */
  displayRarity: string | null;
  displayDescription: string;
  displayCategory: ItemCategory;
  displayIsMagic: boolean;
  /** 顯示用鑲嵌插槽數 */
  displayDecorationSlots: number;
  /** 顯示用：是否可鑲入武器插槽 */
  displayWeaponDecoration: boolean;
  /** 顯示用：是否可鑲入護甲插槽 */
  displayArmorDecoration: boolean;
  /** 顯示用：是否已加入★列表 */
  displayIsFavorite: boolean;
  /** 顯示用：裝備類專用，是否無須裝備中即可套用加值 */
  displayAppliesUnequipped: boolean;
  /** 顯示用：依鑲入武器／護甲分別設定的效果 */
  displayDecorationEffects: DecorationEffects;
}

/** 讓剛新增的物品排在列表最上面：越晚新增的值越小，永遠排在既有物品與更早新增的物品之前 */
export const topSortOrder = (): number => -Date.now();

export interface UpdateCharacterItemData {
  quantity?: number;
  sort_order?: number;
  name_override?: string | null;
  name_en_override?: string | null;
  source_override?: string | null;
  rarity_override?: string | null;
  description_override?: string | null;
  category_override?: ItemCategory | null;
  is_magic?: boolean;
  is_magic_override?: boolean | null;
  /** 覆寫：此角色版物品是否影響角色數值 */
  affects_stats?: boolean;
  /** 覆寫：裝備類專用，此物品是否無須裝備中即可套用加值 */
  applies_unequipped?: boolean;
  /** 覆寫：此角色版物品的數值加成 */
  stat_bonuses?: StatBonusEditorValue;
  equipment_kind_override?: string | null;
  equipment_slot?: string | null;
  is_equipped?: boolean;
  /** 覆寫：鑲嵌插槽數 */
  decoration_slots?: number | null;
  /** 覆寫：是否可鑲入武器插槽 */
  weapon_decoration?: boolean;
  /** 覆寫：是否可鑲入護甲插槽 */
  armor_decoration?: boolean;
  /** 覆寫：依鑲入武器／護甲分別設定的效果 */
  decoration_effects?: DecorationEffects | null;
  /** 覆寫：插槽鑲嵌狀態快照 */
  sockets?: (DecorationSocket | null)[] | null;
}

/** 新增個人物品（直接寫入 character_items） */
export interface CreateCharacterItemData {
  name: string;
  category: ItemCategory;
  description?: string;
  quantity?: number;
  is_magic: boolean;
  /** 英文名稱（純顯示用） */
  name_en?: string | null;
  /** 來源（MH素材掉落自哪隻怪物，採集素材為「採集」） */
  source?: string | null;
  /** 稀有度：MH素材傳 CR 數字轉成的文字，其他類別傳 D&D 標準稀有度文字 */
  rarity?: string | null;
  /** 是否影響角色數值（個人物品直接帶入 character_items） */
  affects_stats?: boolean;
  /** 裝備類專用：此物品是否無須裝備中即可套用加值 */
  applies_unequipped?: boolean;
  /** 此個人物品的數值加成 */
  stat_bonuses?: StatBonusEditorValue;
  /** 裝備類可選：裝備類型（由裝備頁決定實際槽位與穿戴狀態） */
  equipment_kind_override?: string | null;
  /** 鑲嵌插槽數（0~5） */
  decoration_slots?: number | null;
  /** 是否可鑲入武器插槽 */
  weapon_decoration?: boolean;
  /** 是否可鑲入護甲插槽 */
  armor_decoration?: boolean;
  /** 依鑲入武器／護甲分別設定的效果 */
  decoration_effects?: DecorationEffects | null;
}

/**
 * 取得角色所有物品
 */
export async function getCharacterItems(characterId: string): Promise<{
  success: boolean;
  items?: CharacterItem[];
  error?: string;
}> {
  try {
    if (!characterId) {
      return { success: false, error: '角色 ID 無效' };
    }

    const { data, error } = await supabase
      .from('character_items')
      .select('*')
      .eq('character_id', characterId)
      .order('sort_order', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false });

    if (error) {
      console.error('❌ 取得角色物品失敗:', error);
      return { success: false, error: error.message };
    }

    return { success: true, items: data || [] };
  } catch (error) {
    console.error('❌ 取得角色物品異常:', error);
    return { success: false, error: '取得角色物品時發生錯誤' };
  }
}

/**
 * 新增個人物品（直接寫入 character_items）；必填：name、category；選填：description、quantity（預設 1）。
 * 「獲得物品」（從本地目錄選取）與「新增個人物品」（手動輸入）都是呼叫這支函式。
 */
export async function createCharacterItem(
  characterId: string,
  data: CreateCharacterItemData
): Promise<{
  success: boolean;
  item?: CharacterItem;
  error?: string;
}> {
  try {
    if (!characterId) {
      return { success: false, error: '角色 ID 無效' };
    }
    if (!data.name?.trim() || !data.category) {
      return { success: false, error: '名稱和類別為必填' };
    }

    const payload: Record<string, unknown> = {
      character_id: characterId,
      quantity: data.quantity ?? 1,
      is_magic: data.is_magic ?? false,
      name_override: data.name.trim(),
      description_override: data.description?.trim() ?? '',
      category_override: data.category,
      sort_order: topSortOrder(),
    };
    if (data.affects_stats !== undefined) payload.affects_stats = data.affects_stats;
    if (data.applies_unequipped !== undefined) payload.applies_unequipped = data.applies_unequipped;
    if (data.stat_bonuses !== undefined) payload.stat_bonuses = data.stat_bonuses;
    if (data.equipment_kind_override !== undefined) payload.equipment_kind_override = data.equipment_kind_override;
    if (data.decoration_slots !== undefined) payload.decoration_slots = data.decoration_slots;
    if (data.weapon_decoration !== undefined) payload.weapon_decoration = data.weapon_decoration;
    if (data.armor_decoration !== undefined) payload.armor_decoration = data.armor_decoration;
    if (data.decoration_effects !== undefined) payload.decoration_effects = data.decoration_effects;
    if (data.name_en !== undefined) payload.name_en_override = data.name_en;
    if (data.source !== undefined) payload.source_override = data.source?.trim() || null;
    if (data.rarity !== undefined) payload.rarity_override = data.rarity;

    const { data: row, error } = await supabase
      .from('character_items')
      .insert(payload)
      .select()
      .single();

    if (error) {
      console.error('❌ 新增個人物品失敗:', error);
      return { success: false, error: error.message };
    }
    return { success: true, item: row };
  } catch (error) {
    console.error('❌ 新增個人物品異常:', error);
    return { success: false, error: '新增個人物品時發生錯誤' };
  }
}

/**
 * 更新角色物品（支援數量和 override 欄位）
 */
export async function updateCharacterItem(
  characterItemId: string,
  updates: UpdateCharacterItemData
): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    if (!characterItemId) {
      return { success: false, error: '物品 ID 無效' };
    }

    const { error } = await supabase
      .from('character_items')
      .update(updates)
      .eq('id', characterItemId);

    if (error) {
      console.error('❌ 更新角色物品失敗:', error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    console.error('❌ 更新角色物品異常:', error);
    return { success: false, error: '更新物品時發生錯誤' };
  }
}

/**
 * 切換角色物品的★列表收藏狀態
 */
export async function updateCharacterItemFavorite(
  characterItemId: string,
  isFavorite: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!characterItemId) {
      return { success: false, error: '物品 ID 無效' };
    }

    const { error } = await supabase
      .from('character_items')
      .update({ is_favorite: isFavorite })
      .eq('id', characterItemId);

    if (error) {
      console.error('❌ 更新收藏狀態失敗:', error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    console.error('❌ 更新收藏狀態異常:', error);
    return { success: false, error: '更新收藏狀態時發生錯誤' };
  }
}

/**
 * 依拖曳排序計算結果（見 utils/fractionalOrder.ts 的 planReorder），
 * 將 { id: 新sort_order } 對照表逐筆寫回 DB（限定 character_id，避免誤改其他角色資料）
 */
export async function updateCharacterItemsOrder(
  characterId: string,
  updates: Record<string, number>
): Promise<{ success: boolean; error?: string }> {
  try {
    const entries = Object.entries(updates);
    if (!characterId || entries.length === 0) {
      return { success: false, error: '角色 ID 或排序資料無效' };
    }

    const results = await Promise.all(
      entries.map(([id, sortOrder]) =>
        supabase
          .from('character_items')
          .update({ sort_order: sortOrder })
          .eq('id', id)
          .eq('character_id', characterId)
      )
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      console.error('❌ 更新道具排序失敗:', failed.error);
      return { success: false, error: failed.error.message };
    }

    return { success: true };
  } catch (error) {
    console.error('❌ 更新道具排序異常:', error);
    return { success: false, error: '更新道具排序時發生錯誤' };
  }
}

/**
 * 刪除角色物品
 */
export async function deleteCharacterItem(characterItemId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    if (!characterItemId) {
      return { success: false, error: '物品 ID 無效' };
    }

    const { error } = await supabase
      .from('character_items')
      .delete()
      .eq('id', characterItemId);

    if (error) {
      console.error('❌ 刪除角色物品失敗:', error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    console.error('❌ 刪除角色物品異常:', error);
    return { success: false, error: '刪除物品時發生錯誤' };
  }
}

/** 格式化單一效果為摘要行；無文字說明也無數值加成時回傳 null（代表「沒有效果，不顯示」） */
function formatEffectSummaryLine(
  label: string,
  effect: { note?: string; stat_bonuses?: StatBonusEditorValue } | null | undefined
): string | null {
  if (!effect) return null;
  const note = (effect.note ?? '').trim();
  if (note) return `${label}${note}`;
  const hasBonus = !!effect.stat_bonuses && Object.keys(effect.stat_bonuses).length > 0;
  if (hasBonus) return `${label}（含數值加成，無文字說明）`;
  return null;
}

/** MH素材本身的武器/護甲插槽效果摘要（依有勾選的插槽類型各自一行） */
function buildMaterialEffectSummary(
  weaponDecoration: boolean,
  armorDecoration: boolean,
  effects: DecorationEffects
): string {
  const lines: string[] = [];
  if (weaponDecoration) {
    const line = formatEffectSummaryLine('武器插槽效果：', effects.weapon);
    if (line) lines.push(line);
  }
  if (armorDecoration) {
    const line = formatEffectSummaryLine('護甲插槽效果：', effects.armor);
    if (line) lines.push(line);
  }
  return lines.join('\n');
}

/** 裝備已鑲嵌材料的效果摘要（僅列出有效果的插槽，完全沒效果的插槽省略） */
function buildSocketedEffectSummary(sockets: (DecorationSocket | null)[] | null | undefined): string {
  if (!Array.isArray(sockets)) return '';
  const lines: string[] = [];
  for (const socket of sockets) {
    if (!socket) continue;
    const line = formatEffectSummaryLine(`${socket.decoration_name}：`, socket);
    if (line) lines.push(`- ${line}`);
  }
  if (lines.length === 0) return '';
  return ['已鑲嵌效果：', ...lines].join('\n');
}

/**
 * 獲取物品的顯示值
 */
export function getDisplayValues(characterItem: CharacterItem): CharacterItemWithDetails {
  const displayWeaponDecoration = characterItem.weapon_decoration ?? false;
  const displayArmorDecoration = characterItem.armor_decoration ?? false;
  const displayAppliesUnequipped = characterItem.applies_unequipped ?? false;
  const displayDecorationEffects = characterItem.decoration_effects ?? {};
  const rawDescription = characterItem.description_override ?? '';

  const effectSummary = [
    buildMaterialEffectSummary(displayWeaponDecoration, displayArmorDecoration, displayDecorationEffects),
    buildSocketedEffectSummary(characterItem.sockets),
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    ...characterItem,
    displayName: characterItem.name_override ?? '',
    displayNameEn: characterItem.name_en_override ?? null,
    displaySource: characterItem.source_override ?? null,
    displayRarity: characterItem.rarity_override ?? null,
    displayDescription: effectSummary
      ? (rawDescription ? `${effectSummary}\n\n${rawDescription}` : effectSummary)
      : rawDescription,
    displayCategory: (characterItem.category_override ?? '雜項') as ItemCategory,
    displayIsMagic: !!characterItem.is_magic,
    displayDecorationSlots: characterItem.decoration_slots ?? 0,
    displayWeaponDecoration,
    displayArmorDecoration,
    displayIsFavorite: characterItem.is_favorite ?? false,
    displayDecorationEffects,
    displayAppliesUnequipped,
  };
}

/** 取得角色物品的顯示用裝備類型 */
/** 物品的身分是「名稱＋類別」：同名但不同類別（如藥水「蜂蜜」與 MH素材「蜂蜜」）視為不同物品 */
export function isSameItem(characterItem: CharacterItem, name: string, category: string): boolean {
  const display = getDisplayValues(characterItem);
  return display.displayName === name && display.displayCategory === category;
}

export function getDisplayEquipmentKind(characterItem: CharacterItem): string | null {
  return characterItem.equipment_kind_override || null;
}

/** 依裝備類型判斷「鑲入武器」或「鑲入護甲」（非武器一律視為護甲，與插槽候選素材篩選邏輯一致） */
function resolveDecorationKind(equipmentKindOverride: string | null | undefined): DecorationKind {
  return equipmentKindOverride === 'melee_weapon' || equipmentKindOverride === 'ranged_weapon' ? 'weapon' : 'armor';
}

/** 將一份效果合併進既有的 DecorationEffects（只更新指定 kind 那一份；effect 為 undefined 時移除該 kind） */
function mergeDecorationEffect(
  existing: DecorationEffects | null | undefined,
  kind: DecorationKind,
  effect: DecorationEffect | undefined
): DecorationEffects {
  const base: DecorationEffects = existing && typeof existing === 'object' ? { ...existing } : {};
  if (effect) {
    base[kind] = effect;
  } else {
    delete base[kind];
  }
  return base;
}

/** note/statBonuses 皆為空時視為「無效果」，回傳 undefined（該 kind 不寫入任何效果） */
function toDecorationEffect(note: string, statBonuses: StatBonusEditorValue | undefined): DecorationEffect | undefined {
  const trimmedNote = (note ?? '').trim();
  const hasBonus = !!statBonuses && Object.keys(statBonuses).length > 0;
  if (!trimmedNote && !hasBonus) return undefined;
  return { note: trimmedNote, stat_bonuses: hasBonus ? statBonuses : undefined };
}

/**
 * 同步「同一素材」在角色物品欄中其他尚未鑲嵌的庫存（依顯示名稱 + MH素材類別比對），
 * 只更新對應 kind（武器／護甲）那一份效果，保留每筆庫存另一個 kind 原本的設定。
 * 鑲嵌／編輯鑲嵌效果時呼叫，讓庫存中同名素材的效果與剛設定的一致（它們是同一樣道具）。
 */
async function syncMaterialInventoryByName(
  characterId: string,
  materialName: string,
  kind: DecorationKind,
  effect: DecorationEffect | undefined,
  excludeId?: string
): Promise<void> {
  const { data: rows, error } = await supabase
    .from('character_items')
    .select('id, name_override, category_override, decoration_effects')
    .eq('character_id', characterId);
  if (error || !Array.isArray(rows)) return;

  const matchingRows = rows.filter((row: any) => {
    if (excludeId && row.id === excludeId) return false;
    const displayCategory = row.category_override ?? '雜項';
    const displayName = row.name_override ?? '';
    return displayCategory === 'MH素材' && displayName === materialName;
  });
  if (matchingRows.length === 0) return;

  const results = await Promise.all(
    matchingRows.map((row: any) =>
      supabase
        .from('character_items')
        .update({ decoration_effects: mergeDecorationEffect(row.decoration_effects, kind, effect) })
        .eq('id', row.id)
    )
  );
  const failed = results.find((r: any) => r.error);
  if (failed?.error) {
    console.error('❌ 同步同名素材效果失敗:', failed.error);
  }
}

/**
 * 鑲嵌素材至裝備插槽
 * 1. 效果（note + statBonuses）依「目標裝備實際類型」（武器／護甲）先寫回素材本身這筆 character_items
 *    的 decoration_effects[kind]（若還有剩餘庫存，之後同一疊素材會直接帶入此效果；不影響另一個 kind 的設定）
 * 2. 將素材快照寫入目標裝備的 sockets[slotIndex]
 * 3. 消耗素材：quantity -1，歸零則刪除該筆
 * 寫入順序刻意讓「消耗素材」放最後，避免中途失敗導致素材憑空消失
 */
export async function socketDecoration(
  targetItemId: string,
  slotIndex: number,
  materialItemId: string,
  note: string,
  statBonuses?: StatBonusEditorValue
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!targetItemId || !materialItemId) {
      return { success: false, error: '裝備或素材 ID 無效' };
    }
    if (slotIndex < 0) {
      return { success: false, error: '插槽索引無效' };
    }

    const [{ data: material, error: materialError }, { data: target, error: targetError }] = await Promise.all([
      supabase.from('character_items').select('*').eq('id', materialItemId).single(),
      supabase.from('character_items').select('*').eq('id', targetItemId).single(),
    ]);

    if (materialError || !material) {
      return { success: false, error: materialError?.message ?? '找不到素材' };
    }
    if (targetError || !target) {
      return { success: false, error: targetError?.message ?? '找不到裝備' };
    }

    const materialName = material.name_override ?? '素材';
    const targetKind = resolveDecorationKind(target.equipment_kind_override);
    const effect = toDecorationEffect(note, statBonuses);
    const trimmedNote = (note ?? '').trim();
    const hasBonus = !!effect?.stat_bonuses;

    const { error: writebackError } = await supabase
      .from('character_items')
      .update({ decoration_effects: mergeDecorationEffect(material.decoration_effects, targetKind, effect) })
      .eq('id', materialItemId);
    if (writebackError) {
      console.error('❌ 寫回素材效果失敗:', writebackError);
      return { success: false, error: writebackError.message };
    }

    await syncMaterialInventoryByName(target.character_id, materialName, targetKind, effect, materialItemId);

    const sockets: (DecorationSocket | null)[] = Array.isArray(target.sockets) ? [...target.sockets] : [];
    while (sockets.length <= slotIndex) sockets.push(null);
    sockets[slotIndex] = {
      decoration_name: materialName,
      note: trimmedNote,
      stat_bonuses: hasBonus ? statBonuses : undefined,
    };

    const { error: socketError } = await supabase
      .from('character_items')
      .update({ sockets })
      .eq('id', targetItemId);
    if (socketError) {
      console.error('❌ 寫入插槽失敗:', socketError);
      return { success: false, error: socketError.message };
    }

    const remaining = (material.quantity ?? 1) - 1;
    if (remaining > 0) {
      const { error: qtyError } = await supabase
        .from('character_items')
        .update({ quantity: remaining })
        .eq('id', materialItemId);
      if (qtyError) {
        console.error('❌ 扣減素材數量失敗:', qtyError);
        return { success: false, error: qtyError.message };
      }
    } else {
      const { error: deleteError } = await supabase
        .from('character_items')
        .delete()
        .eq('id', materialItemId);
      if (deleteError) {
        console.error('❌ 刪除已耗盡素材失敗:', deleteError);
        return { success: false, error: deleteError.message };
      }
    }

    return { success: true };
  } catch (error) {
    console.error('❌ 鑲嵌素材異常:', error);
    return { success: false, error: '鑲嵌素材時發生錯誤' };
  }
}

/**
 * 編輯已鑲嵌插槽的效果（僅修改快照的說明／數值加成，不影響庫存、不消耗素材，故不需二次確認）
 */
export async function updateSocketedDecoration(
  targetItemId: string,
  slotIndex: number,
  note: string,
  statBonuses?: StatBonusEditorValue
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!targetItemId) {
      return { success: false, error: '裝備 ID 無效' };
    }

    const { data: target, error: targetError } = await supabase
      .from('character_items')
      .select('character_id, sockets, equipment_kind_override')
      .eq('id', targetItemId)
      .single();
    if (targetError || !target) {
      return { success: false, error: targetError?.message ?? '找不到裝備' };
    }

    const sockets: (DecorationSocket | null)[] = Array.isArray(target.sockets) ? [...target.sockets] : [];
    const existing = sockets[slotIndex];
    if (!existing) {
      return { success: false, error: '此插槽尚未鑲嵌' };
    }

    const effect = toDecorationEffect(note, statBonuses);
    const trimmedNote = (note ?? '').trim();
    const hasBonus = !!effect?.stat_bonuses;
    sockets[slotIndex] = {
      ...existing,
      note: trimmedNote,
      stat_bonuses: hasBonus ? statBonuses : undefined,
    };

    const { error } = await supabase
      .from('character_items')
      .update({ sockets })
      .eq('id', targetItemId);
    if (error) {
      console.error('❌ 編輯鑲嵌效果失敗:', error);
      return { success: false, error: error.message };
    }

    const targetKind = resolveDecorationKind(target.equipment_kind_override);
    await syncMaterialInventoryByName(target.character_id, existing.decoration_name, targetKind, effect);

    return { success: true };
  } catch (error) {
    console.error('❌ 編輯鑲嵌效果異常:', error);
    return { success: false, error: '編輯鑲嵌效果時發生錯誤' };
  }
}

/**
 * 移除已鑲嵌的素材（永久消失，不會退還素材本身；呼叫前應由 UI 先跳確認對話框）
 */
export async function removeSocketedDecoration(
  targetItemId: string,
  slotIndex: number
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!targetItemId) {
      return { success: false, error: '裝備 ID 無效' };
    }

    const { data: target, error: targetError } = await supabase
      .from('character_items')
      .select('sockets')
      .eq('id', targetItemId)
      .single();
    if (targetError || !target) {
      return { success: false, error: targetError?.message ?? '找不到裝備' };
    }

    const sockets: (DecorationSocket | null)[] = Array.isArray(target.sockets) ? [...target.sockets] : [];
    if (slotIndex < 0 || slotIndex >= sockets.length) {
      return { success: false, error: '插槽索引無效' };
    }
    sockets[slotIndex] = null;

    const { error } = await supabase
      .from('character_items')
      .update({ sockets })
      .eq('id', targetItemId);
    if (error) {
      console.error('❌ 移除鑲嵌素材失敗:', error);
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (error) {
    console.error('❌ 移除鑲嵌素材異常:', error);
    return { success: false, error: '移除鑲嵌素材時發生錯誤' };
  }
}
