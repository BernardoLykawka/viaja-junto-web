import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, X } from '@phosphor-icons/react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import world from 'world-atlas/countries-110m.json';
import { countryNamePt, numericToAlpha3 } from '../lib/countries';
import type { VisitedCity } from '../lib/travelHistory';

const WIDTH = 960;
const HEIGHT = 500;

type Country = { id: string; a3: string | null; d: string };

/** Países do world-atlas já projetados uma vez só (o desenho não depende do usuário). */
function useCountries(): Country[] {
  return useMemo(() => {
    const topo = world as unknown as Topology<{ countries: GeometryCollection }>;
    const fc = feature(topo, topo.objects.countries);
    const projection = geoNaturalEarth1().fitSize([WIDTH, HEIGHT], fc);
    const path = geoPath(projection);
    return fc.features
      .filter((f) => String(f.id) !== '010') // Antártida ocupa muito espaço e ninguém viaja para lá em grupo.
      .map((f) => ({ id: String(f.id ?? (f.properties as { name?: string })?.name), a3: f.id != null ? numericToAlpha3(String(f.id)) : null, d: path(f) ?? '' }));
  }, []);
}

const yearOf = (iso: string | null) => (iso ? iso.slice(0, 4) : null);

/**
 * Mapa-múndi pintado conforme as viagens: países de viagens concluídas em Folha, de viagens futuras em Sálvia
 * e o resto em Areia. Clicar num país visitado abre uma barra à esquerda do mapa com as cidades visitadas lá.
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
  const countries = useCountries();
  const [selected, setSelected] = useState<string | null>(null);

  const activeCountry = selected && visited.has(selected) ? selected : null;

  useEffect(() => {
    if (!activeCountry) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeCountry]);

  const visitedEntries = useMemo(
    () =>
      [...visited]
        .map((a3) => ({ a3, name: countryNamePt(a3) }))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [visited],
  );

  const label = visited.size
    ? `Mapa-múndi com ${visited.size} ${visited.size === 1 ? 'país visitado' : 'países visitados'}: ${visitedEntries.map((e) => e.name).join(', ')}.`
    : 'Mapa-múndi ainda sem países visitados.';

  const toggleCountry = (a3: string) => setSelected((cur) => (cur === a3 ? null : a3));

  const selectedCities = activeCountry ? (visitedCitiesByCountry.get(activeCountry) ?? []) : [];
  const selectedName = activeCountry ? countryNamePt(activeCountry) : '';

  return (
    <figure className="world-map">
      <div className={`world-map-stage${activeCountry ? ' has-drawer' : ''}`}>
        {activeCountry && (
          <aside className="world-map-drawer" aria-label={`Cidades visitadas em ${selectedName}`}>
            <div className="world-map-drawer-head">
              <div>
                <p className="type-label-sm muted">Cidades visitadas</p>
                <h3 className="type-title-md">{selectedName}</h3>
              </div>
              <button
                type="button"
                className="icon-button world-map-drawer-close"
                onClick={() => setSelected(null)}
                aria-label="Fechar painel de cidades"
              >
                <X size={20} aria-hidden />
              </button>
            </div>

            {selectedCities.length === 0 ? (
              <p className="type-body-sm muted">Nenhuma cidade registrada neste país.</p>
            ) : (
              <>
                <p className="type-body-sm muted">
                  {selectedCities.length} {selectedCities.length === 1 ? 'cidade visitada' : 'cidades visitadas'}
                </p>
                <ul className="world-map-cities">
                  {selectedCities.map((city) => (
                    <li key={city.name} className="world-map-city">
                      {city.photoUrl ? (
                        <img src={city.photoUrl} alt="" className="world-map-city-thumb" loading="lazy" />
                      ) : (
                        <span className="world-map-city-thumb fallback" aria-hidden>
                          <MapPin size={18} weight="fill" />
                        </span>
                      )}
                      <div className="world-map-city-info">
                        {city.catalogId != null ? (
                          <Link to={`/destino/${city.catalogId}`} className="type-label-md world-map-city-name">
                            {city.name}
                          </Link>
                        ) : (
                          <span className="type-label-md world-map-city-name">{city.name}</span>
                        )}
                        <div className="world-map-city-trips">
                          {city.trips.map((trip) => {
                            const year = yearOf(trip.startDate);
                            return (
                              <Link key={trip.id} to={`/viagens/${trip.id}`} className="type-body-sm muted world-map-city-trip">
                                {trip.name}{year ? ` · ${year}` : ''}
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </aside>
        )}

        <div className="world-map-canvas">
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label}>
            {countries.map((c) => {
              const isVisited = Boolean(c.a3 && visited.has(c.a3));
              const state = isVisited ? 'visited' : c.a3 && planned.has(c.a3) ? 'planned' : 'none';
              const isSelected = Boolean(isVisited && c.a3 === activeCountry);
              const name = c.a3 ? countryNamePt(c.a3) : '';
              return (
                <path
                  key={c.id}
                  d={c.d}
                  className={`country ${state}${isSelected ? ' selected' : ''}`}
                  role={isVisited ? 'button' : undefined}
                  tabIndex={isVisited ? 0 : undefined}
                  aria-label={isVisited ? `${name} · ver cidades visitadas` : undefined}
                  aria-pressed={isVisited ? isSelected : undefined}
                  onClick={isVisited && c.a3 ? () => toggleCountry(c.a3!) : undefined}
                  onKeyDown={
                    isVisited && c.a3
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggleCountry(c.a3!);
                          }
                        }
                      : undefined
                  }
                >
                  <title>
                    {name}
                    {state === 'visited' ? ' · visitado (clique para ver cidades)' : state === 'planned' ? ' · viagem planejada' : ''}
                  </title>
                </path>
              );
            })}
          </svg>
        </div>
      </div>

      <figcaption className="world-map-legend type-body-sm">
        <span><i className="swatch visited" aria-hidden /> Visitado ({visited.size})</span>
        <span><i className="swatch planned" aria-hidden /> Viagem planejada ({planned.size})</span>
        <span><i className="swatch none" aria-hidden /> Ainda não</span>
        {visited.size > 0 && !activeCountry && (
          <span className="world-map-hint">Clique em um país visitado para ver as cidades</span>
        )}
      </figcaption>
      {visitedEntries.length > 0 && (
        <ul className="world-map-list" aria-label="Países visitados">
          {visitedEntries.map(({ a3, name }) => (
            <li key={a3}>
              <button
                type="button"
                className="chip type-label-md"
                aria-pressed={activeCountry === a3}
                onClick={() => toggleCountry(a3)}
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
