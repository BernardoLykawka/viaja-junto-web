import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { CalendarBlank, CaretLeft, CaretRight } from '@phosphor-icons/react';

const MONTHS_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const WEEKDAYS_PT = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

const pad2 = (n: number) => String(n).padStart(2, '0');

/** "YYYY-MM-DD" -> "dd/mm/aaaa" */
export function isoToBr(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

/** "dd/mm/aaaa" -> "YYYY-MM-DD" se for uma data válida no calendário, senão null. */
export function brToIso(text: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) return null;
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/** Aplica máscara progressiva "dd/mm/aaaa" conforme o usuário digita números. */
export function formatDateInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function initialViewMonth(value: string, min?: string): { year: number; month: number } {
  const ref = value || min || todayIso();
  const m = /^(\d{4})-(\d{2})/.exec(ref);
  if (m) return { year: Number(m[1]), month: Number(m[2]) - 1 };
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

interface DateFieldProps {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  /** Último dia aceito ("YYYY-MM-DD"), ex.: check-in dentro das datas do destino. */
  max?: string;
  /**
   * "search" (padrão): campo da barra de busca do Início, com o rótulo dentro.
   * "form": caixa igual aos outros campos de formulário; o rótulo vem do <Field htmlFor={id}> em volta.
   */
  variant?: 'search' | 'form';
  /** id do campo de texto (variante "form"), para o <label htmlFor> do Field. */
  id?: string;
  /** Erro vindo do formulário (borda vermelha e aria-invalid). */
  invalid?: boolean;
  describedBy?: string;
  rangeStart?: string;
  rangeEnd?: string;
  align?: 'left' | 'right';
  noBorderRight?: boolean;
}

/**
 * Campo de data no tema ViajaJunto:
 * - Clicar no ícone circular de calendário abre/fecha o calendário temático.
 * - Clicar no texto permite digitar diretamente no formato dd/mm/aaaa.
 */
export function DateField({
  label,
  value,
  onChange,
  min,
  rangeStart,
  rangeEnd,
  align = 'left',
  noBorderRight = false,
  max,
  variant = 'search',
  id,
  invalid: externalInvalid = false,
  describedBy,
}: DateFieldProps) {
  const [text, setText] = useState(() => isoToBr(value));
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => initialViewMonth(value, min));
  const [invalid, setInvalid] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  // Variante de formulário: o calendário fica "fixed" (os diálogos rolam por dentro e cortariam o calendário),
  // logo abaixo do campo, ou acima dele quando não há espaço embaixo.
  const [fixedPos, setFixedPos] = useState<{ top: number; left: number } | null>(null);
  useEffect(() => {
    if (!open || variant !== 'form') return;
    const place = () => {
      const r = wrapRef.current?.getBoundingClientRect();
      if (!r) return;
      const w = Math.min(284, window.innerWidth - 32);
      const h = 330;
      const below = window.innerHeight - r.bottom;
      const top = below < h + 12 && r.top > below ? Math.max(8, r.top - h - 6) : r.bottom + 6;
      const left = Math.min(Math.max(16, align === 'right' ? r.right - w : r.left), window.innerWidth - w - 16);
      setFixedPos({ top, left });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, variant, align]);
  const autoId = useId();
  const inputId = id ?? autoId;
  const inBounds = (iso: string) => (!min || iso >= min) && (!max || iso <= max);
  const popId = useId();
  const today = useMemo(todayIso, []);

  // Sincroniza o texto exibido caso o valor mude por fora (ex.: limpar ou ajustar Volta).
  useEffect(() => {
    setText(isoToBr(value));
    setInvalid(false);
  }, [value]);

  // Fecha ao clicar fora ou pressionar Esc.
  useEffect(() => {
    if (!open) return;
    const onOutside = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggleCalendar = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) setView(initialViewMonth(value, min));
      return next;
    });
  };

  const handleTyping = (raw: string) => {
    const formatted = formatDateInput(raw);
    setText(formatted);
    if (!formatted) {
      setInvalid(false);
      onChange('');
      return;
    }
    if (formatted.length === 10) {
      const iso = brToIso(formatted);
      if (iso && inBounds(iso)) {
        setInvalid(false);
        onChange(iso);
        setView({ year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)) - 1 });
      } else {
        setInvalid(true);
      }
    } else {
      setInvalid(false);
    }
  };

  const handleBlur = () => {
    if (!text.trim()) {
      setInvalid(false);
      return;
    }
    const iso = brToIso(text);
    if (iso && inBounds(iso)) {
      setInvalid(false);
      if (iso !== value) onChange(iso);
    } else {
      // Restaura o último valor válido se o usuário deixou uma data incompleta/inválida.
      setText(isoToBr(value));
      setInvalid(false);
    }
  };

  const shiftMonth = (delta: number) => {
    setView(({ year, month }) => {
      const dt = new Date(year, month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });
  };

  const days = useMemo(() => {
    const firstWeekday = new Date(view.year, view.month, 1).getDay();
    const totalDays = new Date(view.year, view.month + 1, 0).getDate();
    const cells: ({ iso: string; day: number } | null)[] = Array(firstWeekday).fill(null);
    for (let d = 1; d <= totalDays; d++) {
      cells.push({ iso: `${view.year}-${pad2(view.month + 1)}-${pad2(d)}`, day: d });
    }
    return cells;
  }, [view.year, view.month]);

  const pickDay = (iso: string) => {
    onChange(iso);
    setText(isoToBr(iso));
    setInvalid(false);
    setOpen(false);
  };

  const todayYear = Number(today.slice(0, 4));
  const todayMonth = Number(today.slice(5, 7)) - 1;
  const showToday = view.year === todayYear && view.month === todayMonth && inBounds(today);
  const showFooter = showToday || Boolean(value);

  const popover = open && (
    <div
      id={popId}
      className={`date-popover${align === 'right' ? ' align-right' : ''}${variant === 'form' ? ' is-fixed' : ''}`}
      style={variant === 'form' ? (fixedPos ? { top: fixedPos.top, left: fixedPos.left } : { visibility: 'hidden' }) : undefined}
      role="dialog"
      aria-label={`Calendário de ${label}`}
    >
      <div className="date-popover-head">
        <button
          type="button"
          className="date-nav-btn"
          onClick={() => shiftMonth(-1)}
          aria-label="Mês anterior"
        >
          <CaretLeft size={16} weight="bold" aria-hidden />
        </button>
        <span className="type-label-md date-popover-title">
          {MONTHS_PT[view.month]} {view.year}
        </span>
        <button
          type="button"
          className="date-nav-btn"
          onClick={() => shiftMonth(1)}
          aria-label="Próximo mês"
        >
          <CaretRight size={16} weight="bold" aria-hidden />
        </button>
      </div>
  
      <div className="date-grid date-weekdays" aria-hidden>
        {WEEKDAYS_PT.map((w, i) => (
          <span key={i} className="type-label-sm muted">{w}</span>
        ))}
      </div>
  
      <div className="date-grid" role="grid" aria-label={`${MONTHS_PT[view.month]} de ${view.year}`}>
        {days.map((cell, idx) => {
          if (!cell) return <span key={`blank-${idx}`} className="date-cell date-cell-blank" aria-hidden />;
          const disabled = !inBounds(cell.iso);
          const selected = cell.iso === value;
          const isToday = cell.iso === today;
          const inRange = Boolean(rangeStart && rangeEnd && cell.iso > rangeStart && cell.iso < rangeEnd);
          const isRangeEdge = Boolean(rangeStart && rangeEnd && (cell.iso === rangeStart || cell.iso === rangeEnd));
          return (
            <button
              key={cell.iso}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              aria-label={`${cell.day} de ${MONTHS_PT[view.month]} de ${view.year}`}
              className={`date-cell type-body-sm${selected ? ' selected' : ''}${isToday ? ' today' : ''}${inRange ? ' in-range' : ''}${isRangeEdge && !selected ? ' range-edge' : ''}`}
              onPointerDown={(e) => {
                if (disabled) return;
                e.preventDefault();
                pickDay(cell.iso);
              }}
              onClick={() => {
                if (!disabled) pickDay(cell.iso);
              }}
            >
              {cell.day}
            </button>
          );
        })}
      </div>
  
      {showFooter && (
        <div className="date-popover-foot">
          {showToday ? (
            <button
              type="button"
              className="date-foot-btn type-label-sm"
              onClick={() => pickDay(today)}
            >
              Hoje
            </button>
          ) : <span />}
          {value && (
            <button
              type="button"
              className="date-foot-btn muted type-label-sm"
              onClick={() => {
                onChange('');
                setText('');
                setOpen(false);
              }}
            >
              Limpar
            </button>
          )}
        </div>
      )}
    </div>
  );

  const textInput = (
    <input
      id={inputId}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder="dd/mm/aaaa"
      maxLength={10}
      className={variant === 'form' ? 'date-input-text' : 'bare type-body-sm'}
      aria-invalid={invalid || externalInvalid || undefined}
      aria-describedby={describedBy}
      value={text}
      onChange={(e) => handleTyping(e.target.value)}
      onBlur={handleBlur}
    />
  );

  const calendarButton = (
    <button
      type="button"
      className={variant === 'form' ? 'date-input-btn' : 'field-icon date-icon-btn'}
      onClick={toggleCalendar}
      aria-label={`Abrir calendário de ${label}`}
      aria-expanded={open}
      aria-controls={popId}
    >
      <CalendarBlank size={20} aria-hidden />
    </button>
  );

  if (variant === 'form') {
    return (
      <div className={`date-input${open ? ' is-open' : ''}`} ref={wrapRef}>
        {textInput}
        {calendarButton}
        {popover}
      </div>
    );
  }

  return (
    <div
      className={`search-field date-field${open ? ' is-open' : ''}`}
      style={noBorderRight ? { borderRight: 0 } : undefined}
      ref={wrapRef}
    >
      {calendarButton}

      <label className="field-text" htmlFor={inputId}>
        <span className="type-label-md">{label}</span>
        {textInput}
      </label>

      {popover}
    </div>
  );
}
