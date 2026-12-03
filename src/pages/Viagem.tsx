import { useRef, useState, type KeyboardEvent } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CloudSun, MapPin, Receipt, Trash, UsersThree, Wallet, MapTrifold } from '@phosphor-icons/react';
import { errorMessage, ApiError } from '../lib/api';
import { useMe, useTrip, useTripActivities, useTripDestinations, useTripMutations } from '../lib/queries';
import { Alert, Button, ConfirmDialog, EmptyState, Skeleton } from '../components/ui';
import { Roteiro } from '../components/Roteiro';
import { OrcamentoTab } from '../components/OrcamentoTab';
import { MembrosTab } from '../components/MembrosTab';
import { EditarViagemDialog } from '../components/EditarViagemDialog';
import { TripHeader } from '../components/TripHeader';
import { MapaTab } from '../components/MapaTab';
import { ClimaTab } from '../components/ClimaTab';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const TABS = [
  { id: 'roteiro', label: 'Roteiro', icon: MapTrifold },
  { id: 'mapa', label: 'Mapa', icon: MapPin },
  { id: 'clima', label: 'Clima e câmbio', icon: CloudSun },
  { id: 'orcamento', label: 'Orçamento', icon: Wallet },
  { id: 'despesas', label: 'Despesas', icon: Receipt },
  { id: 'membros', label: 'Membros', icon: UsersThree },
] as const;
type TabId = (typeof TABS)[number]['id'];

export function Viagem() {
  const { id } = useParams();
  const tripId = Number(id);
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const me = useMe();
  const { data: trip, isLoading, error } = useTrip(tripId);
  const mut = useTripMutations(tripId);
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  // Para o "tem certeza?" dizer o que vai junto (já estão em cache pelo roteiro).
  const destCount = useTripDestinations(Number.isFinite(tripId) ? tripId : undefined).data?.length ?? 0;
  const actCount = useTripActivities(tripId).data?.length ?? 0;
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  if (!Number.isFinite(tripId)) return <Navigate to="/viagens" replace />;

  const tab = (TABS.find((t) => t.id === params.get('aba'))?.id ?? 'roteiro') as TabId;
  const select = (t: TabId) => setParams(t === 'roteiro' ? {} : { aba: t }, { replace: true });

  function onTabKey(e: KeyboardEvent) {
    const i = TABS.findIndex((t) => t.id === tab);
    const next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
    if (next == null) return;
    e.preventDefault();
    const target = TABS[(next + TABS.length) % TABS.length]!.id;
    select(target);
    tabRefs.current[target]?.focus();
  }

  if (isLoading) return <div className="container page-work"><Skeleton style={{ height: 180, borderRadius: 'var(--radius-xl)' }} /></div>;
  if (error || !trip) {
    const notFound = error instanceof ApiError && (error.status === 404 || error.status === 403);
    return (
      <div className="container page-work">
        <Link to="/viagens" className="back type-label-md"><ArrowLeft size={20} aria-hidden /> Minhas viagens</Link>
        <Alert kind="error">{notFound ? 'Viagem não encontrada. Ela pode ter sido removida ou você não faz parte dela.' : errorMessage(error)}</Alert>
      </div>
    );
  }

  const canEdit = trip.myRole === 'OWNER' || trip.myRole === 'EDITOR';

  return (
    <div className="container page-work" data-can-edit={canEdit}>
      <Link to="/viagens" className="back type-label-md"><ArrowLeft size={20} aria-hidden /> Minhas viagens</Link>

      <TripHeader trip={trip} canEdit={canEdit} onEdit={() => setEditing(true)} />


      <div className="tabs" role="tablist" aria-label="Seções da viagem" onKeyDown={onTabKey}>
        {TABS.map((t) => (
          <button key={t.id} ref={(el) => { tabRefs.current[t.id] = el; }} type="button" role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls="painel-aba" tabIndex={tab === t.id ? 0 : -1} className="tab type-label-lg" onClick={() => select(t.id)}>
            <t.icon size={20} aria-hidden /> {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="painel-aba" aria-labelledby={`tab-${tab}`}>
        {tab === 'roteiro' && <Roteiro trip={trip} canEdit={canEdit} />}
        {tab === 'mapa' && <MapaTab trip={trip} />}
        {tab === 'clima' && <ClimaTab trip={trip} />}
        {tab === 'orcamento' && <OrcamentoTab trip={trip} canEdit={canEdit} />}
        {tab === 'membros' && <MembrosTab trip={trip} meId={me.data?.id} />}
        {tab === 'despesas' && (
          <section aria-labelledby="desp-h" className="stack">
            <h2 id="desp-h" className="type-headline-sm card-title">Despesas</h2>
            <Alert kind="info">A divisão de despesas está a caminho: a API ainda não expõe as rotas de despesas, saldos e acertos.</Alert>
            <div className="card"><EmptyState icon={Receipt} text="Quando as despesas estiverem disponíveis, você registra quem pagou e vê quanto cada um deve." /></div>
          </section>
        )}
      </div>

      <EditarViagemDialog trip={trip} open={editing} onClose={() => setEditing(false)} />

      {trip.myRole === 'OWNER' && (
        <div style={{ marginTop: 'var(--spacing-3xl)', display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="danger" icon={Trash} onClick={() => { mut.removeTrip.reset(); setConfirmingDelete(true); }}>
            Excluir viagem
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={confirmingDelete}
        title="Excluir viagem?"
        confirmLabel="Excluir viagem"
        busy={mut.removeTrip.isPending}
        error={mut.removeTrip.error ? errorMessage(mut.removeTrip.error, 'excluir esta viagem') : undefined}
        onClose={() => setConfirmingDelete(false)}
        onConfirm={() => mut.removeTrip.mutate(undefined, { onSuccess: () => navigate('/viagens', { replace: true }) })}
      >
        <p>
          <strong>{trip.name}</strong> será apagada para todos os membros, junto com{' '}
          {[
            plural(destCount, 'destino', 'destinos'),
            plural(actCount, 'atividade ou hospedagem', 'atividades e hospedagens'),
            'o orçamento',
          ].join(', ').replace(/, ([^,]*)$/, ' e $1')}.
        </p>
        <p className="muted" style={{ marginTop: 'var(--spacing-sm)' }}>Isso não pode ser desfeito.</p>
      </ConfirmDialog>
    </div>
  );
}
