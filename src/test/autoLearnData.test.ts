import { describe, it, expect } from 'vitest';
import abilities from '../../data/abilities.json';
import type { AbilityDef } from '../../types/ability';

const list = abilities as AbilityDef[];
const byName = (name: string) => list.find((a) => a.name === name);

describe('職業能力的次數、等級與取代關係', () => {
  it('次數依能力敘述：固定、依等級、屬性調整值、熟練加值、不追蹤', () => {
    expect(byName('野蠻人: 狂暴 (1級)')?.uses).toEqual({ byLevel: { '1': 2, '3': 3, '6': 4, '12': 5, '17': 6 } });
    expect(byName('遊俠: 不知疲倦 (10級)')?.uses).toEqual({ ability: 'wis', min: 1 });
    expect(byName('聖騎士: 聖療 (1級)')?.uses).toEqual({ perLevel: 5 });
    expect(byName('野蠻人(2014)-狂野魔法道途: 魔法察覺 (3級)')?.uses).toEqual({ proficiency: true });
    expect(byName('遊蕩者: 幸運一擊 (20級)')?.uses).toBe(1);
    expect(byName('牧師(2014)-風暴領域: 引導神力：毀滅狂怒 (2級)')?.uses).toBe(0);
    expect(byName('戰士-心靈武士: 靈能力量 (3級)')?.recoveryType).toBe('長休');
  });

  it('沒有在名稱標等級的魔獸能力用 grantedBy 標示，名稱不變', () => {
    expect(byName('死亡騎士-死亡纏繞')?.grantedBy).toEqual({ class: '聖騎士', subclass: '黑鋒之誓', level: 1 });
    expect(byName('死亡騎士-死亡纏繞')?.replaces).toBe('聖騎士: 聖療 (1級)');
    expect(byName('遊蕩劍客-靈活步法')?.grantedBy).toEqual({ class: '遊蕩者', subclass: '遊蕩劍客', level: 3 });
    expect(list.filter((a) => a.grantedBy)).toHaveLength(56);
    expect(byName('薩滿-圖騰')?.grantedBy).toBeUndefined(); // 選用替換，不自動學
    for (const a of list.filter((x) => x.replaces)) expect(byName(a.replaces!), a.name).toBeDefined();
  });
});
