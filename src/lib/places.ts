import { countryNamePt, toAlpha3 } from './countries';
import type { Place } from './types';

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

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

export interface PlaceSuggestion {
  key: string;
  name: string;
  subtitle: string;
  label: string;
  countryName: string;
  countryCode: string | null;
  photoUrl: string | null;
  catalogPlace?: Place;
}

interface PhotonFeature {
  properties?: {
    osm_id?: number;
    osm_value?: string;
    name?: string;
    state?: string;
    country?: string;
    countrycode?: string;
  };
}

const photonCache = new Map<string, PlaceSuggestion[]>();

/** Converte a resposta GeoJSON do Photon (OpenStreetMap) em sugestões de cidades em português, sem duplicatas. */
export function parsePhotonCities(features: PhotonFeature[], limit = 5): PlaceSuggestion[] {
  const seen = new Set<string>();
  const out: PlaceSuggestion[] = [];
  for (const f of features) {
    const props = f.properties;
    const name = props?.name?.trim();
    if (!name) continue;
    const alpha3 = toAlpha3(props?.countrycode ?? null, props?.country ?? null);
    const country = alpha3 ? countryNamePt(alpha3) : (props?.country?.trim() || '');
    if (!country) continue;

    const dedupe = `${norm(name)}::${norm(country)}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);

    const state = props?.state?.trim();
    const subtitle = state && norm(state) !== norm(name) && norm(state) !== norm(country)
      ? `${state}, ${country}`
      : country;

    out.push({
      key: `photon-${props?.osm_id ?? dedupe}`,
      name,
      subtitle,
      label: `${name}, ${country}`,
      countryName: country,
      countryCode: alpha3,
      photoUrl: null,
    });
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Busca cidades online via Photon (OpenStreetMap) — gratuito e sem chave de API.
 * Usa cache em memória e falha silenciosamente caso o serviço esteja indisponível.
 */
export async function searchOnlineCities(query: string, signal?: AbortSignal, limit = 5): Promise<PlaceSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const cacheKey = norm(q);
  const cached = photonCache.get(cacheKey);
  if (cached) return cached;

  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=${limit + 3}&layer=city`;
    const res = await fetch(url, { signal });
    if (!res.ok) return [];
    const data = (await res.json()) as { features?: PhotonFeature[] };
    const parsed = parsePhotonCities(data.features ?? [], limit);
    photonCache.set(cacheKey, parsed);
    return parsed;
  } catch {
    return [];
  }
}

/** Mescla resultados do catálogo (prioridade, com foto) + sugestões online sem repetir cidades. */
export function mergePlaceSuggestions(catalog: Place[], online: PlaceSuggestion[], limit = 6): PlaceSuggestion[] {
  const seen = new Set<string>();
  const out: PlaceSuggestion[] = [];
  for (const p of catalog) {
    const key = `${norm(p.name)}::${norm(p.country)}`;
    seen.add(key);
    out.push({
      key: `cat-${p.id}`,
      name: p.name,
      subtitle: p.country,
      label: placeLabel(p),
      countryName: p.country,
      countryCode: toAlpha3(p.isoCode, p.country),
      photoUrl: p.photoUrl,
      catalogPlace: p,
    });
  }
  for (const o of online) {
    const countryPart = o.label.split(',').slice(1).join(',').trim();
    const key = `${norm(o.name)}::${norm(countryPart)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(o);
    if (out.length >= limit) break;
  }
  return out.slice(0, limit);
}
