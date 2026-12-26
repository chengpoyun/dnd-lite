/**
 * 改職業／等級／子職業後，該學哪些能力、次數怎麼變、哪些不再符合（純計算，不碰 DB）。
 * 取得條件來自能力名稱 `職業(-子職): 能力 (N級)` 或 `grantedBy`，一律 2024 版，只有 2014 版的子職才用 2014。
 */
import type { AbilityDef } from '../types/ability';
import type { ClassInfo } from '../types';
import type { AbilityKey } from './characterAttributes';
import { getProfBonus } from './helpers';

export interface LearnContext {
  classes: ClassInfo[];
  modifiers: Record<AbilityKey, number>;
}

export interface LearnedAbility {
  id: string;
  name_override?: string | null;
  max_uses: number;
  current_uses: number;
}

export interface QualifiedAbility {
  def: AbilityDef;
  className: string;
  subclass?: string;
  /** 取得等級 */
  level: number;
  /** 角色目前的該職業等級 */
  classLevel: number;
  /** 熟練項目或表格（彈窗裡收合顯示） */
  isExtra: boolean;
}

interface Grant {
  def: AbilityDef;
  className: string;
  subclass?: string;
  level?: number;
  is2014: boolean;
  isExtra: boolean;
  isProficiency: boolean;
}

const NAME_RE = /^([^:\-(]+)(\(2014\))?(?:-(.+?)(\(2014\))?)?: (.+?)(?: \((\d+)級\))?$/;
const PROFICIENCY_RE = /^(豁免|技能|武器|護甲|工具)熟練$/;

function parseGrant(def: AbilityDef): Grant | null {
  if (def.source !== '職業') return null;
  if (def.grantedBy) {
    const { class: className, subclass, level } = def.grantedBy;
    return { def, className, subclass, level, is2014: false, isExtra: false, isProficiency: false };
  }
  const match = def.name.match(NAME_RE);
  if (!match) return null;
  const [, className, class2014, subclass, sub2014, feature, level] = match;
  const isProficiency = PROFICIENCY_RE.test(feature);
  const isExtra = !level && (isProficiency || feature.endsWith('表'));
  if (!level && !isExtra) return null;
  return {
    def, className, subclass, isExtra, isProficiency,
    level: level ? Number(level) : undefined,
    is2014: Boolean(class2014 || sub2014),
  };
}

/** 能力屬於哪個職業；不是職業能力時回傳 undefined */
export const getAbilityClassName = (def: AbilityDef) => parseGrant(def)?.className;

export function getQualifiedAbilities(catalog: AbilityDef[], classes: ClassInfo[]): QualifiedAbility[] {
  const grants = catalog.map(parseGrant).filter((g): g is Grant => g !== null);
  const key = (g: Grant) => `${g.className}-${g.subclass}`;
  const has2024 = new Set(grants.filter((g) => g.subclass && !g.is2014 && !g.isExtra).map(key));
  // 2014 版只有「沒有 2024 版的子職」才算數
  const usable = grants.filter((g) => !g.is2014 || (g.subclass && !has2024.has(key(g))));

  const result: QualifiedAbility[] = [];
  const replaced = new Set<string>();
  for (const cls of classes) {
    const mine = usable.filter((g) => g.className === cls.name && (!g.subclass || g.subclass === cls.subclassName));
    for (const g of mine) {
      if (g.def.replaces) replaced.add(g.def.replaces);
      if (g.isProficiency && !cls.isPrimary) continue;
      // 子職的表格沒標等級：跟著該子職最早的特性
      const level = g.level ?? (g.subclass
        ? Math.min(...mine.filter((o) => o.subclass === g.subclass && o.level).map((o) => o.level!), 20)
        : 1);
      if (level > cls.level) continue;
      result.push({ def: g.def, className: g.className, subclass: g.subclass, level, classLevel: cls.level, isExtra: g.isExtra });
    }
  }
  return result.filter((q) => !replaced.has(q.def.name));
}

/** 取 key ≤ level 裡最大的那一格 */
function atLevel(table: Record<string, number>, level: number): number | undefined {
  const keys = Object.keys(table).map(Number).filter((k) => k <= level);
  return keys.length ? table[String(Math.max(...keys))] : undefined;
}

export function computeMaxUses(def: AbilityDef, classLevel: number, context: LearnContext): number {
  const uses = def.uses;
  if (uses === undefined) return def.recoveryType === '常駐' ? 0 : 1;
  if (typeof uses === 'number') return uses;
  if ('byLevel' in uses) return atLevel(uses.byLevel, classLevel) ?? 1;
  if ('proficiency' in uses) return getProfBonus(context.classes.reduce((sum, c) => sum + c.level, 0));
  if ('perLevel' in uses) return uses.perLevel * classLevel + (uses.plus ?? 0);
  const plus = typeof uses.plus === 'object' ? atLevel(uses.plus, classLevel) ?? 0 : uses.plus ?? 0;
  return Math.max(uses.min, context.modifiers[uses.ability] * (uses.mult ?? 1) + plus);
}

export interface AutoLearnPlan<T extends LearnedAbility> {
  learn: (QualifiedAbility & { maxUses: number })[];
  update: { id: string; name: string; from: number; to: number; current: number }[];
  remove: T[];
}

export function planAutoLearn<T extends LearnedAbility>(
  catalog: AbilityDef[],
  learned: T[],
  before: LearnContext,
  after: LearnContext
): AutoLearnPlan<T> {
  const old = new Map(getQualifiedAbilities(catalog, before.classes).map((q) => [q.def.name, q]));
  const now = new Map(getQualifiedAbilities(catalog, after.classes).map((q) => [q.def.name, q]));
  const owned = new Set(learned.map((a) => a.name_override));

  const learn = [...now.values()]
    .filter((q) => !owned.has(q.def.name))
    .map((q) => ({ ...q, maxUses: computeMaxUses(q.def, q.classLevel, after) }));

  const update: AutoLearnPlan<T>['update'] = [];
  const remove: T[] = [];
  for (const ability of learned) {
    const name = ability.name_override ?? '';
    const was = old.get(name);
    if (!was) continue;
    const is = now.get(name);
    if (!is) {
      remove.push(ability);
      continue;
    }
    const from = computeMaxUses(was.def, was.classLevel, before);
    const to = computeMaxUses(is.def, is.classLevel, after);
    // 目前值和舊算法不同＝使用者手動改過，保留
    if (from === to || ability.max_uses !== from) continue;
    const current = Math.min(to, Math.max(0, ability.current_uses + to - from));
    update.push({ id: ability.id, name, from, to, current });
  }
  return { learn, update, remove };
}
