import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AddPersonalSpellModal } from '../../components/AddPersonalSpellModal';

describe('AddPersonalSpellModal - 法術來源', () => {
  it('來源下拉選單可選 WOW', () => {
    render(<AddPersonalSpellModal isOpen onClose={vi.fn()} onSubmit={vi.fn()} />);
    expect(screen.getByRole('option', { name: 'WOW' })).toBeInTheDocument();
  });
});
