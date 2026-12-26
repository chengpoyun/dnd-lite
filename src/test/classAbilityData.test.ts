import { describe, it, expect } from 'vitest';
import abilities from '../../data/abilities.json';
import { SUBCLASSES_BY_CLASS } from '../../types';

const byName = (name: string) => abilities.find((a) => a.name === name);

describe('職業能力目錄', () => {
  it('收錄野蠻人的熟練項、特性、表格與子職', () => {
    for (const name of ['野蠻人: 豁免熟練', '野蠻人: 狂暴 (1級)', '野蠻人(2014): 狂暴 (1級)', '野蠻人: 狂暴傷害表', '野蠻人-狂戰士道途: 狂怒 (3級)', '野蠻人(2014)-狂野魔法道途: 狂野魔法表']) {
      expect(byName(name)?.source, name).toBe('職業');
    }
    expect(byName('野蠻人: 豁免熟練')?.statBonuses).toEqual({ savingThrowProficiency: ['str', 'con'] });
  });

  // 每匯入一個職業加一列：[職業, 豁免熟練, 代表性能力]
  it.each([
    ['戰士', ['str', 'con'], '戰士-冠軍: 精通重擊 (3級)'],
    ['奇械師', ['con', 'int'], '奇械師-鍊金術師: 實驗性靈藥 (3級)'],
    ['武僧', ['str', 'dex'], '武僧-散手武者: 散打技巧 (3級)'],
    ['咒術師', ['wis', 'cha'], '咒術師-邪魔之契: 黑暗賜福 (3級)'],
    ['術士', ['con', 'cha'], '術士-巨龍魔術: 龍族體魄 (3級)'],
    ['吟遊詩人', ['dex', 'cha'], '吟遊詩人-知識學院: 語出驚人 (3級)'],
    ['德魯伊', ['int', 'wis'], '德魯伊-月亮結社: 結社形態 (3級)'],
    ['聖騎士', ['wis', 'cha'], '聖騎士-奉獻之誓: 神聖武器 (3級)'],
    ['遊俠', ['str', 'dex'], '遊俠-獵人: 獵殺技藝 (3級)'],
    ['遊蕩者', ['dex', 'int'], '遊蕩者-刺客: 暗殺 (3級)'],
    ['牧師', ['wis', 'cha'], '牧師-生命領域: 生命門徒 (3級)'],
    ['法師', ['int', 'wis'], '法師-預言學派: 預兆 (3級)'],
  ])('收錄%s的熟練項與子職', (cls, saves, sample) => {
    expect(byName(`${cls}: 豁免熟練`)?.statBonuses).toEqual({ savingThrowProficiency: saves });
    expect(byName(sample)?.source).toBe('職業');
  });

  it('子職能力的前綴都是 app 裡有的子職', () => {
    const known = Object.entries(SUBCLASSES_BY_CLASS).flatMap(([c, subs]) => subs.flatMap((s) => [`${c}-${s}`, `${c}(2014)-${s}`]));
    const used = abilities.filter((a) => a.source === '職業').map((a) => a.name.split(': ')[0]).filter((p) => p.includes('-') && p.split(/[-(]/)[0] in SUBCLASSES_BY_CLASS);
    expect(used.filter((p) => !known.includes(p))).toEqual([]);
  });
});
