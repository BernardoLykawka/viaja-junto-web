import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { api } from './api';
import { toActivity, toDestination, toPage } from './adapters';
import { toAlpha3 } from './countries';
import { useTrips } from './queries';
import type { Activity, Trip, TripDestination } from './types';

/**
 * O que o usuário já viveu e o que ainda vai viver, a partir das viagens dele:
 * - visitado = está numa viagem com situação "Concluída";
 * - planejado = está numa viagem ainda não concluída.
 * Serve ao mapa-múndi e à regra "só avalia quem foi" (destino ou atividade de viagem concluída).
 */
export interface VisitedCityTrip {
  id: number;
  name: string;
  startDate: string | null;
}

export interface VisitedCity {
  name: string;
  catalogId: number | null;
  photoUrl: string | null;
  trips: VisitedCityTrip[];
}

export interface TravelHistory {
  loading: boolean;
  visitedCountries: Set<string>;
  plannedCountries: Set<string>;
  /** Cidades/destinos visitados agrupados por código ISO alfa-3 do país (ex.: "USA"). */
  visitedCitiesByCountry: Map<string, VisitedCity[]>;
  visitedPlaceIds: Set<number>;
  visitedActivityIds: Set<number>;
  visitedPlaceNames: Set<string>;
  /** Base dos selos: viagens concluídas e o que foi feito nelas. */
  completedTrips: Trip[];
  completedDestinations: TripDestination[];
  completedActivities: Activity[];
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export function useTravelHistory(): TravelHistory {
  const trips = useTrips();
  const list: Trip[] = trips.data?.data ?? [];
  const completed = list.filter((t) => t.status === 'COMPLETED');

  const destinations = useQueries({
    queries: list.map((t) => ({
      queryKey: ['destinations', t.id],
      queryFn: async () => toPage(await api(`/trips/${t.id}/destinations`, { query: { limit: 100 } }), toDestination).data,
    })),
  });
  const activities = useQueries({
    queries: completed.map((t) => ({
      queryKey: ['activities', t.id],
      queryFn: async () => toPage(await api(`/trips/${t.id}/activities`, { query: { limit: 100 } }), toActivity).data,
    })),
  });

  const loading = trips.isLoading || destinations.some((q) => q.isLoading) || activities.some((q) => q.isLoading);
  const statusKey = list.map((t) => `${t.id}:${t.status}`).join();
  const destKey = destinations.map((q) => q.dataUpdatedAt).join();
  const actKey = activities.map((q) => q.dataUpdatedAt).join();

  return useMemo(
    () => ({ loading, ...buildHistory(list, list.map((_, i) => destinations[i]?.data ?? []), completed.map((t, i) => ({ tripId: t.id, activities: activities[i]?.data ?? [] }))) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loading, trips.dataUpdatedAt, statusKey, destKey, actKey],
  );
}

/**
 * Regra pura (testada em travelHistory.test.ts): `destinationsByTrip[i]` são as paradas de `trips[i]`;
 * só as atividades de viagens concluídas contam como feitas.
 */
export function buildHistory(
  trips: Trip[],
  destinationsByTrip: TripDestination[][],
  completedActivities: { tripId: number; activities: Activity[] }[],
): Omit<TravelHistory, 'loading'> {
  const h: Omit<TravelHistory, 'loading'> = {
    visitedCountries: new Set(),
    plannedCountries: new Set(),
    visitedCitiesByCountry: new Map(),
    visitedPlaceIds: new Set(),
    visitedActivityIds: new Set(),
    visitedPlaceNames: new Set(),
    completedTrips: trips.filter((t) => t.status === 'COMPLETED'),
    completedDestinations: [],
    completedActivities: [],
  };
  const citiesIndex = new Map<string, Map<string, VisitedCity>>();
  trips.forEach((t, i) => {
    const done = t.status === 'COMPLETED';
    for (const d of destinationsByTrip[i] ?? []) {
      const a3 = toAlpha3(d.isoCode, d.country);
      if (a3) (done ? h.visitedCountries : h.plannedCountries).add(a3);
      if (done) {
        h.completedDestinations.push(d);
        if (d.catalogId != null) h.visitedPlaceIds.add(d.catalogId);
        const cityKey = norm(d.name);
        h.visitedPlaceNames.add(cityKey);
        if (a3 && cityKey) {
          let byCity = citiesIndex.get(a3);
          if (!byCity) {
            byCity = new Map();
            citiesIndex.set(a3, byCity);
          }
          const existing = byCity.get(cityKey);
          const tripRef: VisitedCityTrip = { id: t.id, name: t.name, startDate: d.arrivalDate ?? t.startDate };
          if (existing) {
            if (existing.catalogId == null && d.catalogId != null) existing.catalogId = d.catalogId;
            if (!existing.photoUrl && d.photoUrl) existing.photoUrl = d.photoUrl;
            if (!existing.trips.some((tr) => tr.id === t.id)) existing.trips.push(tripRef);
          } else {
            byCity.set(cityKey, {
              name: d.name.trim(),
              catalogId: d.catalogId,
              photoUrl: d.photoUrl,
              trips: [tripRef],
            });
          }
        }
      }
    }
  });
  citiesIndex.forEach((byCity, a3) => {
    const list = [...byCity.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    h.visitedCitiesByCountry.set(a3, list);
  });
  const completedIds = new Set(trips.filter((t) => t.status === 'COMPLETED').map((t) => t.id));
  for (const { tripId, activities } of completedActivities) {
    if (!completedIds.has(tripId)) continue;
    for (const a of activities) {
      h.completedActivities.push(a);
      if (a.catalogId != null) h.visitedActivityIds.add(a.catalogId);
    }
  }
  // Um país visitado não aparece também como "planejado".
  h.visitedCountries.forEach((c) => h.plannedCountries.delete(c));
  return h;
}

/** Foi a este destino do catálogo numa viagem concluída? Casa pelo vínculo com o catálogo ou pelo nome. */
export const hasVisitedPlace = (h: Pick<TravelHistory, 'visitedPlaceIds' | 'visitedPlaceNames'>, place: { id: number; name: string; city: string | null }) =>
  h.visitedPlaceIds.has(place.id) || h.visitedPlaceNames.has(norm(place.name)) || (!!place.city && h.visitedPlaceNames.has(norm(place.city)));
