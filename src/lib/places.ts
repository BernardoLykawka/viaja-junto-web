import type { Place } from './types';

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Texto da sugestão do catálogo: "Rio de Janeiro, Brasil". */
export const placeLabel = (p: Place) => `${p.name}, ${p.country}`;

/** Acha o destino do catálogo que a pessoa escolheu ou digitou ("rio de janeiro", "Rio de Janeiro, Brasil", "Tóquio"). */
export function matchPlace(places: Place[], text: string): Place | null {
  const t = norm(text);
  if (!t) return null;
  return places.find((p) => norm(placeLabel(p)) === t || norm(p.name) === t || (!!p.city && norm(p.city) === t)) ?? null;
}

/** Filtra destinos para o autocomplete, sem acento/maiúsculas, priorizando quem começa com o texto digitado. */
export function filterPlaces(places: Place[], query: string, limit = 6): Place[] {
  const q = norm(query);
  if (!q) return places.slice(0, limit);
  const starts: Place[] = [];
  const contains: Place[] = [];
  for (const p of places) {
    const name = norm(p.name);
    const country = norm(p.country);
    const city = p.city ? norm(p.city) : '';
    const full = norm(placeLabel(p));
    if (name.startsWith(q) || city.startsWith(q) || country.startsWith(q)) {
      starts.push(p);
    } else if (full.includes(q) || city.includes(q)) {
      contains.push(p);
    }
  }
  return [...starts, ...contains].slice(0, limit);
}
