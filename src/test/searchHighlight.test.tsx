/**
 * 搜尋關鍵字標色：筆記內頁（文字框底層）與物品／能力詳情彈窗（Markdown）。
 * 只有帶著搜尋字時才標，比對規則與 matchesSearch 一致（去頭尾空白、不分大小寫）。
 */
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { splitByQuery } from '../../utils/highlight';
import NotesPage from '../../components/NotesPage';
import ItemDetailModal from '../../components/ItemDetailModal';
import AbilityDetailModal from '../../components/AbilityDetailModal';
import * as NoteService from '../../services/noteService';

vi.mock('../../services/noteService');

const marks = () => Array.from(document.querySelectorAll('mark')).map((m) => m.textContent);

describe('splitByQuery', () => {
  it('切出所有符合的片段，保留原本大小寫', () => {
    expect(splitByQuery('Fire 與 fire', ' FIRE ')).toEqual([
      { text: 'Fire', match: true },
      { text: ' 與 ', match: false },
      { text: 'fire', match: true },
    ]);
  });

  it('沒有搜尋字時整段不標', () => {
    expect(splitByQuery('abc', '  ')).toEqual([{ text: 'abc', match: false }]);
  });

  it('搜尋字含正規表示式符號時照字面比對', () => {
    expect(splitByQuery('傷害(+1)', '(+1)')).toEqual([
      { text: '傷害', match: false },
      { text: '(+1)', match: true },
    ]);
  });
});

describe('筆記內頁', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(NoteService.getNotes).mockResolvedValue({
      success: true,
      notes: [{ id: '1', character_id: 'c', title: '冒險', content: '抵達村莊\n進入龍穴', created_at: '', updated_at: '' }],
    });
    vi.mocked(NoteService.updateNote).mockResolvedValue({ success: true });
  });

  const open = async (query: string) => {
    render(<NotesPage characterId="c" />);
    const search = await screen.findByPlaceholderText('搜尋筆記...');
    fireEvent.change(search, { target: { value: query } });
    fireEvent.click(screen.getByText('冒險'));
    return screen.getByLabelText('內容') as HTMLTextAreaElement;
  };

  it('帶著搜尋字進入時標出關鍵字，文字框仍可編輯，標色跟著內容更新', async () => {
    const textarea = await open('龍');
    expect(marks()).toEqual(['龍']);
    fireEvent.change(textarea, { target: { value: '龍與龍' } });
    expect(textarea.value).toBe('龍與龍');
    expect(marks()).toEqual(['龍', '龍']);
    fireEvent.blur(textarea);
    expect(NoteService.updateNote).toHaveBeenCalledWith('1', { title: '冒險', content: '龍與龍' });
  });

  it('沒有搜尋字時不標', async () => {
    await open('');
    expect(marks()).toEqual([]);
  });
});

describe('詳情彈窗', () => {
  const description = '火焰傷害\n\n- **火焰**抗性';
  const noop = vi.fn();
  const item = {
    id: 'i', character_id: 'c', item_id: null, quantity: 1, is_magic: false,
    name_override: '火焰瓶', description_override: description, category_override: '雜項',
    created_at: '', updated_at: '', item: null,
  } as never;
  const ability = {
    id: 'a', character_id: 'c', current_uses: 0, max_uses: 0, name_override: '火焰親和',
    description_override: description, source_override: '其他', recovery_type_override: '常駐',
  } as never;

  it('物品：名稱與描述（含清單、粗體內）都標出', () => {
    render(<ItemDetailModal isOpen onClose={noop} onEdit={noop} onDelete={noop} characterItem={item} highlight="火焰" />);
    expect(marks()).toEqual(['火焰', '火焰', '火焰']);
    expect(screen.getByRole('listitem').textContent).toBe('火焰抗性');
  });

  it('能力：名稱與描述都標出', () => {
    render(<AbilityDetailModal isOpen onClose={noop} onEdit={noop} onDelete={noop} onUse={noop} characterAbility={ability} highlight="火焰" />);
    expect(marks()).toEqual(['火焰', '火焰', '火焰']);
  });

  it('沒有搜尋字時不標', () => {
    render(<ItemDetailModal isOpen onClose={noop} onEdit={noop} onDelete={noop} characterItem={item} />);
    expect(marks()).toEqual([]);
  });
});
