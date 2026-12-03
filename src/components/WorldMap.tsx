import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { MapPin, X } from '@phosphor-icons/react';
import { geoNaturalEarth1, geoPath, type GeoProjection } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import world from 'world-atlas/countries-110m.json';
import { countryNamePt, numericToAlpha3 } from '../lib/countries';
import { flagUrl } from '../lib/flags';
import { geocodeQuery } from '../lib/travelInfo';
import type { VisitedCity } from '../lib/travelHistory';

const WIDTH = 960;
const HEIGHT = 500;

type Country = { id: string; a3: string | null; d: string };

/** Países do world-atlas já projetados uma vez só (o desenho não depende do usuário). */
function useWorld(): { countries: Country[]; projection: GeoProjection } {
  return useMemo(() => {
    const topo = world as unknown as Topology<{ countries: GeometryCollection }>;
    const fc = feature(topo, topo.objects.countries);
    const projection = geoNaturalEarth1().fitSize([WIDTH, HEIGHT], fc);
    const path = geoPath(projection);
    const countries = fc.features
      .filter((f) => String(f.id) !== '010') // Antártida ocupa muito espaço e ninguém viaja para lá em grupo.
      .map((f) => ({ id: String(f.id ?? (f.properties as { name?: string })?.name), a3: f.id != null ? numericToAlpha3(String(f.id)) : null, d: path(f) ?? '' }));
    return { countries, projection };
  }, []);
}

const yearOf = (iso: string | null) => (iso ? iso.slice(0, 4) : null);

/** Bandeira do país (4:3) com cantos suaves; decorativa, o nome vem sempre junto em texto ou rótulo. */
export function Flag({ a3, className = '' }: { a3: string; className?: string }) {
  const src = flagUrl(a3);
  if (!src) return <span className={`flag flag-fallback ${className}`} aria-hidden>{a3}</span>;
  return <img className={`flag ${className}`} src={src} alt="" aria-hidden loading="lazy" />;
}

/** Barra lateral (por cima da página) com as cidades visitadas no país: bandeira e nome no topo. */
function CountrySheet({ a3, cities, focusCity, onClose }: { a3: string | null; cities: VisitedCity[]; focusCity: string | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (a3 && !d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    }
    if (!a3 && d.open) {
      if (typeof d.close === 'function') d.close();
      else d.removeAttribute('open');
    }
  }, [a3]);

  // A cidade do pin clicado aparece em destaque e rolada para a vista.
  useEffect(() => {
    if (!a3 || !focusCity) return;
    const items = ref.current?.querySelectorAll<HTMLElement>('[data-city]') ?? [];
    [...items].find((el) => el.dataset.city === focusCity)?.scrollIntoView?.({ block: 'nearest' });
  }, [a3, focusCity]);

  const name = a3 ? countryNamePt(a3) : '';
  return (
    <dialog ref={ref} className="sheet" aria-labelledby="sheet-title" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      {a3 && (
        <div className="sheet-body">
          <header className="sheet-head">
            <Flag a3={a3} className="flag-lg" />
            <div className="sheet-title">
              <p className="type-label-sm muted">Cidades visitadas</p>
              <h2 id="sheet-title" className="type-headline-sm">{name}</h2>
              <p className="type-body-sm muted">{cities.length} {cities.length === 1 ? 'cidade' : 'cidades'}</p>
            </div>
            <button type="button" className="icon-button" onClick={onClose} aria-label="Fechar">
              <X size={24} aria-hidden />
            </button>
          </header>
          {cities.length === 0 ? (
            <p className="type-body-md muted">Nenhuma cidade registrada neste país.</p>
          ) : (
            <ul className="world-map-cities">
              {cities.map((city) => (
                <li key={city.name} data-city={city.name} className={`world-map-city${focusCity === city.name ? ' is-focus' : ''}`}>
                  {city.photoUrl ? (
                    <img src={city.photoUrl} alt="" className="world-map-city-thumb" loading="lazy" />
                  ) : (
                    <span className="world-map-city-thumb fallback" aria-hidden>
                      <MapPin size={20} weight="fill" />
                    </span>
                  )}
                  <div className="world-map-city-info">
                    {city.catalogId != null ? (
                      <Link to={`/destinos/${city.catalogId}`} className="type-title-md world-map-city-name" onClick={onClose}>{city.name}</Link>
                    ) : (
                      <span className="type-title-md world-map-city-name">{city.name}</span>
                    )}
                    <div className="world-map-city-trips">
                      {city.trips.map((trip) => {
                        const year = yearOf(trip.startDate);
                        return (
                          <Link key={trip.id} to={`/viagens/${trip.id}`} className="type-body-sm muted world-map-city-trip" onClick={onClose}>
                            {trip.name}{year ? ` · ${year}` : ''}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </dialog>
  );
}

type Pin = { a3: string; name: string; x: number; y: number };

/**
 * Mapa-múndi pintado conforme as viagens: países de viagens concluídas em Folha, de viagens futuras em Sálvia
 * e o resto em Areia. Cada cidade visitada ganha um pin no lugar exato (coordenadas do Open-Meteo). Clicar
 * no país, no pin ou na bandeira da lista abre a barra lateral com as cidades visitadas lá.
 */
export default function WorldMap({
  visited,
  planned,
  visitedCitiesByCountry = new Map(),
}: {
  visited: Set<string>;
  planned: Set<string>;
  visitedCitiesByCountry?: Map<string, VisitedCity[]>;
}) {
  const { countries, projection } = useWorld();
  const [selected, setSelected] = useState<{ a3: string; city: string | null } | null>(null);
  const active = selected && visited.has(selected.a3) ? selected : null;

  const visitedEntries = useMemo(
    () => [...visited].map((a3) => ({ a3, name: countryNamePt(a3) })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [visited],
  );

  // Uma consulta por cidade visitada (em cache para sempre: a cidade não sai do lugar).
  const cityList = useMemo(
    () => [...visitedCitiesByCountry.entries()].flatMap(([a3, cities]) => cities.map((c) => ({ a3, city: c }))),
    [visitedCitiesByCountry],
  );
  const geos = useQueries({ queries: cityList.map(({ a3, city }) => geocodeQuery(city.name, a3)) });
  const pins = cityList
    .map(({ a3, city }, i): Pin | null => {
      const g = geos[i]?.data;
      const xy = g ? projection([g.lon, g.lat]) : null;
      return xy ? { a3, name: city.name, x: xy[0], y: xy[1] } : null;
    })
    .filter((p): p is Pin => p !== null)
    .sort((a, b) => a.y - b.y); // os de baixo por cima, como alfinetes de verdade

  const label = visited.size
    ? `Mapa-múndi com ${visited.size} ${visited.size === 1 ? 'país visitado' : 'países visitados'}: ${visitedEntries.map((e) => e.name).join(', ')}.`
    : 'Mapa-múndi ainda sem países visitados.';

  const open = (a3: string, city: string | null = null) => setSelected({ a3, city });
  const keyOpen = (a3: string, city: string | null = null) => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      open(a3, city);
    }
  };

  return (
    <figure className="world-map">
      <div className="world-map-canvas">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label}>
          {countries.map((c) => {
            const isVisited = Boolean(c.a3 && visited.has(c.a3));
            const state = isVisited ? 'visited' : c.a3 && planned.has(c.a3) ? 'planned' : 'none';
            const isSelected = Boolean(isVisited && c.a3 === active?.a3);
            const name = c.a3 ? countryNamePt(c.a3) : '';
            return (
              <path
                key={c.id}
                d={c.d}
                className={`country ${state}${isSelected ? ' selected' : ''}`}
                role={isVisited ? 'button' : undefined}
                tabIndex={isVisited ? 0 : undefined}
                aria-label={isVisited ? `${name} · ver cidades visitadas` : undefined}
                onClick={isVisited && c.a3 ? () => open(c.a3!) : undefined}
                onKeyDown={isVisited && c.a3 ? keyOpen(c.a3) : undefined}
              >
                <title>
                  {name}
                  {state === 'visited' ? ' · visitado' : state === 'planned' ? ' · viagem planejada' : ''}
                </title>
              </path>
            );
          })}
          {pins.map((p, i) => (
            <g
              key={`${p.a3}-${p.name}`}
              className="map-pin"
              transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}
              role="button"
              tabIndex={0}
              aria-label={`${p.name}, ${countryNamePt(p.a3)} · ver cidades visitadas`}
              onClick={() => open(p.a3, p.name)}
              onKeyDown={keyOpen(p.a3, p.name)}
            >
              <title>{p.name}</title>
              <g className="map-pin-body" style={{ animationDelay: `${Math.min(i, 12) * 60}ms` }}>
                <ellipse className="map-pin-shadow" cx="0" cy="0" rx="3.2" ry="1.2" />
                <path className="map-pin-drop" d="M0 0C-1.6-4.6-7-7.6-7-13a7 7 0 1 1 14 0c0 5.4-5.4 8.4-7 13z" />
                <circle className="map-pin-dot" cx="0" cy="-13" r="2.6" />
              </g>
            </g>
          ))}
        </svg>
      </div>

      <figcaption className="world-map-legend type-body-sm">
        <span><i className="swatch visited" aria-hidden /> Visitado ({visited.size})</span>
        <span><i className="swatch planned" aria-hidden /> Viagem planejada ({planned.size})</span>
        <span><i className="swatch none" aria-hidden /> Ainda não</span>
        {visited.size > 0 && <span className="world-map-hint">Toque num pin, país ou bandeira para ver as cidades</span>}
      </figcaption>

      {visitedEntries.length > 0 && (
        <ul className="world-map-flags" aria-label="Países visitados">
          {visitedEntries.map(({ a3, name }) => (
            <li key={a3}>
              <button type="button" className="flag-button" data-tip={name} aria-label={`${name} · ver cidades visitadas`} onClick={() => open(a3)}>
                <Flag a3={a3} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <CountrySheet
        a3={active?.a3 ?? null}
        cities={active ? (visitedCitiesByCountry.get(active.a3) ?? []) : []}
        focusCity={active?.city ?? null}
        onClose={() => setSelected(null)}
      />
    </figure>
  );
}
