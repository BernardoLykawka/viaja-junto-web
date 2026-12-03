import { useEffect, useRef, useState } from 'react';
import { Airplane, MapPin } from '@phosphor-icons/react';
import { usePrefersReducedMotion } from './HeroPlane';

/** Rota do voo: sai da esquerda, embaixo, faz uma curva e pousa no pin à direita. */
const ROUTE = 'M40 132 C 110 132, 120 40, 200 56 S 300 118, 360 52';
const DUR = '2.2s';
const MESSAGES = ['Arrumando as malas', 'Traçando a rota', 'Separando o orçamento', 'Montando o roteiro'];

/**
 * Tela de "decolagem" enquanto a viagem é criada: por cima de tudo (um <dialog> modal, acima até do formulário),
 * o avião voa pela rota e o rastro tracejado vai se desenhando atrás dele até o pin do destino.
 * Esc não fecha: ela some sozinha quando a API responde. Com "reduzir movimento", fica tudo parado.
 */
export function TakeoffLoader({ open, title, subtitle }: { open: boolean; title: string; subtitle?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const reduced = usePrefersReducedMotion();
  const [msg, setMsg] = useState(0);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setMsg(0);
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    }
    if (!open && d.open) {
      if (typeof d.close === 'function') d.close();
      else d.removeAttribute('open');
    }
  }, [open]);

  useEffect(() => {
    if (!open || reduced) return;
    const t = setInterval(() => setMsg((m) => (m + 1) % MESSAGES.length), 1100);
    return () => clearInterval(t);
  }, [open, reduced]);

  return (
    <dialog ref={ref} className="takeoff" aria-labelledby="takeoff-title" aria-busy="true" onCancel={(e) => e.preventDefault()}>
      {open && (
        <div className="takeoff-body">
          <svg className="takeoff-art" viewBox="0 0 400 170" fill="none" aria-hidden>
            <defs>
              {/* Máscara que revela o rastro tracejado no ritmo do avião. */}
              <mask id="takeoff-reveal" maskUnits="userSpaceOnUse">
                <path d={ROUTE} pathLength={1} stroke="#fff" strokeWidth="10" strokeLinecap="round" strokeDasharray="1" strokeDashoffset={reduced ? 0 : 1}>
                  {!reduced && (
                    <animate attributeName="stroke-dashoffset" values="1;0;0" keyTimes="0;0.82;1" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines="0.45 0 0.25 1;0 0 1 1" />
                  )}
                </path>
              </mask>
            </defs>
            <path className="takeoff-ghost" d={ROUTE} strokeWidth="2" strokeDasharray="2 8" strokeLinecap="round" />
            <path id="takeoff-route" className="takeoff-trail" d={ROUTE} strokeWidth="3" strokeDasharray="6 8" strokeLinecap="round" mask="url(#takeoff-reveal)" />
            <circle className="takeoff-origin" cx="40" cy="132" r="7" />
            <g className="takeoff-pin" transform="translate(360 52)">
              <ellipse cx="0" cy="2" rx="9" ry="3" className="takeoff-pin-shadow" />
              <g transform="translate(-16 -30)"><MapPin size={32} weight="fill" /></g>
            </g>
            {reduced ? (
              <g transform="translate(200 56) rotate(80)"><Airplane size={34} weight="fill" x={-17} y={-17} className="takeoff-plane" /></g>
            ) : (
              <g>
                <animateMotion dur={DUR} repeatCount="indefinite" rotate="auto" keyPoints="0;1;1" keyTimes="0;0.82;1" calcMode="spline" keySplines="0.45 0 0.25 1;0 0 1 1">
                  <mpath href="#takeoff-route" />
                </animateMotion>
                <animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;0.08;0.78;0.88;1" dur={DUR} repeatCount="indefinite" />
                {/* O ícone aponta para cima; o rotate="auto" trata "para a direita" como a frente. */}
                <g transform="rotate(90)"><Airplane size={34} weight="fill" x={-17} y={-17} className="takeoff-plane" /></g>
              </g>
            )}
          </svg>
          <h2 id="takeoff-title" className="type-headline-md takeoff-title">{title}</h2>
          {subtitle && <p className="type-body-md muted">{subtitle}</p>}
          {/* As frases trocam a cada segundo: decorativas para leitor de tela, que já ouviu o título. */}
          <p className="type-label-lg takeoff-msg" aria-hidden>
            <span key={msg} className="takeoff-msg-text">{MESSAGES[msg]}…</span>
          </p>
        </div>
      )}
    </dialog>
  );
}
