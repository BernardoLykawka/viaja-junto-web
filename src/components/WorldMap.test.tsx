import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import WorldMap from './WorldMap';
import type { VisitedCity } from '../lib/travelHistory';

function renderMap() {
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
  // Sem rede no teste: a busca de coordenadas dos pins falha e o mapa segue sem eles.
  vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <WorldMap visited={visited} planned={planned} visitedCitiesByCountry={cities} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('WorldMap', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('abre a barra lateral do país (bandeira, nome e cidades) ao clicar no país e fecha pelo X', () => {
    const { container } = renderMap();
    expect(screen.queryByRole('dialog')).toBeNull();

    // O país no mapa SVG
    fireEvent.click(container.querySelector('path.country.visited')!);

    const sheet = screen.getByRole('dialog', { name: /Estados Unidos/i });
    expect(sheet.querySelector('img.flag')).toBeTruthy();
    expect(screen.getByText('Nova York')).toBeTruthy();
    expect(screen.getByText('Orlando')).toBeTruthy();
    expect(screen.getAllByText(/Férias EUA · 2025/i).length).toBe(2);
    expect(screen.getByRole('link', { name: 'Nova York' }).getAttribute('href')).toBe('/destinos/11');

    fireEvent.click(screen.getByRole('button', { name: /^Fechar$/i }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('mostra os países visitados como bandeiras com o nome na dica, e a bandeira abre a barra lateral', () => {
    renderMap();
    const list = screen.getByRole('list', { name: 'Países visitados' });
    const flag = list.querySelector('button.flag-button')!;
    expect(flag.getAttribute('data-tip')).toBe('Estados Unidos');
    expect(flag.textContent).toBe('');

    fireEvent.click(flag);
    expect(screen.getByRole('dialog', { name: /Estados Unidos/i })).toBeTruthy();
  });
});
