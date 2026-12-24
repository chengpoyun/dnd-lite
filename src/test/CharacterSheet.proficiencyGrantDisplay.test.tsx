import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CharacterSheet } from '../../components/CharacterSheet';
import type { CharacterStats } from '../../types';

/**
 * 能力/物品賦予的豁免／技能熟練，與角色自己的熟練是同一件事：
 * - 角色頁亮燈、詳細彈窗預選都用「兩者取高」的等級，熟練加值只算一次
 * - 低於賦予等級的選項不可點
 * - 儲存時不把賦予的熟練寫成角色自己的（移除能力後自動恢復）
 */

const mockStatsWithSaveGrant: CharacterStats = {
  name: '測試角色',
  class: '法師',
  level: 5,
  exp: 0,
  hp: { current: 30, max: 30, temp: 0 },
  hitDice: { current: 5, total: 5, die: 'd6' },
  ac: 14,
  initiative: 1,
  speed: 30,
  abilityScores: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  proficiencies: {},
  savingProficiencies: [],
  downtime: 0,
  renown: { used: 0, total: 0 },
  attacks: [],
  currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
  customRecords: [],
  extraData: {
    abilityBonuses: {},
    modifierBonuses: {},
    statBonusSources: [
      { id: 'a1', type: 'ability', name: '適應力（體質）', savingThrowProficiency: ['con'] },
    ],
  },
} as unknown as CharacterStats;

const mockStatsWithSkillGrant: CharacterStats = {
  ...mockStatsWithSaveGrant,
  extraData: {
    abilityBonuses: {},
    modifierBonuses: {},
    statBonusSources: [
      { id: 'a1', type: 'ability', name: '運動大師', skillProficiency: { '運動': 2 } },
    ],
  },
} as unknown as CharacterStats;

const defaultProps = {
  setStats: vi.fn(),
  onSaveCurrencyAndExp: vi.fn().mockResolvedValue(true),
  onSaveExtraData: vi.fn().mockResolvedValue(true),
  onSaveCharacterBasicInfo: vi.fn().mockResolvedValue(true),
  onSaveAbilityScores: vi.fn().mockResolvedValue(true),
  onSaveSavingThrowProficiencies: vi.fn().mockResolvedValue(true),
  onSaveSkillProficiency: vi.fn().mockResolvedValue(true),
};

describe('豁免詳細彈窗 - 能力/物品賦予的熟練', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const openSave = async (stats: CharacterStats) => {
    render(<CharacterSheet {...defaultProps} stats={stats} />);
    fireEvent.click(screen.getByText('體質'));
    await waitFor(() => expect(screen.getByText('最終豁免')).toBeInTheDocument());
  };
  const finalSaveText = () => (screen.getByText('最終豁免').closest('div') as HTMLElement).textContent;

  it('自動選在「熟練」，「無」不可點', async () => {
    await openSave(mockStatsWithSaveGrant);
    expect(screen.getByRole('button', { name: '熟練' }).className).toContain('bg-slate-800');
    expect(screen.getByRole('button', { name: '無' })).toBeDisabled();
  });

  it('再點「熟練」不會重複加值', async () => {
    await openSave(mockStatsWithSaveGrant);
    fireEvent.click(screen.getByRole('button', { name: '熟練' }));
    expect(finalSaveText()).toContain('+3');
  });

  it('按「重置」後仍維持熟練', async () => {
    await openSave(mockStatsWithSaveGrant);
    fireEvent.click(screen.getByRole('button', { name: '重置' }));
    expect(finalSaveText()).toContain('+3');
  });

  it('儲存時不把賦予的熟練寫成角色自己的', async () => {
    await openSave(mockStatsWithSaveGrant);
    fireEvent.click(screen.getByRole('button', { name: '儲存' }));
    await waitFor(() => expect(defaultProps.onSaveSavingThrowProficiencies).toHaveBeenCalledWith([]));
  });

  it('角色自己原本就熟練時，儲存後保留', async () => {
    await openSave({ ...mockStatsWithSaveGrant, savingProficiencies: ['con'] });
    fireEvent.click(screen.getByRole('button', { name: '儲存' }));
    await waitFor(() => expect(defaultProps.onSaveSavingThrowProficiencies).toHaveBeenCalledWith(['con']));
  });

  it('「最終豁免」應包含熟練加值（不是 +0）', async () => {
    render(<CharacterSheet {...defaultProps} stats={mockStatsWithSaveGrant} />);
    fireEvent.click(screen.getByText('體質'));
    await waitFor(() => expect(screen.getByText('最終豁免')).toBeInTheDocument());

    const row = screen.getByText('最終豁免').closest('div') as HTMLElement;
    expect(row.textContent).toContain('+3'); // mod 0 + profBonus(lvl5)=3
  });

  it('加值來源列表應列出賦予熟練的能力名稱', async () => {
    render(<CharacterSheet {...defaultProps} stats={mockStatsWithSaveGrant} />);
    fireEvent.click(screen.getByText('體質'));
    await waitFor(() => expect(screen.getByText('最終豁免')).toBeInTheDocument());

    expect(screen.getByText(/適應力（體質）/)).toBeInTheDocument();
  });
});

describe('技能詳細彈窗 - 能力/物品賦予的熟練/專精', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('最終技能加值應包含專精加值（不是 +0）', async () => {
    render(<CharacterSheet {...defaultProps} stats={mockStatsWithSkillGrant} />);
    fireEvent.click(screen.getByText('運動'));
    await waitFor(() => expect(screen.getByText('最終總計')).toBeInTheDocument());

    // str mod 0（own 未熟練）+ 來源賦予專精(2) * profBonus(lvl5=3) = 6
    const row = screen.getByText('最終總計').closest('div') as HTMLElement;
    expect(row.textContent).toContain('+6');
  });

  it('加值來源列表應列出賦予專精的能力名稱', async () => {
    render(<CharacterSheet {...defaultProps} stats={mockStatsWithSkillGrant} />);
    fireEvent.click(screen.getByText('運動'));
    await waitFor(() => {
      expect(screen.getByText(/運動大師/)).toBeInTheDocument();
    });
  });
});

describe('技能熟練 - 能力賦予與角色自己的是同一件事', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const withGrant = (level: 1 | 2, own: Record<string, number> = {}, extra: Record<string, unknown> = {}) =>
    ({
      ...mockStatsWithSaveGrant,
      proficiencies: own,
      extraData: {
        statBonusSources: [{ id: 'a1', type: 'ability', name: '運動高手', skillProficiency: { '運動': level } }],
        ...extra,
      },
    }) as unknown as CharacterStats;

  const openSkill = async (stats: CharacterStats) => {
    render(<CharacterSheet {...defaultProps} stats={stats} />);
    fireEvent.click(screen.getByText('運動'));
    await waitFor(() => expect(screen.getByText('最終總計')).toBeInTheDocument());
  };
  const option = (name: string) => screen.getByRole('button', { name });
  const finalText = () => (screen.getByText('最終總計').closest('div') as HTMLElement).textContent;
  const save = () => fireEvent.click(option('儲存'));

  it('角色頁的技能列顯示為熟練', () => {
    render(<CharacterSheet {...defaultProps} stats={withGrant(1)} />);
    expect(screen.getByText('運動').className).toContain('text-amber-400');
  });

  it('彈窗自動選在「熟練」，「無」不可點', async () => {
    await openSkill(withGrant(1));
    expect(option('熟練').className).toContain('bg-slate-800');
    expect(option('無')).toBeDisabled();
  });

  it('再點「熟練」不會重複加值', async () => {
    await openSkill(withGrant(1));
    fireEvent.click(option('熟練'));
    expect(finalText()).toContain('+3');
    expect(finalText()).not.toContain('+6');
  });

  it('手動覆寫基礎值時不另外加熟練（與角色頁一致）', async () => {
    await openSkill(withGrant(1, {}, { skillBasicOverrides: { '運動': 5 } }));
    expect(finalText()).toContain('+5');
  });

  it('沒改熟練就儲存，不寫入角色自己的熟練', async () => {
    await openSkill(withGrant(1));
    save();
    await waitFor(() => expect(defaultProps.onSaveExtraData).toHaveBeenCalled());
    expect(defaultProps.onSaveSkillProficiency).not.toHaveBeenCalled();
  });

  it('提高到「專精」儲存，寫入 2', async () => {
    await openSkill(withGrant(1));
    fireEvent.click(option('專精'));
    save();
    await waitFor(() => expect(defaultProps.onSaveSkillProficiency).toHaveBeenCalledWith('運動', 2));
  });

  it('自己的專精降回賦予的等級，清掉自己的紀錄（寫入 0）', async () => {
    await openSkill(withGrant(1, { '運動': 2 }));
    fireEvent.click(option('熟練'));
    save();
    await waitFor(() => expect(defaultProps.onSaveSkillProficiency).toHaveBeenCalledWith('運動', 0));
  });
});
