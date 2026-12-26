import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AutoLearnModal } from '../../components/AutoLearnModal';
import type { AutoLearnReport } from '../../services/autoLearn';

const item = (id: string, name: string, maxUses = 0) => ({ id, name, tag: '戰士 1級', description: `${name}的說明`, maxUses });
const report: AutoLearnReport = {
  title: '法師 5 → 戰士 5',
  learned: [item('a', '回氣', 3)],
  extras: [item('b', '豁免熟練')],
  updated: [{ name: '狂暴', from: 2, to: 3 }],
  removable: [item('c', '奧術回想'), item('d', '學者')],
  failed: [],
};

describe('AutoLearnModal', () => {
  it('列出學到的能力與次數，熟練與表格收合，點名稱看說明', () => {
    render(<AutoLearnModal state={{ report }} onClose={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByText('法師 5 → 戰士 5')).toBeInTheDocument();
    expect(screen.getByText('×3')).toBeInTheDocument();
    expect(screen.getByText('2 → 3')).toBeInTheDocument();
    expect(screen.queryByText('豁免熟練')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText(/熟練與表格 1 項/));
    expect(screen.getByText('豁免熟練')).toBeInTheDocument();
    fireEvent.click(screen.getByText('回氣'));
    expect(screen.getByText('回氣的說明')).toBeInTheDocument();
  });

  it('不符合的能力預設勾選，取消勾選的保留', () => {
    const onRemove = vi.fn();
    render(<AutoLearnModal state={{ report }} onClose={vi.fn()} onRemove={onRemove} />);
    expect(screen.getByRole('checkbox', { name: /奧術回想/ })).toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: /學者/ }));
    fireEvent.click(screen.getByRole('button', { name: '移除勾選的項目並完成' }));
    expect(onRemove).toHaveBeenCalledWith(['c']);
  });

  it('保留舊能力就只關閉', () => {
    const onClose = vi.fn();
    const onRemove = vi.fn();
    render(<AutoLearnModal state={{ report }} onClose={onClose} onRemove={onRemove} />);
    fireEvent.click(screen.getByRole('button', { name: '保留舊能力，直接完成' }));
    expect(onClose).toHaveBeenCalled();
    expect(onRemove).not.toHaveBeenCalled();
  });

  it('學習中與失敗的狀態', () => {
    const { rerender } = render(<AutoLearnModal state={{ working: true }} onClose={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByText('正在學習能力…')).toBeInTheDocument();
    rerender(<AutoLearnModal state={{ error: '讀取失敗' }} onClose={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByText('讀取失敗')).toBeInTheDocument();
  });
});
