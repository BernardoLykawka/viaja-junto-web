import { useEffect, useRef, useState } from 'react';
import { CalendarBlank, CaretDown, Check, Copy, PencilSimple, ShareNetwork, UserPlus } from '@phosphor-icons/react';
import { errorMessage } from '../lib/api';
import { dateRange, daysUntil, parseDate } from '../lib/format';
import { inviteLink } from '../lib/invite';
import { tripPeople } from '../lib/members';
import { useTripDestinations, useUpdateTrip } from '../lib/queries';
import type { Trip, TripStatus } from '../lib/types';
import { Alert, AvatarStack, Button, Dialog, STATUS_META } from './ui';
import { ROLE_META } from './MembrosTab';
import { FadeImg } from './FadeImg';

const STATUSES: TripStatus[] = ['PLANNING', 'CONFIRMED', 'COMPLETED'];
const STATUS_HINT: Record<TripStatus, string> = {
  PLANNING: 'Ainda montando o roteiro',
  CONFIRMED: 'Datas e reservas fechadas',
  COMPLETED: 'Já aconteceu: libera avaliações e pinta o mapa',
};

/** "faltam 12 dias", "dia 3 de 24", "terminou há 5 dias"… a partir das datas da viagem. */
function timing(trip: Trip): string | null {
  if (!trip.startDate) return null;
  const total = trip.endDate ? Math.round((+parseDate(trip.endDate) - +parseDate(trip.startDate)) / 86_400_000) + 1 : null;
  const toStart = daysUntil(trip.startDate);
  const length = total ? `${total} ${total === 1 ? 'dia' : 'dias'}` : null;
  if (toStart > 0) return [length, toStart === 1 ? 'falta 1 dia' : `faltam ${toStart} dias`].filter(Boolean).join(' · ');
  if (toStart === 0) return [length, 'começa hoje'].filter(Boolean).join(' · ');
  const sinceEnd = trip.endDate ? -daysUntil(trip.endDate) : null;
  if (sinceEnd != null && sinceEnd > 0) return [length, sinceEnd === 1 ? 'terminou ontem' : `terminou há ${sinceEnd} dias`].filter(Boolean).join(' · ');
  if (total) return `dia ${-toStart + 1} de ${total}`;
  return length;
}

/** Selo da situação que também é o controle para trocá-la (quem edita); para quem só vê, é só o selo. */
function StatusControl({ trip, canEdit }: { trip: Trip; canEdit: boolean }) {
  const update = useUpdateTrip(trip.id);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const meta = STATUS_META[trip.status];

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);

  function choose(status: TripStatus) {
    setOpen(false);
    if (status === trip.status) return;
    update.mutate({ name: trip.name, description: trip.description, startDate: trip.startDate, endDate: trip.endDate, status });
  }

  if (!canEdit) {
    return <span className={`badge ${meta.badge} type-label-sm`}><meta.icon size={14} weight="fill" aria-hidden /> {meta.label}</span>;
  }
  return (
    <div className="status-control" ref={box}>
      <button type="button" className={`badge ${meta.badge} status-trigger type-label-sm`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} disabled={update.isPending}>
        <meta.icon size={14} weight="fill" aria-hidden /> {update.isPending ? 'Salvando…' : meta.label} <CaretDown size={12} aria-hidden />
      </button>
      {open && (
        <ul className="status-menu" role="menu" aria-label="Situação da viagem">
          {STATUSES.map((s) => {
            const m = STATUS_META[s];
            return (
              <li key={s} role="none">
                <button type="button" role="menuitemradio" aria-checked={s === trip.status} className="status-option" onClick={() => choose(s)}>
                  <span className={`status-dot ${m.badge}`}><m.icon size={16} weight="fill" aria-hidden /></span>
                  <span className="status-option-text">
                    <span className="type-label-md">{s === 'COMPLETED' && trip.status !== 'COMPLETED' ? 'Concluir viagem' : m.label}</span>
                    <span className="type-body-sm muted">{STATUS_HINT[s]}</span>
                  </span>
                  {s === trip.status && <Check size={18} aria-hidden className="status-check" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {update.error && <div className="status-error"><Alert kind="error">{errorMessage(update.error, 'mudar a situação desta viagem')}</Alert></div>}
    </div>
  );
}

/** Convite: link para mandar no grupo, o código e as formas de copiar/compartilhar. */
function InviteDialog({ trip, open, onClose }: { trip: Trip; open: boolean; onClose: () => void }) {
  const [copied, setCopied] = useState<'link' | 'code' | null>(null);
  const link = trip.inviteCode ? inviteLink(trip.id, trip.inviteCode) : '';
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator;

  async function copy(what: 'link' | 'code') {
    try {
      await navigator.clipboard.writeText(what === 'link' ? link : trip.inviteCode ?? '');
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      /* sem permissão de área de transferência: o texto continua selecionável na tela */
    }
  }
  async function share() {
    try {
      await navigator.share({ title: trip.name, text: `Bora para "${trip.name}"? Entra pelo link:`, url: link });
    } catch {
      /* a pessoa fechou o compartilhamento */
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Convidar para a viagem">
      <div className="stack">
        <p className="type-body-md">Mande o link para o grupo. Quem entrar por ele vira <strong>editor(a)</strong>; dá para mudar depois em Membros.</p>
        <div className="field">
          <label htmlFor="convite-link" className="type-label-md">Link de convite</label>
          <div className="copy-row">
            <input id="convite-link" className="input" value={link} readOnly onFocus={(e) => e.target.select()} />
            <Button variant="secondary" icon={copied === 'link' ? Check : Copy} onClick={() => copy('link')}>{copied === 'link' ? 'Copiado' : 'Copiar'}</Button>
          </div>
        </div>
        <div className="field">
          <span className="type-label-md">Ou o código</span>
          <div className="copy-row">
            <span className="invite-code type-headline-sm" aria-label={`Código ${trip.inviteCode?.split('').join(' ')}`}>{trip.inviteCode}</span>
            <Button variant="compact" icon={copied === 'code' ? Check : Copy} onClick={() => copy('code')}>{copied === 'code' ? 'Copiado' : 'Copiar código'}</Button>
          </div>
          <p className="type-body-sm muted">Quem já tem conta cola em Minhas viagens › Entrar com código.</p>
        </div>
        <span className="sr-only" role="status">{copied ? 'Copiado para a área de transferência' : ''}</span>
        <div className="form-actions">
          {canShare && <Button variant="secondary" icon={ShareNetwork} onClick={share}>Compartilhar</Button>}
          <Button onClick={onClose}>Pronto</Button>
        </div>
      </div>
    </Dialog>
  );
}

/**
 * Topo da viagem: foto do primeiro destino ao fundo (com o véu Floresta), a situação como seletor,
 * título, datas com contagem de dias e quem vai. Ações: Convidar (dono) e Editar (dono e editores).
 */
export function TripHeader({ trip, canEdit, onEdit }: { trip: Trip; canEdit: boolean; onEdit: () => void }) {
  const destinations = useTripDestinations(trip.id);
  const photo = [...(destinations.data ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).find((d) => d.photoUrl)?.photoUrl ?? null;
  const [inviting, setInviting] = useState(false);
  const people = tripPeople(trip);
  const RoleIcon = ROLE_META[trip.myRole].icon;
  const when = timing(trip);
  const canInvite = trip.myRole === 'OWNER' && !!trip.inviteCode;

  return (
    <header className={`trip-hero ${photo ? 'has-photo' : ''}`}>
      {photo && <FadeImg className="trip-hero-photo" src={photo} width={1600} alt="" />}
      <div className="trip-hero-top">
        <StatusControl trip={trip} canEdit={canEdit} />
        <div className="trip-hero-actions">
          {canInvite && (
            <button type="button" className="hero-action type-label-md" onClick={() => setInviting(true)}>
              <UserPlus size={18} aria-hidden /> <span className="hero-action-label">Convidar</span>
            </button>
          )}
          {canEdit && (
            <button type="button" className="hero-action icon-only" onClick={onEdit} aria-label="Editar viagem" title="Editar viagem">
              <PencilSimple size={18} aria-hidden />
            </button>
          )}
        </div>
      </div>
      <h1 className="type-display trip-hero-title">{trip.name}</h1>
      {trip.description && <p className="type-body-md trip-hero-desc">{trip.description}</p>}
      <div className="trip-hero-bottom">
        <div className="trip-hero-people">
          <AvatarStack people={people.map((m) => m.user)} max={5} />
          <span className="type-body-sm">{people.length === 1 ? '1 viajante' : `${people.length} viajantes`}</span>
        </div>
        <div className="trip-hero-meta type-body-sm">
          <span><CalendarBlank size={16} aria-hidden /> {dateRange(trip.startDate, trip.endDate)}</span>
          {when && <span className="trip-hero-when">{when}</span>}
          <span><RoleIcon size={16} aria-hidden /> Você é {ROLE_META[trip.myRole].label.toLowerCase()}</span>
        </div>
      </div>
      {canInvite && <InviteDialog trip={trip} open={inviting} onClose={() => setInviting(false)} />}
    </header>
  );
}
