import { useId, useMemo, useState, type ReactNode } from 'react';
import { ArrowsClockwise, MagnifyingGlass, MapPin, type Icon } from '@phosphor-icons/react';
import { FadeImg } from './FadeImg';

export interface CatalogOption {
  id: number;
  title: string;
  /** Linha de apoio: cidade e país, tipo e bairro… */
  subtitle: string;
  photoUrl: string | null;
  /** Ícone quando não há foto. */
  icon?: Icon;
  /** À direita: preço, nota… */
  meta?: ReactNode;
  /** Etiqueta extra, ex.: "Já no roteiro". */
  tag?: string;
  /** Texto extra que a busca também considera (categoria, tipo, país…). */
  keywords?: string;
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Escolha obrigatória a partir do catálogo: uma busca com a foto de cada opção. Depois de escolher, a lista
 * some e fica só o cartão do item (com "Trocar"); nome, lugar e tipo vêm do catálogo e não são editáveis.
 */
export function CatalogPicker({ label, options, selectedId, onSelect, placeholder, emptyText, loading }: {
  label: string;
  options: CatalogOption[];
  selectedId: number | null;
  onSelect: (id: number | null) => void;
  placeholder: string;
  emptyText: string;
  loading?: boolean;
}) {
  const [q, setQ] = useState('');
  const inputId = useId();
  const listId = useId();
  const selected = options.find((o) => o.id === selectedId) ?? null;
  const filtered = useMemo(() => {
    const t = norm(q);
    return t ? options.filter((o) => norm(`${o.title} ${o.subtitle} ${o.keywords ?? ''}`).includes(t)) : options;
  }, [q, options]);

  if (selected) {
    return (
      <div className="field">
        <span className="type-label-md">{label}</span>
        <div className="catalog-chosen">
          <Thumb option={selected} size={72} />
          <div className="catalog-text">
            <p className="type-title-md">{selected.title}</p>
            <p className="type-body-sm muted">{selected.subtitle}</p>
            {selected.meta && <div className="type-body-sm">{selected.meta}</div>}
          </div>
          <button type="button" className="button button-compact type-label-md" onClick={() => onSelect(null)}>
            <ArrowsClockwise size={16} aria-hidden /> Trocar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="field">
      <label htmlFor={inputId} className="type-label-md">{label}</label>
      <div className="catalog-search">
        <MagnifyingGlass size={20} aria-hidden />
        <input id={inputId} value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} autoComplete="off" aria-controls={listId} />
      </div>
      <ul id={listId} className="catalog-list" aria-label={label} aria-busy={loading}>
        {loading && <li className="type-body-sm muted catalog-empty">Carregando o catálogo…</li>}
        {!loading && options.length === 0 && <li className="type-body-sm muted catalog-empty">{emptyText}</li>}
        {!loading && options.length > 0 && filtered.length === 0 && <li className="type-body-sm muted catalog-empty">Nada encontrado para “{q}”.</li>}
        {filtered.map((o) => (
          <li key={o.id}>
            <button type="button" className="catalog-option" onClick={() => { onSelect(o.id); setQ(''); }}>
              <Thumb option={o} size={56} />
              <span className="catalog-text">
                <span className="type-title-md">{o.title}</span>
                <span className="type-body-sm muted">{o.subtitle}</span>
              </span>
              {o.tag && <span className="badge badge-planning type-label-sm">{o.tag}</span>}
              {o.meta && <span className="type-body-sm catalog-meta">{o.meta}</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Thumb({ option, size }: { option: CatalogOption; size: number }) {
  const I = option.icon ?? MapPin;
  return option.photoUrl ? (
    <FadeImg className="catalog-thumb" src={option.photoUrl} width={size * 3} alt="" style={{ width: size, height: size }} />
  ) : (
    <span className="catalog-thumb cat-icon" style={{ width: size, height: size }}><I size={size / 2.4} aria-hidden /></span>
  );
}

/** Dados fixos que vêm do catálogo, mostrados só para leitura (ex.: tipo e endereço). */
export function ReadOnlyFacts({ items }: { items: { label: string; value: string | null | undefined }[] }) {
  const shown = items.filter((i) => i.value);
  if (shown.length === 0) return null;
  return (
    <dl className="readonly-facts">
      {shown.map((i) => (
        <div key={i.label}>
          <dt className="type-label-sm muted">{i.label}</dt>
          <dd className="type-body-md">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}
