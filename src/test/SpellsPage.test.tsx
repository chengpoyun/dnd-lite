import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SpellsPage } from '../../components/SpellsPage';
import * as spellService from '../../services/spellService';
import type { CharacterSpell } from '../../services/spellService';
import type { ClassInfo } from '../../types';

vi.mock('../../services/spellService', async (importOriginal) => {
  const actual = await importOriginal<typeof spellService>();
  return {
    ...actual,
    getCharacterSpells: vi.fn(),
    getPreparedSpellsCount: vi.fn(),
    getPreparedCantripsCount: vi.fn(),
    togglePrepared: vi.fn(),
    setAlwaysPrepared: vi.fn(),
  };
});

const mockGetCharacterSpells = vi.mocked(spellService.getCharacterSpells);
const mockGetPreparedSpellsCount = vi.mocked(spellService.getPreparedSpellsCount);
const mockGetPreparedCantripsCount = vi.mocked(spellService.getPreparedCantripsCount);
const mockTogglePrepared = vi.mocked(spellService.togglePrepared);

const defaultProps = {
  characterId: 'char-1',
  characterClasses: [{ name: '法師', level: 3, hitDie: 'd6', isPrimary: true }] as ClassInfo[],
  intelligenceModifier: 2,
};

const createMockCharacterSpell = (overrides?: Partial<CharacterSpell>): CharacterSpell => ({
  id: 'cs-1',
  character_id: 'char-1',
  is_prepared: false,
  created_at: '',
  name_override: '火球術',
  name_en_override: 'Fireball',
  level_override: 1,
  casting_time_override: '動作',
  school_override: '塑能',
  concentration_override: false,
  ritual_override: false,
  duration_override: '即效',
  range_override: '150尺',
  source_override: 'PHB',
  verbal_override: true,
  somatic_override: true,
  material_override: '',
  description_override: '...',
  ...overrides,
});

describe('SpellsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCharacterSpells.mockResolvedValue([]);
    mockGetPreparedSpellsCount.mockResolvedValue(0);
    mockGetPreparedCantripsCount.mockResolvedValue(0);
  });

  it('載入後顯示「我的法術書」與可準備數量（依智力調整值與施法等級）', async () => {
    render(<SpellsPage {...defaultProps} />);

    await waitFor(() => {
      expect(mockGetCharacterSpells).toHaveBeenCalledWith('char-1');
    });

    await waitFor(() => {
      expect(screen.getByText('我的法術書')).toBeInTheDocument();
    });

    // 智力調整值 2 + 法師等級 3 = maxPrepared 5
    expect(screen.getByText(/法術已準備:/)).toBeInTheDocument();
    expect(screen.getByText(/戲法已準備:/)).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('無法術時顯示空狀態與「學習第一個法術」按鈕', async () => {
    render(<SpellsPage {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('還沒有學習任何法術')).toBeInTheDocument();
    });
    expect(screen.getByText('學習第一個法術')).toBeInTheDocument();
    expect(screen.getByText('+ 學習新法術')).toBeInTheDocument();
  });

  it('點「學習第一個法術」會打開學習法術 modal', async () => {
    render(<SpellsPage {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('學習第一個法術')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('學習第一個法術'));

    await waitFor(() => {
      expect(screen.getByText('學習法術')).toBeInTheDocument();
    });
  });

  it('點「+ 學習新法術」會打開學習法術 modal', async () => {
    render(<SpellsPage {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('+ 學習新法術')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('+ 學習新法術'));

    await waitFor(() => {
      expect(screen.getByText('學習法術')).toBeInTheDocument();
    });
  });

  it('有法術時按環位分組顯示，點法術卡打開詳情 modal', async () => {
    const spell = createMockCharacterSpell();
    mockGetCharacterSpells.mockResolvedValue([spell]);

    render(<SpellsPage {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('火球術')).toBeInTheDocument();
    });

    expect(screen.getByText(/1環/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('火球術'));

    await waitFor(() => {
      expect(screen.getByText('編輯')).toBeInTheDocument();
      expect(screen.getByText('遺忘')).toBeInTheDocument();
    });
  });

  it('已達可準備上限時點準備會打開超出上限警告 modal', async () => {
    const spell = createMockCharacterSpell({ id: 'cs-1', is_prepared: false, level_override: 1 });
    mockGetCharacterSpells.mockResolvedValue([spell]);
    mockGetPreparedSpellsCount.mockResolvedValue(1);
    mockGetPreparedCantripsCount.mockResolvedValue(0);

    render(
      <SpellsPage
        {...defaultProps}
        intelligenceModifier={0}
        characterClasses={[{ name: '法師', level: 1, hitDie: 'd6', isPrimary: true }]}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('火球術')).toBeInTheDocument();
    });

    const card = screen.getByText('火球術').closest('.rounded-xl');
    const prepareButton = card?.querySelector('button');
    expect(prepareButton).toBeTruthy();
    fireEvent.click(prepareButton!);

    await waitFor(() => {
      expect(screen.getByText('準備法術數量超過上限')).toBeInTheDocument();
      expect(screen.getByText('已達到可準備法術數量上限，確定要準備此法術嗎？')).toBeInTheDocument();
    });
  });

  it('超出上限警告 modal 點取消會關閉', async () => {
    const spell = createMockCharacterSpell({ is_prepared: false, level_override: 1 });
    mockGetCharacterSpells.mockResolvedValue([spell]);
    mockGetPreparedSpellsCount.mockResolvedValue(1);
    mockGetPreparedCantripsCount.mockResolvedValue(0);

    render(
      <SpellsPage
        {...defaultProps}
        intelligenceModifier={0}
        characterClasses={[{ name: '法師', level: 1, hitDie: 'd6', isPrimary: true }]}
      />
    );

    await waitFor(() => expect(screen.getByText('火球術')).toBeInTheDocument());

    const card = screen.getByText('火球術').closest('.rounded-xl');
    fireEvent.click(card!.querySelector('button')!);

    await waitFor(() => expect(screen.getByText('準備法術數量超過上限')).toBeInTheDocument());

    fireEvent.click(screen.getByText('取消'));

    await waitFor(() => {
      expect(screen.queryByText('已達到可準備法術數量上限，確定要準備此法術嗎？')).not.toBeInTheDocument();
    });
  });

  it('超出上限警告 modal 點確定會呼叫 togglePrepared 並關閉', async () => {
    mockTogglePrepared.mockResolvedValue(undefined);
    const spell = createMockCharacterSpell({ is_prepared: false, level_override: 1 });
    mockGetCharacterSpells.mockResolvedValue([spell]);
    mockGetPreparedSpellsCount.mockResolvedValue(1);
    mockGetPreparedCantripsCount.mockResolvedValue(0);

    render(
      <SpellsPage
        {...defaultProps}
        intelligenceModifier={0}
        characterClasses={[{ name: '法師', level: 1, hitDie: 'd6', isPrimary: true }]}
      />
    );

    await waitFor(() => expect(screen.getByText('火球術')).toBeInTheDocument());

    const card = screen.getByText('火球術').closest('.rounded-xl');
    fireEvent.click(card!.querySelector('button')!);

    await waitFor(() => expect(screen.getByText('確定')).toBeInTheDocument());

    fireEvent.click(screen.getByText('確定'));

    await waitFor(() => {
      expect(mockTogglePrepared).toHaveBeenCalledWith('cs-1', true);
    });
  });
});

describe("SpellsPage - 永遠準備", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetPreparedSpellsCount.mockResolvedValue(0);
    mockGetPreparedCantripsCount.mockResolvedValue(0);
  });

  it("永遠準備的法術顯示鎖頭（不可切換準備），頂部另計 +1", async () => {
    mockGetCharacterSpells.mockResolvedValue([createMockCharacterSpell({ is_always_prepared: true })]);
    render(<SpellsPage {...defaultProps} />);

    const lock = await screen.findByRole("img", { name: "永遠準備" });
    fireEvent.click(lock);
    expect(mockTogglePrepared).not.toHaveBeenCalled();
    expect(screen.getByText("永遠準備 +1")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "切換準備狀態" })).not.toBeInTheDocument();
  });

  it("在詳情彈窗開啟永遠準備：寫入後列表與彈窗同步更新", async () => {
    mockGetCharacterSpells.mockResolvedValue([createMockCharacterSpell({ is_prepared: true })]);
    render(<SpellsPage {...defaultProps} />);

    fireEvent.click(await screen.findByText("火球術"));
    const toggle = screen.getByRole("switch", { name: /永遠準備/ });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    fireEvent.click(toggle);

    await waitFor(() => expect(spellService.setAlwaysPrepared).toHaveBeenCalledWith("cs-1", true));
    await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "true"));
    expect(screen.getByText("永遠準備 +1")).toBeInTheDocument();
  });

  it("關掉永遠準備後回到未準備", async () => {
    mockGetCharacterSpells.mockResolvedValue([createMockCharacterSpell({ is_always_prepared: true })]);
    render(<SpellsPage {...defaultProps} />);

    fireEvent.click(await screen.findByText("火球術"));
    fireEvent.click(screen.getByRole("switch", { name: /永遠準備/ }));

    await waitFor(() => expect(spellService.setAlwaysPrepared).toHaveBeenCalledWith("cs-1", false));
    expect(await screen.findByRole("button", { name: "切換準備狀態" })).toBeInTheDocument();
    expect(screen.queryByText(/永遠準備 \+/)).not.toBeInTheDocument();
  });
});
