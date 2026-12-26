import { describe, it, expect } from 'vitest';
import abilities from '../../data/abilities.json';
import type { AbilityDef } from '../../types/ability';
import type { ClassInfo } from '../../types';
import { SUBCLASSES_BY_CLASS } from '../../types';
import { computeMaxUses, getQualifiedAbilities, planAutoLearn, type LearnContext, type LearnedAbility } from '../../utils/autoLearn';

const catalog = abilities as AbilityDef[];

const cls = (name: string, level: number, subclassName?: string, isPrimary = true): ClassInfo => ({
  name, level, subclassName, isPrimary, hitDie: 'd8',
});
const ctx = (...classes: ClassInfo[]): LearnContext => ({
  classes,
  modifiers: { str: 3, dex: 2, con: 2, int: 4, wis: 1, cha: 3 },
});
const names = (context: LearnContext) => getQualifiedAbilities(catalog, context.classes).map((q) => q.def.name);
const owned = (name: string, max_uses = 1, current_uses = max_uses): LearnedAbility => ({
  id: name, name_override: name, max_uses, current_uses,
});
const def = (name: string) => catalog.find((a) => a.name === name)!;

describe('目前職業應該有哪些能力', () => {
  it('到目前等級為止的 2024 特性、熟練與表格', () => {
    const got = names(ctx(cls('戰士', 2)));
    expect(got).toEqual(expect.arrayContaining(['戰士: 回氣 (1級)', '戰士: 動作如潮 (2級)', '戰士: 豁免熟練', '戰士: 回氣次數表']));
    expect(got.filter((n) => /\(2014\)/.test(n))).toEqual([]);
    expect(got).not.toContain('戰士: 額外攻擊 (5級)');
  });

  it('兼職的次要職業不給熟練項目', () => {
    const got = names(ctx(cls('戰士', 1), cls('法師', 1, undefined, false)));
    expect(got).toContain('法師: 施法 (1級)');
    expect(got.filter((n) => n.startsWith('法師: ') && n.endsWith('熟練'))).toEqual([]);
  });

  it('只有 2014 版的子職才用 2014 版', () => {
    expect(names(ctx(cls('戰士', 3, '騎兵')))).toContain('戰士(2014)-騎兵: 堅定之印 (3級)');
    const wizard = names(ctx(cls('法師', 3, '劍刃唱者')));
    expect(wizard).toContain('法師-劍刃唱者: 劍歌 (3級)');
    expect(wizard.filter((n) => n.startsWith('法師(2014)'))).toEqual([]);
    expect(wizard).not.toContain('劍歌'); // 舊格式條目不自動學
    expect(wizard).not.toContain('奧術恢復');
  });

  it('魔獸子職用 grantedBy，並排除它取代的職業特性', () => {
    const got = names(ctx(cls('聖騎士', 3, '黑鋒之誓')));
    expect(got).toContain('死亡騎士-死亡纏繞');
    expect(got).not.toContain('聖騎士: 聖療 (1級)');
    expect(got).not.toContain('聖騎士: 聖武斬 (2級)');
    expect(names(ctx(cls('聖騎士', 3)))).toContain('聖騎士: 聖療 (1級)');
  });

  it('目錄裡的子職名稱都對得上 app 的子職選單', () => {
    for (const [className, subclasses] of Object.entries(SUBCLASSES_BY_CLASS)) {
      for (const sub of subclasses) {
        const all = getQualifiedAbilities(catalog, [cls(className, 20, sub)]);
        expect(all.some((q) => q.subclass === sub), `${className}-${sub}`).toBe(true);
      }
    }
  });
});

describe('使用次數', () => {
  const context = ctx(cls('野蠻人', 17));
  it('固定、依等級、屬性調整值、熟練加值、等級倍數', () => {
    expect(computeMaxUses(def('野蠻人: 狂暴 (1級)'), 17, context)).toBe(6);
    expect(computeMaxUses(def('遊俠: 不知疲倦 (10級)'), 10, context)).toBe(1);
    expect(computeMaxUses(def('死亡騎士-死亡纏繞'), 3, context)).toBe(4); // 1 + 魅力 3
    expect(computeMaxUses(def('惡魔獵人-靈魂碎片'), 17, context)).toBe(3); // 感知 1 + 17 級加 2
    expect(computeMaxUses(def('奇械師: 儲法物品 (11級)'), 11, context)).toBe(8); // 智力 4 × 2
    expect(computeMaxUses(def('聖騎士: 聖療 (1級)'), 4, context)).toBe(20);
    expect(computeMaxUses(def('野蠻人(2014)-狂野魔法道途: 魔法察覺 (3級)'), 3, context)).toBe(6); // 總等級 17
    expect(computeMaxUses(def('戰士: 回氣次數表'), 1, context)).toBe(0);
  });
});

describe('planAutoLearn', () => {
  it('補學所有還沒學的，已學的不重複', () => {
    const plan = planAutoLearn(catalog, [owned('戰士: 回氣 (1級)', 2)], ctx(cls('戰士', 1)), ctx(cls('戰士', 2)));
    const learn = plan.learn.map((l) => l.def.name);
    expect(learn).toContain('戰士: 動作如潮 (2級)');
    expect(learn).toContain('戰士: 豁免熟練');
    expect(learn).not.toContain('戰士: 回氣 (1級)');
    expect(plan.remove).toEqual([]);
  });

  it('升級時次數跟著變，剩餘次數加上差額；手動改過的不動', () => {
    const name = '野蠻人: 狂暴 (1級)';
    const before = ctx(cls('野蠻人', 2));
    const after = ctx(cls('野蠻人', 3));
    expect(planAutoLearn(catalog, [owned(name, 2, 1)], before, after).update).toEqual([
      { id: name, name, from: 2, to: 3, current: 2 },
    ]);
    expect(planAutoLearn(catalog, [owned(name, 5)], before, after).update).toEqual([]);
  });

  it('只列出「這次變更後」不再符合的能力', () => {
    const learned = [owned('戰士: 回氣 (1級)', 2), owned('法師: 學者 (2級)'), owned('劍歌')];
    const plan = planAutoLearn(catalog, learned, ctx(cls('戰士', 5)), ctx(cls('野蠻人', 5)));
    expect(plan.remove.map((r) => r.id)).toEqual(['戰士: 回氣 (1級)']);
  });
});
