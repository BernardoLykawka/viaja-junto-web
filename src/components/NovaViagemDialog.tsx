import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { errorMessage, fieldErrors } from '../lib/api';
import { toAlpha3 } from '../lib/countries';
import { useCreateTrip } from '../lib/queries';
import { Alert, Button, Dialog, Field } from './ui';
import { DateField } from './DateField';
import { TakeoffLoader } from './TakeoffLoader';
import type { Place } from '../lib/types';

export interface TripDraft {
  name?: string;
  start?: string;
  end?: string;
  /** Destino do catálogo escolhido na busca: entra no roteiro assim que a viagem é criada. */
  place?: Place;
  /** Cidade escolhida no autocomplete online ou digitada livremente: também já entra como primeiro destino. */
  customPlace?: { name: string; country?: string | null; isoCode?: string | null };
}

export function NovaViagemDialog({ open, onClose, draft }: { open: boolean; onClose: () => void; draft?: TripDraft }) {
  const navigate = useNavigate();
  const create = useCreateTrip();
  const [name, setName] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [budget, setBudget] = useState('');
  const [launching, setLaunching] = useState(false);

  useEffect(() => {
    if (open) {
      setName(draft?.name ?? '');
      setStart(draft?.start ?? '');
      setEnd(draft?.end ?? '');
      setBudget('');
      create.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const errs = fieldErrors(create.error);
  const dateOrder = start && end && end < start ? 'A volta precisa ser depois da ida.' : undefined;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (dateOrder) return;
    const initialPlace = draft?.place
      ? { destinoCatalogoId: draft.place.id, nome: draft.place.name, dataChegada: start || null, dataSaida: end || null }
      : draft?.customPlace?.name
        ? {
            destinoCatalogoId: null,
            nome: draft.customPlace.name,
            pais: draft.customPlace.country || null,
            codigoPaisIso: toAlpha3(draft.customPlace.isoCode, draft.customPlace.country),
            dataChegada: start || null,
            dataSaida: end || null,
          }
        : undefined;
    // A decolagem fica pelo menos um voo inteiro na tela, mesmo que a API responda antes.
    setLaunching(true);
    const minFlight = new Promise((r) => setTimeout(r, 2000));
    Promise.all([
      create.mutateAsync({
        trip: { nome: name.trim(), dataInicio: start || null, dataFim: end || null, orcamentoTotal: budget ? Number(budget) : null },
        place: initialPlace,
      }),
      minFlight,
    ]).then(
      ([trip]) => {
        onClose();
        navigate(`/viagens/${trip.id}`);
        setLaunching(false);
      },
      () => setLaunching(false), // o erro aparece no formulário, que continua aberto
    );
  }

  return (
    <Dialog open={open} onClose={onClose} title="Nova viagem">
      <form className="form" onSubmit={submit} noValidate>
        {create.error && !Object.keys(errs).length && <Alert kind="error">{errorMessage(create.error, 'criar viagens')}</Alert>}
        <Field label="Nome da viagem" htmlFor="nv-nome" error={errs.nome ?? errs.title}>
          <input id="nv-nome" required minLength={2} maxLength={150} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Eurotrip 2027" aria-describedby="nv-nome-msg" />
        </Field>
        <div className="form-row">
          <Field label="Ida" htmlFor="nv-ida" error={errs.dataInicio}>
            <DateField variant="form" id="nv-ida" label="Ida" value={start} onChange={(v) => { setStart(v); if (end && v && end < v) setEnd(''); }} rangeStart={start} rangeEnd={end} invalid={!!errs.dataInicio} describedBy="nv-ida-msg" />
          </Field>
          <Field label="Volta" htmlFor="nv-volta" error={dateOrder ?? errs.dataFim}>
            <DateField variant="form" id="nv-volta" label="Volta" value={end} onChange={setEnd} min={start || undefined} rangeStart={start} rangeEnd={end} align="right" invalid={!!(dateOrder ?? errs.dataFim)} describedBy="nv-volta-msg" />
          </Field>
        </div>
        <Field label="Orçamento total (R$)" htmlFor="nv-orc" helper="Opcional. Você pode ajustar depois na aba Orçamento." error={errs.orcamentoTotal}>
          <input id="nv-orc" type="number" inputMode="decimal" min={0} step="0.01" value={budget} onChange={(e) => setBudget(e.target.value)} />
        </Field>
        {(draft?.place || draft?.customPlace?.name) && (
          <Alert kind="info">
            {draft.place ? draft.place.name : draft.customPlace?.name}
            {!draft.place && draft.customPlace?.country ? `, ${draft.customPlace.country}` : ''} já entra no roteiro como primeiro destino.
          </Alert>
        )}
        <div className="form-actions">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" busy={create.isPending} disabled={name.trim().length < 2}>Criar viagem</Button>
        </div>
      </form>
      <TakeoffLoader
        open={launching}
        title={`Preparando ${name.trim() || 'sua viagem'}`}
        subtitle={draft?.place?.name ?? draft?.customPlace?.name ? `Destino: ${draft?.place?.name ?? draft?.customPlace?.name}` : undefined}
      />
    </Dialog>
  );
}
