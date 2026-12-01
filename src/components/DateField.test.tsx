import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { brToIso, DateField, formatDateInput, isoToBr } from './DateField';

describe('DateField helpers', () => {
  it('formata e converte datas no formato brasileiro', () => {
    expect(formatDateInput('15072026')).toBe('15/07/2026');
    expect(formatDateInput('1507')).toBe('15/07');
    expect(isoToBr('2026-07-15')).toBe('15/07/2026');
    expect(brToIso('15/07/2026')).toBe('2026-07-15');
    expect(brToIso('31/02/2026')).toBeNull();
  });
});

describe('DateField component', () => {
  it('permite digitar diretamente dd/mm/aaaa sem abrir o calendário', () => {
    const onChange = vi.fn();
    render(<DateField label="Ida" value="" onChange={onChange} />);

    const input = screen.getByLabelText('Ida');
    fireEvent.change(input, { target: { value: '15072026' } });

    expect((input as HTMLInputElement).value).toBe('15/07/2026');
    expect(onChange).toHaveBeenCalledWith('2026-07-15');
    expect(screen.queryByRole('dialog', { name: /Calendário de Ida/i })).toBeNull();
  });

  it('abre o calendário ao clicar no ícone e seleciona um dia', () => {
    const onChange = vi.fn();
    render(<DateField label="Ida" value="2026-07-10" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: /Abrir calendário de Ida/i }));
    expect(screen.getByRole('dialog', { name: /Calendário de Ida/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '18 de Julho de 2026' }));
    expect(onChange).toHaveBeenCalledWith('2026-07-18');
    expect(screen.queryByRole('dialog', { name: /Calendário de Ida/i })).toBeNull();
  });
});
