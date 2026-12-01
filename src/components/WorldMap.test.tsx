import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WorldMap from './WorldMap';
import type { VisitedCity } from '../lib/travelHistory';

describe('WorldMap', () => {
  it('abre e fecha a barra lateral com as cidades visitadas ao clicar em um país visitado', () => {
    const visited = new Set(['USA']);
    const planned = new Set(['FRA']);
    const cities = new Map<string, VisitedCity[]>([
      [
        'USA',
        [
          { name: 'Nova York', catalogId: 11, photoUrl: null, trips: [{ id: 1, name: 'Férias EUA', startDate: '2025-07-10' }] },
          { name: 'Orlando', catalogId: null, photoUrl: null, trips: [{ id: 1, name: 'Férias EUA', startDate: '2025-07-15' }] },
        ],
      ],
    ]);

    render(
      <MemoryRouter>
        <WorldMap visited={visited} planned={planned} visitedCitiesByCountry={cities} />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('complementary', { name: /Cidades visitadas/i })).toBeNull();

    // Clica no país visitado (Estados Unidos) no mapa SVG
    const usaPath = screen.getByRole('button', { name: /Estados Unidos · ver cidades visitadas/i });
    fireEvent.click(usaPath);

    const drawer = screen.getByRole('complementary', { name: /Cidades visitadas em Estados Unidos/i });
    expect(drawer).toBeTruthy();
    expect(screen.getByText('Nova York')).toBeTruthy();
    expect(screen.getByText('Orlando')).toBeTruthy();
    expect(screen.getAllByText(/Férias EUA · 2025/i).length).toBe(2);

    // Fecha pelo botão fechar
    fireEvent.click(screen.getByRole('button', { name: /Fechar painel de cidades/i }));
    expect(screen.queryByRole('complementary', { name: /Cidades visitadas/i })).toBeNull();
  });
});
