import { describe, expect, it } from 'vitest';
import { filterPlaces, matchPlace, mergePlaceSuggestions, parsePhotonCities, placeLabel } from './places';
import type { Place } from './types';

const place = (id: number, name: string, city: string | null, country: string): Place => ({
  id, name, city, country, isoCode: null, description: null, category: null, photoUrl: null, averageRating: null, reviewCount: 0,
});
const places = [
  place(2, 'Rio de Janeiro', 'Rio de Janeiro', 'Brasil'),
  place(3, 'Tóquio', 'Tóquio', 'Japão'),
  place(4, 'Bariloche', 'San Carlos de Bariloche', 'Argentina'),
];

describe('matchPlace', () => {
  it('acha pela sugestão escolhida, pelo nome ou pela cidade', () => {
    expect(matchPlace(places, placeLabel(places[0]!))?.id).toBe(2);
    expect(matchPlace(places, 'rio de janeiro')?.id).toBe(2);
    expect(matchPlace(places, 'San Carlos de Bariloche')?.id).toBe(4);
  });

  it('não acha texto livre que não está no catálogo', () => {
    expect(matchPlace(places, 'Lisboa')).toBeNull();
    expect(matchPlace(places, '  ')).toBeNull();
  });
});

describe('filterPlaces', () => {
  it('filtra por cidade ou país ignorando acentos e maiúsculas', () => {
    expect(filterPlaces(places, 'toq').map((p) => p.id)).toEqual([3]);
    expect(filterPlaces(places, 'arg').map((p) => p.id)).toEqual([4]);
    expect(filterPlaces(places, 'carlo').map((p) => p.id)).toEqual([4]);
  });

  it('retorna todas até o limite quando a busca está vazia', () => {
    expect(filterPlaces(places, '', 2).map((p) => p.id)).toEqual([2, 3]);
  });
});

describe('Photon online suggestions', () => {
  it('traduz países, inclui estado quando relevante e evita duplicatas com o catálogo', () => {
    const parsed = parsePhotonCities([
      { properties: { osm_id: 1, name: 'Rio de Janeiro', state: 'Rio de Janeiro', country: 'Brasil', countrycode: 'BR' } },
      { properties: { osm_id: 2, name: 'Gramado', state: 'Rio Grande do Sul', country: 'Brasil', countrycode: 'BR' } },
      { properties: { osm_id: 3, name: 'Gramado', state: 'Rio Grande do Sul', country: 'Brasil', countrycode: 'BR' } },
      { properties: { osm_id: 4, name: 'Lisboa', country: 'Portugal', countrycode: 'PT' } },
    ]);
    expect(parsed.map((p) => `${p.name} (${p.subtitle})`)).toEqual([
      'Rio de Janeiro (Brasil)',
      'Gramado (Rio Grande do Sul, Brasil)',
      'Lisboa (Portugal)',
    ]);

    const merged = mergePlaceSuggestions([places[0]!], parsed);
    expect(merged.map((m) => m.name)).toEqual(['Rio de Janeiro', 'Gramado', 'Lisboa']);
    expect(merged[0]?.catalogPlace?.id).toBe(2);
  });
});

import { sizedPhoto } from '../components/FadeImg';

describe('sizedPhoto', () => {
  it('pede ao Unsplash uma versão menor e deixa outras origens como estão', () => {
    const u = new URL(sizedPhoto('https://images.unsplash.com/photo-123', 800)!);
    expect(u.searchParams.get('w')).toBe('800');
    expect(u.searchParams.get('auto')).toBe('format');
    expect(sizedPhoto('https://upload.wikimedia.org/x/960px-a.jpg')).toBe('https://upload.wikimedia.org/x/960px-a.jpg');
    expect(sizedPhoto('https://images.unsplash.com/photo-1?w=300')).toBe('https://images.unsplash.com/photo-1?w=300');
  });
});

import { duration, endTime } from './format';

describe('duração da atividade', () => {
  it('formata minutos e calcula o término', () => {
    expect(duration(90)).toBe('1 h 30 min');
    expect(duration(120)).toBe('2 h');
    expect(duration(45)).toBe('45 min');
    expect(duration(null)).toBeNull();
    expect(endTime('09:00', 150)).toBe('11:30');
    expect(endTime('23:30', 90)).toBe('01:00');
  });
});
