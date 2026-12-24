import { describe, it, expect } from 'vitest';
import spells from '../../data/spells.json';
import abilities from '../../data/abilities.json';
import { ABILITY_SOURCE_ORDER, RECOVERY_TYPES } from '../../services/abilityService';
import { SKILLS_MAP } from '../../utils/characterConstants';
import { SUBCLASSES_BY_CLASS } from '../../types';

const duplicates = (values: string[]) => [...new Set(values.filter((v, i) => values.indexOf(v) !== i))];

describe('《魔獸世界》目錄資料', () => {
  const wow = spells.filter((s) => s.source === 'WOW');

  it('收錄書上的 69 個法術，欄位完整', () => {
    expect(wow).toHaveLength(69);
    for (const s of wow) {
      expect(s.name && s.nameEn && s.description && s.castingTime && s.duration && s.range, s.name).toBeTruthy();
      expect(['塑能', '惑控', '預言', '咒法', '變化', '防護', '死靈', '幻術'], s.name).toContain(s.school);
    }
  });

  it('法術英文名（唯一鍵）不重複', () => {
    expect(duplicates(spells.map((s) => s.nameEn))).toEqual([]);
  });

  it('能力名稱不重複，來源與恢復類型合法', () => {
    expect(duplicates(abilities.map((a) => a.name))).toEqual([]);
    for (const a of abilities) {
      expect(ABILITY_SOURCE_ORDER, a.name).toContain(a.source);
      expect(RECOVERY_TYPES, a.name).toContain(a.recoveryType);
      expect(a.description, a.name).not.toBe('');
    }
  });

  it('自動加值只用既有的技能名稱，且 affectsStats 與 statBonuses 一致', () => {
    const skills = SKILLS_MAP.map((s) => s.name);
    for (const a of abilities) {
      const bonuses = a.statBonuses as { skillProficiency?: Record<string, number> };
      expect(a.affectsStats, a.name).toBe(Object.keys(bonuses).length > 0);
      for (const key of Object.keys(bonuses.skillProficiency ?? {})) expect(skills, a.name).toContain(key);
    }
    expect(abilities.find((a) => a.name === '節能施法')?.statBonuses).toEqual({ abilityScores: { int: 1 } });
  });

  it('子職選單包含書上的子職', () => {
    expect(SUBCLASSES_BY_CLASS['遊俠']).toContain('惡魔獵人');
    expect(SUBCLASSES_BY_CLASS['武僧']).toContain('神釀武者');
    expect(SUBCLASSES_BY_CLASS['聖騎士']).toContain('神聖之誓');
    expect(SUBCLASSES_BY_CLASS['牧師']).toContain('戒律領域');
    expect(SUBCLASSES_BY_CLASS['野蠻人']).toEqual(expect.arrayContaining(['元素道途', '靈魂守護者道途']));
  });
});
