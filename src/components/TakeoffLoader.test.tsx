import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TakeoffLoader } from './TakeoffLoader';

HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.setAttribute('open', ''); };
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.removeAttribute('open'); };

describe('TakeoffLoader', () => {
  it('mostra a decolagem com o nome da viagem e some quando fecha', () => {
    const { rerender } = render(<TakeoffLoader open title="Preparando Férias em Lisboa" subtitle="Destino: Lisboa" />);
    const dialog = screen.getByRole('dialog', { name: 'Preparando Férias em Lisboa' });
    expect(dialog.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByText('Destino: Lisboa')).toBeTruthy();
    expect(dialog.querySelector('svg.takeoff-art')).toBeTruthy();

    rerender(<TakeoffLoader open={false} title="Preparando Férias em Lisboa" />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
