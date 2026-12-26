import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { LearnAbilityModal } from '../../components/LearnAbilityModal';
import * as AbilityCatalog from '../../services/abilityCatalog';
import type { AbilityDef } from '../../types/ability';
import type { CharacterStats } from '../../types';

vi.mock('../../services/abilityCatalog', async () => {
  const actual = await vi.importActual<typeof import('../../services/abilityCatalog')>(
    '../../services/abilityCatalog'
  );
  return {
    ...actual,
    searchAbilities: vi.fn(),
  };
});

describe('LearnAbilityModal - keyword gating', () => {
  const mockedSearchAbilities = AbilityCatalog.searchAbilities as unknown as ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does not show abilities until keyword entered', async () => {
    const abilities: AbilityDef[] = [
      {
        name: '偷襲',
        nameEn: 'Sneak Attack',
        description: 'desc',
        source: '職業',
        recoveryType: '常駐',
      },
    ];

    mockedSearchAbilities.mockResolvedValue(abilities);

    render(
      <LearnAbilityModal
        isOpen
        onClose={vi.fn()}
        onLearnAbility={vi.fn()}
        onCreateNew={vi.fn()}
        learnedAbilityNames={[]}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('請輸入關鍵字以搜尋能力')).toBeInTheDocument();
    });
    expect(screen.queryByText('偷襲')).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('輸入能力名稱（中文或英文）...'), {
      target: { value: '偷' },
    });

    await waitFor(() => {
      expect(screen.getByText('偷襲')).toBeInTheDocument();
    });
    expect(mockedSearchAbilities).toHaveBeenCalledWith('偷');
  });

  // 回歸測試：目錄裡有「健壯」但學習時搜尋不到
  // 原因為已學過的能力被整個濾掉，使用者以為能力消失了。
  // 期望：仍顯示於搜尋結果，但標記「已學習」且不可點選。
  it('已學習的能力仍會出現在搜尋結果，並標記「已學習」且點擊不進入學習流程', async () => {
    const abilities: AbilityDef[] = [
      {
        name: '健壯',
        nameEn: 'tough',
        description: 'desc',
        source: '專長',
        recoveryType: '常駐',
      },
    ];

    mockedSearchAbilities.mockResolvedValue(abilities);
    const onLearnAbility = vi.fn();

    render(
      <LearnAbilityModal
        isOpen
        onClose={vi.fn()}
        onLearnAbility={onLearnAbility}
        onCreateNew={vi.fn()}
        learnedAbilityNames={['健壯']}
      />
    );

    fireEvent.change(screen.getByPlaceholderText('輸入能力名稱（中文或英文）...'), {
      target: { value: '健壯' },
    });

    // 仍會出現在結果中（不再被整個濾掉）
    await waitFor(() => {
      expect(screen.getByText('健壯')).toBeInTheDocument();
    });
    // 標記「已學習」
    expect(screen.getByText('已學習')).toBeInTheDocument();

    // 點擊不應進入學習確認流程（不會出現「返回」按鈕）
    fireEvent.click(screen.getByText('健壯'));
    expect(screen.queryByText('返回')).not.toBeInTheDocument();
    expect(onLearnAbility).not.toHaveBeenCalled();
  });
});

describe('LearnAbilityModal - 確認畫面', () => {
  it('能力敘述保留原本的換行', async () => {
    vi.mocked(AbilityCatalog.searchAbilities).mockResolvedValue([
      { name: '注法選項', nameEn: '', description: '第一行\n第二行', source: '職業', recoveryType: '常駐' },
    ]);
    render(
      <LearnAbilityModal isOpen onClose={vi.fn()} onLearnAbility={vi.fn()} onCreateNew={vi.fn()} learnedAbilityNames={[]} />
    );
    fireEvent.change(screen.getByPlaceholderText('輸入能力名稱（中文或英文）...'), { target: { value: '注' } });
    fireEvent.click(await screen.findByText('注法選項'));
    expect(screen.getByText(/第一行/)).toHaveClass('whitespace-pre-line');
  });
});

describe('LearnAbilityModal - 自動帶入次數', () => {
  it('選了能力後，最大使用次數依角色等級帶入', async () => {
    vi.mocked(AbilityCatalog.searchAbilities).mockResolvedValue([
      { name: '野蠻人: 狂暴 (1級)', nameEn: 'Rage', description: 'desc', source: '職業', recoveryType: '長休', uses: { byLevel: { '1': 2, '6': 4 } } },
    ]);
    const stats = {
      level: 6,
      classes: [{ name: '野蠻人', level: 6, isPrimary: true, hitDie: 'd12' }],
      abilityScores: { str: 16, dex: 14, con: 14, int: 10, wis: 10, cha: 10 },
    } as unknown as CharacterStats;

    render(
      <LearnAbilityModal isOpen onClose={vi.fn()} onLearnAbility={vi.fn()} onCreateNew={vi.fn()} learnedAbilityNames={[]} stats={stats} />
    );
    fireEvent.change(screen.getByPlaceholderText('輸入能力名稱（中文或英文）...'), { target: { value: '狂' } });
    fireEvent.click(await screen.findByText('野蠻人: 狂暴 (1級)'));

    expect(screen.getByRole('spinbutton')).toHaveValue(4);
  });
});
