import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ConfirmDialog } from './ui';

// O jsdom não implementa showModal/close do <dialog>.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.setAttribute('open', ''); };
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.removeAttribute('open'); };

describe('ConfirmDialog', () => {
  it('só apaga ao confirmar; Cancelar fecha sem apagar', () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(
      <ConfirmDialog open title="Excluir viagem?" confirmLabel="Excluir viagem" onConfirm={onConfirm} onClose={onClose}>
        <p>Paris será apagada.</p>
      </ConfirmDialog>,
    );
    expect(screen.getByText('Paris será apagada.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Excluir viagem' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('mostra o erro da API e trava os botões enquanto apaga', () => {
    render(
      <ConfirmDialog open title="Excluir viagem?" confirmLabel="Excluir viagem" busy error="Não foi possível excluir." onConfirm={() => {}} onClose={() => {}}>
        <p>Paris</p>
      </ConfirmDialog>,
    );
    expect(screen.getByRole('alert').textContent).toContain('Não foi possível excluir.');
    expect((screen.getByRole('button', { name: 'Cancelar' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Aguarde…' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
