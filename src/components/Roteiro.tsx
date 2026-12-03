import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Bed, Compass, MapPin, MapTrifold, PencilSimple, Plus, Star, Trash } from '@phosphor-icons/react';
import { categoryIcon, isLodging, nights, normalizeType, sameCity } from '../lib/activityTypes';
import { errorMessage, fieldErrors } from '../lib/api';
import { dateLong, dateRange, dayHeading, duration, endTime, money, rating, timeOf } from '../lib/format';
import { ACTIVITY_STATUS_META, ACTIVITY_STATUSES } from '../lib/activityStatus';
import { ACTIVITY_STATUS_TO_API } from '../lib/adapters';
import { placeCategory } from '../lib/placeCategories';
import { useAllCatalogActivities, usePlaces, useTripActivities, useTripDestinations, useTripMutations } from '../lib/queries';
import type { Activity, ActivityStatus, Trip, TripDestination } from '../lib/types';
import { Alert, Button, ConfirmDialog, Dialog, EmptyState, Field, Skeleton } from './ui';
import { DateField } from './DateField';
import { FadeImg } from './FadeImg';
import { CatalogPicker, ReadOnlyFacts, type CatalogOption } from './CatalogPicker';

export function Roteiro({ trip, canEdit }: { trip: Trip; canEdit: boolean }) {
  const destinations = useTripDestinations(trip.id);
  const activities = useTripActivities(trip.id);
  const mut = useTripMutations(trip.id);
  const [addingDestination, setAddingDestination] = useState(false);
  // O que está para ser removido, à espera do "tem certeza?".
  const [removing, setRemoving] = useState<{ kind: 'stop'; stop: TripDestination; count: number } | { kind: 'activity'; activity: Activity } | null>(null);
  const [editingDestination, setEditingDestination] = useState<TripDestination | null>(null);
  const [addingActivityTo, setAddingActivityTo] = useState<ActivityTarget | null>(null);

  const loading = destinations.isLoading || activities.isLoading;
  const error = destinations.error ?? activities.error ?? mut.updateDestination.error;
  const removeError = removing?.kind === 'stop' ? mut.removeDestination.error : removing?.kind === 'activity' ? mut.removeActivity.error : null;
  const stops = [...(destinations.data ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.arrivalDate ?? '').localeCompare(b.arrivalDate ?? ''));

  return (
    <section aria-labelledby="roteiro-h" className="stack">
      <div className="section-head">
        <h2 id="roteiro-h" className="type-headline-sm card-title">Roteiro</h2>
        {canEdit && <Button icon={Plus} onClick={() => setAddingDestination(true)}>Adicionar destino</Button>}
      </div>
      {error && <Alert kind="error">{errorMessage(error, 'editar o roteiro desta viagem')}</Alert>}
      {loading && <Skeleton style={{ height: 160 }} />}
      {!loading && stops.length === 0 && (
        <div className="card">
          <EmptyState icon={MapTrifold} text={canEdit ? 'Nenhum destino ainda. Adicione o primeiro para montar o roteiro!' : 'O roteiro ainda está vazio.'} action={canEdit ? <Button icon={Plus} onClick={() => setAddingDestination(true)}>Adicionar destino</Button> : undefined} />
        </div>
      )}
      {stops.map((s, i) => (
        <Stop key={s.id} index={i + 1} stop={s} activities={(activities.data ?? []).filter((a) => a.destinationId === s.id)} canEdit={canEdit}
          onAdd={(lodging) => setAddingActivityTo({ stop: s, lodging })}
          onEditActivity={(a) => setAddingActivityTo({ stop: s, lodging: isLodging(a.type), activity: a })}
          onRemoveStop={() => { mut.removeDestination.reset(); setRemoving({ kind: 'stop', stop: s, count: (activities.data ?? []).filter((a) => a.destinationId === s.id).length }); }}
          onEditStop={() => setEditingDestination(s)}
          onMove={i > 0 || i < stops.length - 1 ? (dir) => mut.updateDestination.mutate({ id: s.id, body: { ordemVisita: i + 1 + dir } }) : undefined}
          isFirst={i === 0}
          isLast={i === stops.length - 1}
          moving={mut.updateDestination.isPending}
          onRemoveActivity={(a) => { mut.removeActivity.reset(); setRemoving({ kind: 'activity', activity: a }); }} />
      ))}
      <DestinationDialog tripId={trip.id} open={addingDestination} inTrip={stops.map((x) => x.catalogId)} onClose={() => setAddingDestination(false)} />
      <DestinationDialog tripId={trip.id} open={!!editingDestination} editing={editingDestination} position={editingDestination ? stops.findIndex((x) => x.id === editingDestination.id) + 1 : 0} total={stops.length} onClose={() => setEditingDestination(null)} />
      <ActivityDialog tripId={trip.id} target={addingActivityTo} onClose={() => setAddingActivityTo(null)} />
      <ConfirmDialog
        open={!!removing}
        title={removing?.kind === 'stop' ? 'Remover destino?' : isLodging(removing?.activity.type) ? 'Remover hospedagem?' : 'Remover atividade?'}
        confirmLabel="Remover"
        busy={mut.removeDestination.isPending || mut.removeActivity.isPending}
        error={removeError ? errorMessage(removeError, 'editar o roteiro desta viagem') : undefined}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (removing?.kind === 'stop') mut.removeDestination.mutate(removing.stop.id, { onSuccess: () => setRemoving(null) });
          else if (removing?.kind === 'activity') mut.removeActivity.mutate(removing.activity.id, { onSuccess: () => setRemoving(null) });
        }}
      >
        {removing?.kind === 'stop' ? (
          <p>
            <strong>{removing.stop.name}</strong> sai do roteiro
            {removing.count > 0 ? <> junto com {removing.count === 1 ? '1 atividade ou hospedagem' : `${removing.count} atividades e hospedagens`}</> : null}. Isso não pode ser desfeito.
          </p>
        ) : removing?.kind === 'activity' ? (
          <p><strong>{removing.activity.name}</strong> sai do roteiro e o custo dela deixa de contar no orçamento.</p>
        ) : null}
      </ConfirmDialog>
    </section>
  );
}

function Stop({ index, stop, activities, canEdit, onAdd, onEditActivity, onRemoveStop, onRemoveActivity, onEditStop, onMove, isFirst, isLast, moving }: { index: number; stop: TripDestination; activities: Activity[]; canEdit: boolean; onAdd: (lodging: boolean) => void; onEditActivity: (a: Activity) => void; onRemoveStop: () => void; onRemoveActivity: (a: Activity) => void; onEditStop: () => void; onMove?: (dir: -1 | 1) => void; isFirst: boolean; isLast: boolean; moving: boolean }) {
  const byTime = (a: Activity, b: Activity) => (a.dateTime ?? '').localeCompare(b.dateTime ?? '');
  const stays = activities.filter((a) => isLodging(a.type)).sort(byTime);
  const todo = activities.filter((a) => !isLodging(a.type)).sort(byTime);
  const days = [...new Set(todo.map((a) => (a.dateTime ?? '').slice(0, 10)))];
  const remove = (a: Activity) => canEdit && (
    <span className="activity-actions">
      <button type="button" className="icon-button" aria-label={`Editar ${a.name}`} onClick={() => onEditActivity(a)}><PencilSimple size={20} aria-hidden /></button>
      <button type="button" className="icon-button" aria-label={`Remover ${a.name}`} onClick={() => onRemoveActivity(a)}><Trash size={20} aria-hidden /></button>
    </span>
  );

  return (
    <article className="card stop">
      <span className="stop-num type-title-md" aria-hidden>{index}</span>
      <div className="stack-sm" style={{ gap: 'var(--spacing-md)' }}>
        <div className="stop-head" style={{ marginBottom: 0 }}>
          <div>
            <h3 className="type-headline-sm card-title">
              {/* Destino do catálogo: o nome abre a página dele (passeios, hospedagens e avaliações). */}
              {stop.catalogId ? (
                <Link to={`/destinos/${stop.catalogId}`} className="stop-link">{stop.name}{stop.country ? `, ${stop.country}` : ''}</Link>
              ) : (
                <>{stop.name}{stop.country ? `, ${stop.country}` : ''}</>
              )}
            </h3>
            <p className="type-body-sm muted meta"><MapPin size={16} aria-hidden /> {dateRange(stop.arrivalDate, stop.departureDate)}</p>
          </div>
          <div style={{ display: 'flex', gap: 'var(--spacing-sm)', flexWrap: 'wrap', alignItems: 'center' }}>
            {canEdit && onMove && (
              <span className="stop-move">
                <button type="button" className="icon-button" disabled={isFirst || moving} onClick={() => onMove(-1)} aria-label={`Subir ${stop.name} no roteiro`}><ArrowUp size={20} aria-hidden /></button>
                <button type="button" className="icon-button" disabled={isLast || moving} onClick={() => onMove(1)} aria-label={`Descer ${stop.name} no roteiro`}><ArrowDown size={20} aria-hidden /></button>
              </span>
            )}
            {canEdit && <Button variant="compact" icon={PencilSimple} aria-label={`Editar destino ${stop.name}`} onClick={onEditStop} />}
            {canEdit && <Button variant="compact" icon={Trash} aria-label={`Remover destino ${stop.name}`} onClick={onRemoveStop} />}
          </div>
        </div>

        <section aria-label={`Hospedagem em ${stop.name}`} className="stack-sm">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <h4 className="type-label-sm muted inline-link"><Bed size={16} aria-hidden /> Hospedagem</h4>
            {canEdit && <Button variant="compact" icon={Plus} onClick={() => onAdd(true)}>Hospedagem</Button>}
          </div>
          {stays.length === 0 ? (
            <p className="type-body-sm muted">{canEdit ? 'Onde o grupo vai ficar? Adicione um hotel, pousada ou apartamento.' : 'Hospedagem ainda não definida.'}</p>
          ) : (
            <ul className="activities">
              {stays.map((a) => {
                const n = nights(a.durationMinutes);
                return (
                  <ActivityRow key={a.id} a={a} lodging remove={remove(a)}
                    detail={[a.dateTime ? `Check-in ${dateLong(a.dateTime)}` : 'Data a definir', n ? (n === 1 ? '1 noite' : `${n} noites`) : null, a.place].filter(Boolean).join(' · ')} />
                );
              })}
            </ul>
          )}
        </section>

        <section aria-label={`Atividades em ${stop.name}`} className="stack-sm">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <h4 className="type-label-sm muted inline-link"><Compass size={16} aria-hidden /> O que fazer</h4>
            {canEdit && <Button variant="compact" icon={Plus} onClick={() => onAdd(false)}>Atividade</Button>}
          </div>
          {todo.length === 0 ? (
            <p className="type-body-sm muted">Nenhuma atividade planejada para este destino.</p>
          ) : (
            days.map((day) => (
              <div key={day || 'sem-data'} className="stack-sm">
                <h5 className="type-label-md">{day ? dayHeading(day) : 'Sem data'}</h5>
                <ul className="activities">
                  {todo.filter((a) => (a.dateTime ?? '').slice(0, 10) === day).map((a) => (
                      <ActivityRow key={a.id} a={a} time={timeOf(a.dateTime)} remove={remove(a)}
                        detail={[normalizeType(a.type) ?? a.type, a.place].filter(Boolean).join(' · ')} />
                  ))}
                </ul>
              </div>
            ))
          )}
        </section>
      </div>
    </article>
  );
}

/**
 * Linha de atividade ou hospedagem do roteiro. Vinda do catálogo, mostra a foto dele e o card inteiro abre a
 * página da atividade (/atividades/{id}); o botão de remover fica por cima do link.
 */
export function ActivityRow({ a, detail, time, lodging, remove }: { a: Activity; detail: string; time?: string; lodging?: boolean; remove: React.ReactNode }) {
  const I = lodging ? Bed : categoryIcon(a.type);
  const showTime = !lodging && !!time;
  const st = ACTIVITY_STATUS_META[a.status];
  const end = showTime ? endTime(time!, a.durationMinutes) : null;
  const dur = lodging ? null : duration(a.durationMinutes);
  return (
    <li className={`card-compact activity ${showTime ? '' : 'no-time'} ${a.catalogId != null ? 'is-link' : ''} ${a.status === 'DONE' ? 'is-done' : ''}`}>
      {showTime && (
        <span className="time type-numeric-md">
          {time}
          {end && <span className="type-body-sm muted time-end">até {end}</span>}
        </span>
      )}
      {a.photoUrl ? (
        <FadeImg className="activity-thumb" src={a.photoUrl} width={160} alt="" loading="lazy" />
      ) : (
        <span className="cat-icon activity-thumb"><I size={22} aria-hidden /></span>
      )}
      <div style={{ minWidth: 0 }}>
        {a.catalogId != null ? (
          <Link to={`/atividades/${a.catalogId}`} className="type-title-md activity-link">{a.name}</Link>
        ) : (
          <p className="type-title-md">{a.name}</p>
        )}
        <p className="type-body-sm muted">{[detail, dur].filter(Boolean).join(' · ')}</p>
        {a.description && <p className="type-body-sm activity-notes" title={a.description}>{a.description}</p>}
      </div>
      <div className="right">
        <span className={`badge ${st.badge} type-label-sm`}><st.icon size={14} weight="fill" aria-hidden /> {st.label}</span>
        <span className="type-numeric-md">{a.estimatedCost != null ? money(a.estimatedCost) : 'Sem valor'}</span>
        {remove}
      </div>
    </li>
  );
}

/** Destino do roteiro: sempre do catálogo (o backend completa país, foto e descrição pelo destinoCatalogoId). */
function DestinationDialog({ tripId, open, onClose, editing = null, position = 0, total = 0, inTrip = [] }: { tripId: number; open: boolean; onClose: () => void; editing?: TripDestination | null; position?: number; total?: number; inTrip?: (number | null)[] }) {
  const { addDestination, updateDestination } = useTripMutations(tripId);
  const mutation = editing ? updateDestination : addDestination;
  const places = usePlaces('');
  const [placeId, setPlaceId] = useState<number | null>(null);
  const [dates, setDates] = useState({ dataChegada: '', dataSaida: '', ordem: '' });
  const set = (k: keyof typeof dates) => (e: { target: { value: string } }) => setDates((p) => ({ ...p, [k]: e.target.value }));
  const errs = fieldErrors(mutation.error);
  const bad = dates.dataChegada && dates.dataSaida && dates.dataSaida < dates.dataChegada ? 'A saída precisa ser depois da chegada.' : undefined;
  const place = places.data?.data.find((p) => p.id === placeId) ?? null;

  useEffect(() => {
    if (!open) return;
    setPlaceId(null);
    setDates(editing ? { dataChegada: editing.arrivalDate ?? '', dataSaida: editing.departureDate ?? '', ordem: String(position) } : { dataChegada: '', dataSaida: '', ordem: '' });
    addDestination.reset();
    updateDestination.reset();
  }, [open, editing]); // eslint-disable-line react-hooks/exhaustive-deps

  const options: CatalogOption[] = (places.data?.data ?? []).map((p) => {
    const cat = placeCategory(p.category);
    return {
      id: p.id,
      title: p.name,
      subtitle: [p.city !== p.name ? p.city : null, p.country].filter(Boolean).join(', '),
      photoUrl: p.photoUrl,
      icon: cat?.icon,
      keywords: `${p.country} ${p.category ?? ''}`,
      tag: inTrip.includes(p.id) ? 'Já no roteiro' : undefined,
      meta: p.averageRating != null ? <span className="inline-link"><Star size={14} weight="fill" aria-hidden /> {rating(p.averageRating)}</span> : undefined,
    };
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (bad) return;
    if (editing) {
      // Edição: nome e país vêm do catálogo e não mudam; só datas e posição.
      const body: Record<string, unknown> = {};
      if (dates.dataChegada && dates.dataChegada !== editing.arrivalDate) body.dataChegada = dates.dataChegada;
      if (dates.dataSaida && dates.dataSaida !== editing.departureDate) body.dataSaida = dates.dataSaida;
      if (dates.ordem && Number(dates.ordem) !== position) body.ordemVisita = Number(dates.ordem);
      if (Object.keys(body).length === 0) return onClose();
      updateDestination.mutate({ id: editing.id, body }, { onSuccess: onClose });
      return;
    }
    if (!place) return;
    addDestination.mutate(
      { destinoCatalogoId: place.id, nome: place.name, pais: place.country, dataChegada: dates.dataChegada || null, dataSaida: dates.dataSaida || null },
      { onSuccess: onClose },
    );
  }

  const dateFields = (
    <div className="form-row">
      <Field label="Chegada" htmlFor="d-ch" error={errs.dataChegada}><DateField variant="form" id="d-ch" label="Chegada" value={dates.dataChegada} onChange={(v) => set('dataChegada')({ target: { value: v } })} rangeStart={dates.dataChegada} rangeEnd={dates.dataSaida} invalid={!!errs.dataChegada} describedBy="d-ch-msg" /></Field>
      <Field label="Saída" htmlFor="d-sa" error={bad ?? errs.dataSaida}><DateField variant="form" id="d-sa" label="Saída" value={dates.dataSaida} onChange={(v) => set('dataSaida')({ target: { value: v } })} min={dates.dataChegada || undefined} rangeStart={dates.dataChegada} rangeEnd={dates.dataSaida} align="right" invalid={!!(bad ?? errs.dataSaida)} describedBy="d-sa-msg" /></Field>
    </div>
  );

  return (
    <Dialog open={open} onClose={onClose} title={editing ? `Editar ${editing.name}` : 'Adicionar destino'}>
      <form className="form" onSubmit={submit} noValidate>
        {mutation.error && !Object.keys(errs).length && <Alert kind="error">{errorMessage(mutation.error, 'editar o roteiro desta viagem')}</Alert>}
        {editing ? (
          <>
            <div className="catalog-chosen">
              {editing.photoUrl ? <FadeImg className="catalog-thumb" src={editing.photoUrl} width={216} alt="" style={{ width: 72, height: 72 }} /> : <span className="catalog-thumb cat-icon" style={{ width: 72, height: 72 }}><MapPin size={30} aria-hidden /></span>}
              <div className="catalog-text">
                <p className="type-title-md">{editing.name}</p>
                <p className="type-body-sm muted">{editing.country ?? 'País não informado'}</p>
              </div>
            </div>
            {dateFields}
            {total > 1 && (
              <Field label="Posição no roteiro" htmlFor="d-ordem" helper="Os outros destinos se ajustam sozinhos." error={errs.ordemVisita}>
                <select id="d-ordem" value={dates.ordem} onChange={set('ordem')}>
                  {Array.from({ length: total }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}º destino</option>)}
                </select>
              </Field>
            )}
          </>
        ) : (
          <>
            <CatalogPicker label="Destino" placeholder="Buscar cidade, país ou categoria" options={options} selectedId={placeId} onSelect={setPlaceId}
              loading={places.isLoading} emptyText="O catálogo ainda não tem destinos." />
            {place && dateFields}
          </>
        )}
        <div className="form-actions">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" busy={mutation.isPending} disabled={!editing && !place}>{editing ? 'Salvar' : 'Adicionar'}</Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Abrir o formulário de atividade: num destino, para hospedagem ou não, e com `activity` quando é edição. */
type ActivityTarget = { stop: TripDestination; lodging: boolean; activity?: Activity };

/** Campos que o usuário preenche (o resto vem do catálogo). */
const blankForm = { data: '', hora: '', noites: '1', custoPrevisto: '', status: 'PENDING', durH: '', durM: '', descricao: '' };

/** Preenche os campos editáveis com uma atividade existente (edição). */
function formFrom(a: Activity, lodging: boolean) {
  const d = !lodging && a.durationMinutes ? a.durationMinutes : 0;
  return {
    data: a.dateTime ? a.dateTime.slice(0, 10) : '',
    hora: a.dateTime ? a.dateTime.slice(11, 16) : '',
    noites: String(lodging ? nights(a.durationMinutes) ?? 1 : 1),
    custoPrevisto: a.estimatedCost != null ? String(a.estimatedCost) : '',
    status: a.status,
    durH: d ? String(Math.floor(d / 60)) : '',
    durM: d ? String(d % 60) : '',
    descricao: a.description ?? '',
  };
}

/**
 * Atividade ou hospedagem de um destino: escolhida no catálogo da cidade (busca com foto). Nome, tipo e
 * endereço/local vêm do catálogo e não se editam; o usuário completa data, horário ou noites, duração,
 * situação, observações e custo. Na edição, os mesmos campos (o item do catálogo não troca).
 */
function ActivityDialog({ tripId, target, onClose }: { tripId: number; target: ActivityTarget | null; onClose: () => void }) {
  const { addActivity, updateActivity } = useTripMutations(tripId);
  const editing = target?.activity ?? null;
  const mutation = editing ? updateActivity : addActivity;
  const stop = target?.stop ?? null;
  const lodging = !!target?.lodging;
  const places = usePlaces('');
  const catalog = useAllCatalogActivities();
  const [catalogId, setCatalogId] = useState<number | null>(null);
  const [f, setF] = useState(blankForm);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  const errs = fieldErrors(mutation.error);

  // Cidade do destino: pelo vínculo com o catálogo (ex.: "San Carlos de Bariloche") e pelo nome ("Bariloche").
  const placeCity = stop?.catalogId != null ? places.data?.data.find((p) => p.id === stop.catalogId)?.city : null;
  const inCity = (catalog.data ?? []).filter((a) => isLodging(a.type) === lodging && (sameCity(a.city, stop?.name) || sameCity(a.city, placeCity)));
  const chosen = inCity.find((a) => a.id === catalogId) ?? null;

  useEffect(() => {
    if (!target) return;
    setCatalogId(null);
    setF(target.activity ? formFrom(target.activity, lodging) : blankForm);
    addActivity.reset();
    updateActivity.reset();
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ao escolher (ou mudar as noites), o custo começa pelo preço médio do catálogo.
  function choose(id: number | null) {
    setCatalogId(id);
    const a = inCity.find((x) => x.id === id);
    if (a?.averagePrice != null) setF((p) => ({ ...p, custoPrevisto: String(lodging ? a.averagePrice! * Math.max(1, Number(p.noites) || 1) : a.averagePrice) }));
  }
  useEffect(() => {
    if (!editing && lodging && chosen?.averagePrice != null) setF((p) => ({ ...p, custoPrevisto: String(chosen.averagePrice! * Math.max(1, Number(p.noites) || 1)) }));
  }, [f.noites]); // eslint-disable-line react-hooks/exhaustive-deps

  const options: CatalogOption[] = inCity.map((a) => ({
    id: a.id,
    title: a.name,
    subtitle: [normalizeType(a.type) ?? a.type, a.location].filter(Boolean).join(' · '),
    photoUrl: a.photoUrl,
    icon: categoryIcon(a.type),
    keywords: a.description ?? '',
    meta: a.averagePrice != null ? `${a.averagePrice === 0 ? 'Grátis' : money(a.averagePrice)}${lodging && a.averagePrice > 0 ? '/noite' : ''}` : undefined,
  }));

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!stop) return;
    const n = Math.max(1, Number(f.noites) || 1);
    const editable = {
      dataHorario: f.data ? `${f.data}T${f.hora || (lodging ? '14:00' : '09:00')}:00` : null,
      duracaoMinutos: lodging ? n * 1440 : (Number(f.durH) || 0) * 60 + (Number(f.durM) || 0) || null,
      custoPrevisto: f.custoPrevisto ? Number(f.custoPrevisto) : null,
      status: ACTIVITY_STATUS_TO_API[f.status as ActivityStatus],
    };
    if (editing) {
      // PATCH só com o que o usuário pode mudar; string vazia apaga as observações.
      updateActivity.mutate({ id: editing.id, body: { ...editable, descricao: f.descricao.trim(), duracaoMinutos: editable.duracaoMinutos ?? 0 } }, { onSuccess: onClose });
      return;
    }
    if (!chosen) return;
    addActivity.mutate(
      {
        destinationId: stop.id,
        body: {
          ...editable,
          catalogoAtividadeId: chosen.id,
          // Nome, tipo e local saem do catálogo (o backend completaria pelo catalogoAtividadeId; o nome é obrigatório).
          nome: chosen.name,
          tipo: lodging ? 'Hospedagem' : chosen.type,
          local: chosen.location,
          descricao: f.descricao.trim() || null,
        },
      },
      { onSuccess: onClose },
    );
  }

  const what = lodging ? 'hospedagem' : 'atividade';
  const city = stop?.name ?? '';
  const showFields = !!editing || !!chosen;
  const fixed = editing
    ? { name: editing.name, type: lodging ? 'Hospedagem' : normalizeType(editing.type) ?? editing.type, place: editing.place, photo: editing.photoUrl }
    : chosen ? { name: chosen.name, type: lodging ? 'Hospedagem' : normalizeType(chosen.type) ?? chosen.type, place: chosen.location, photo: chosen.photoUrl } : null;

  return (
    <Dialog open={!!target} onClose={onClose} title={editing ? `Editar ${what}` : `Nova ${what} em ${city}`}>
      <form className="form" onSubmit={submit} noValidate>
        {mutation.error && !Object.keys(errs).length && <Alert kind="error">{errorMessage(mutation.error, 'editar o roteiro desta viagem')}</Alert>}
        {editing ? (
          <div className="catalog-chosen">
            {editing.photoUrl ? <FadeImg className="catalog-thumb" src={editing.photoUrl} width={216} alt="" style={{ width: 72, height: 72 }} /> : <span className="catalog-thumb cat-icon" style={{ width: 72, height: 72 }}>{(() => { const I = lodging ? Bed : categoryIcon(editing.type); return <I size={30} aria-hidden />; })()}</span>}
            <div className="catalog-text"><p className="type-title-md">{editing.name}</p></div>
          </div>
        ) : (
          <CatalogPicker
            label={lodging ? `Hospedagem em ${city}` : `Atividade em ${city}`}
            placeholder={lodging ? 'Buscar hotel, hostel ou bairro' : 'Buscar passeio, museu, restaurante…'}
            options={options}
            selectedId={catalogId}
            onSelect={choose}
            loading={catalog.isLoading || places.isLoading}
            emptyText={`Ainda não há ${lodging ? 'hospedagens' : 'atividades'} de ${city} no catálogo.`}
          />
        )}
        {fixed && (
          <ReadOnlyFacts items={[
            { label: 'Tipo', value: fixed.type },
            { label: lodging ? 'Endereço ou bairro' : 'Local', value: fixed.place },
          ]} />
        )}
        {showFields && (
          <>
            <div className="form-row">
              <Field label={lodging ? 'Check-in' : 'Data'} htmlFor="a-data" error={errs.dataHorario}>
                <DateField variant="form" id="a-data" label={lodging ? 'Check-in' : 'Data'} value={f.data} onChange={(v) => set('data')({ target: { value: v } })} min={stop?.arrivalDate ?? undefined} max={stop?.departureDate ?? undefined} invalid={!!errs.dataHorario} describedBy="a-data-msg" />
              </Field>
              {lodging ? (
                <Field label="Noites" htmlFor="a-noites"><input id="a-noites" type="number" inputMode="numeric" min={1} max={60} value={f.noites} onChange={set('noites')} /></Field>
              ) : (
                <Field label="Horário" htmlFor="a-hora"><input id="a-hora" type="time" value={f.hora} onChange={set('hora')} /></Field>
              )}
            </div>
            {!lodging && (
              <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
                <legend className="type-label-md" style={{ marginBottom: 'var(--spacing-xs)' }}>Duração</legend>
                <div className="form-row">
                  <Field label="Horas" htmlFor="a-dur-h"><input id="a-dur-h" type="number" inputMode="numeric" min={0} max={23} value={f.durH} onChange={set('durH')} placeholder="0" /></Field>
                  <Field label="Minutos" htmlFor="a-dur-m"><input id="a-dur-m" type="number" inputMode="numeric" min={0} max={59} step={5} value={f.durM} onChange={set('durM')} placeholder="0" /></Field>
                </div>
              </fieldset>
            )}
            <Field label="Situação" htmlFor="a-status" helper={lodging ? 'Confirmada = reserva feita.' : 'Confirmada = ingresso comprado ou reserva feita.'}>
              <select id="a-status" value={f.status} onChange={set('status')}>
                {ACTIVITY_STATUSES.map((st) => <option key={st} value={st}>{ACTIVITY_STATUS_META[st].label}</option>)}
              </select>
            </Field>
            <Field label="Observações" htmlFor="a-desc" helper="Opcional: número da reserva, o que levar, ponto de encontro…" error={errs.descricao}>
              <textarea id="a-desc" maxLength={1000} value={f.descricao} onChange={set('descricao')} />
            </Field>
            <Field label={lodging ? 'Custo total da estadia (R$)' : 'Valor previsto (R$)'} htmlFor="a-custo" error={errs.custoPrevisto}
              helper={!editing && chosen?.averagePrice != null ? 'Começa pelo preço médio do catálogo; ajuste se precisar.' : undefined}>
              <input id="a-custo" type="number" inputMode="decimal" min={0} step="0.01" value={f.custoPrevisto} onChange={set('custoPrevisto')} />
            </Field>
          </>
        )}
        <div className="form-actions">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" busy={mutation.isPending} disabled={!editing && !chosen}>{editing ? 'Salvar' : 'Adicionar'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
