import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { CharacterStats } from '../../types';
import * as AbilityService from '../../services/abilityService';
import { applyAutoLearn, suggestMaxUses } from '../../services/autoLearn';
import abilities from '../../data/abilities.json';
import type { AbilityDef } from '../../types/ability';

vi.mock('../../services/abilityService', () => ({
  getCharacterAbilities: vi.fn(),
  createCharacterAbility: vi.fn(),
  updateCharacterAbility: vi.fn(),
}));

const stats = (level: number): CharacterStats =>
  ({
    class: '野蠻人',
    level,
    classes: [{ name: '野蠻人', level, isPrimary: true, hitDie: 'd12' }],
    abilityScores: { str: 16, dex: 14, con: 14, int: 10, wis: 10, cha: 10 },
  }) as unknown as CharacterStats;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(AbilityService.getCharacterAbilities).mockResolvedValue([
    { id: 'rage', name_override: '野蠻人: 狂暴 (1級)', max_uses: 2, current_uses: 2 },
  ] as never);
  vi.mocked(AbilityService.createCharacterAbility).mockResolvedValue({ success: true });
});

describe('applyAutoLearn', () => {
  it('職業與等級沒變就什麼都不做', async () => {
    expect(await applyAutoLearn('c1', stats(2), stats(2))).toBeNull();
    expect(AbilityService.getCharacterAbilities).not.toHaveBeenCalled();
  });

  it('寫入新能力並更新次數；熟練與表格先寫、低等級最後寫（列表新的在前）', async () => {
    const report = (await applyAutoLearn('c1', stats(2), stats(3)))!;
    const created = vi.mocked(AbilityService.createCharacterAbility).mock.calls.map(([, data]) => data.name);
    expect(created.at(-1)).toContain('(1級)');
    expect(created[0]).not.toMatch(/級\)$/);
    expect(AbilityService.updateCharacterAbility).toHaveBeenCalledWith('rage', { max_uses: 3, current_uses: 3 });
    expect(report.title).toBe('野蠻人 2 → 野蠻人 3');
    expect(report.learned.length).toBeGreaterThan(0);
    expect(report.extras.length).toBeGreaterThan(0);
    expect(report.updated).toEqual([{ name: '狂暴', from: 2, to: 3 }]);
    expect(report.failed).toEqual([]);
  });

  it('寫入失敗的列出來，不中斷其他項目', async () => {
    vi.mocked(AbilityService.createCharacterAbility).mockResolvedValueOnce({ success: false, error: 'x' });
    const report = (await applyAutoLearn('c1', stats(2), stats(3)))!;
    expect(report.failed).toHaveLength(1);
    expect(report.learned.length + report.extras.length).toBeGreaterThan(0);
  });

  it('沒有任何差異時回傳 null', async () => {
    vi.mocked(AbilityService.getCharacterAbilities).mockResolvedValue([] as never);
    const none = { ...stats(1), class: '不存在', classes: [{ name: '不存在', level: 1, isPrimary: true, hitDie: 'd8' }] };
    const none2 = { ...none, level: 2, classes: [{ ...none.classes[0], level: 2 }] };
    expect(await applyAutoLearn('c1', none as never, none2 as never)).toBeNull();
  });
});

describe('suggestMaxUses（手動學習時帶入的次數）', () => {
  const def = (name: string) => (abilities as AbilityDef[]).find((a) => a.name === name)!;

  it('依角色在該職業的等級與屬性算', () => {
    expect(suggestMaxUses(def('野蠻人: 狂暴 (1級)'), stats(6))).toBe(4);
  });

  it('角色沒有該職業時，需要職業等級的算不出來就給 1', () => {
    expect(suggestMaxUses(def('戰士: 回氣 (1級)'), stats(6))).toBe(1);
    expect(suggestMaxUses(def('聖騎士: 聖療 (1級)'), stats(6))).toBe(1);
  });

  it('沒有次數資料的照舊：常駐 0、其他 1', () => {
    expect(suggestMaxUses({ ...def('野蠻人: 狂暴 (1級)'), uses: undefined }, stats(6))).toBe(1);
    expect(suggestMaxUses(def('戰士: 回氣次數表'), stats(6))).toBe(0);
  });
});
