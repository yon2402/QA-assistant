import { useMemo, useState } from 'react';
import type { CasoPrueba } from '../types';
import { Icon } from './Icons';
import { RiesgoBadge, RIESGO_COLOR, RIESGO_LABEL } from './Badges';

// Puntaje de riesgo de cada nivel, el mismo de la matriz impacto × probabilidad
// (crítico 9, alto 6, medio 3–4, bajo 1–2).
const PESO: Record<string, number> = { CRITICO: 9, ALTO: 6, MEDIO: 4, BAJO: 2 };
const ORDEN_RIESGO = ['CRITICO', 'ALTO', 'MEDIO', 'BAJO'];
const ATAJOS_NIVEL = [
  { label: 'Solo críticos', niveles: ['CRITICO'] },
  { label: 'Críticos y altos', niveles: ['CRITICO', 'ALTO'] },
  { label: 'Todos los niveles', niveles: ['CRITICO', 'ALTO', 'MEDIO', 'BAJO'] },
];
const ORDEN_PRIORIDAD: Record<string, number> = { CRITICA: 0, ALTA: 1, MEDIA: 2, BAJA: 3 };

/** Plan fijado para el día: casos en orden y los que ya se marcaron hoy. */
export interface PlanHoy {
  fecha: string;
  creado: string;
  ids: string[];
  hechos: string[];
  /** false mientras el QA elige qué casos entran; true al pulsar "Empezar ejecución". */
  iniciado: boolean;
  /** Hora en que el QA confirmó "Terminar por hoy" (ISO). */
  cerrado?: string | null;
}

/** Orden del plan: riesgo, prioridad, re-pruebas primero y luego los más cortos. */
export function compararCasos(a: CasoPrueba, b: CasoPrueba) {
  return (
    ORDEN_RIESGO.indexOf(a.riesgo) - ORDEN_RIESGO.indexOf(b.riesgo) ||
    (ORDEN_PRIORIDAD[a.prioridad] ?? 9) - (ORDEN_PRIORIDAD[b.prioridad] ?? 9) ||
    (a.resultado_ejecucion === 'FALLIDO' ? -1 : 0) - (b.resultado_ejecucion === 'FALLIDO' ? -1 : 0) ||
    a.tiempo_estimado_minutos - b.tiempo_estimado_minutos
  );
}

export function fmtMin(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/**
 * Planificador de ejecución: dado el tiempo disponible, arma el plan que cubre
 * el mayor riesgo posible. Regla (fácil de explicar): primero los críticos,
 * luego los altos, medios y bajos; dentro de cada nivel, mayor prioridad y
 * menor duración primero. Si un caso no cabe en el tiempo restante, se salta y
 * se intenta con el siguiente.
 */
interface Props {
  casos: CasoPrueba[];
  planHoy: PlanHoy | null;
  onAbrirCaso: (c: CasoPrueba) => void;
  onEjecutar: (ids: string[]) => void;
  onContinuar: () => void;
  onDescartar: () => void;
}

function TarjetaPlanHoy({
  casos,
  planHoy,
  onContinuar,
  onDescartar,
}: {
  casos: CasoPrueba[];
  planHoy: PlanHoy;
  onContinuar: () => void;
  onDescartar: () => void;
}) {
  const lista = planHoy.ids.map((id) => casos.find((c) => c.id === id)).filter(Boolean) as CasoPrueba[];
  const hechos = lista.filter((c) => planHoy.hechos.includes(c.id));
  const total = lista.reduce((s, c) => s + c.tiempo_estimado_minutos, 0);
  const restante = lista.filter((c) => !planHoy.hechos.includes(c.id)).reduce((s, c) => s + c.tiempo_estimado_minutos, 0);
  const pct = lista.length ? Math.round((hechos.length / lista.length) * 100) : 0;
  const aprobados = hechos.filter((c) => c.resultado_ejecucion === 'APROBADO').length;
  const fallidos = hechos.filter((c) => c.resultado_ejecucion === 'FALLIDO').length;
  const terminado = !!planHoy.cerrado || (planHoy.iniciado && lista.length > 0 && hechos.length === lista.length);
  const preparando = !planHoy.iniciado && !planHoy.cerrado;
  const hora = new Date(planHoy.creado).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });

  return (
    <section className="card plan-hoy">
      <div className="plan-hoy-head">
        <div className={`plan-hoy-icon ${terminado ? 'plan-hoy-icon-ok' : ''}`}>
          <Icon name={terminado ? 'checkCircle' : 'list'} size={20} />
        </div>
        <div className="plan-hoy-title">
          <h3>
            {planHoy.cerrado
              ? 'Terminaste por hoy'
              : preparando
                ? 'Plan de hoy en preparación'
                : terminado
                  ? 'Plan de hoy completado'
                  : 'Tu plan de hoy'}
          </h3>
          <p className="card-sub">
            Guardado a las {hora} · {lista.length} casos · {fmtMin(total)}
          </p>
        </div>
        <div className="plan-hoy-actions">
          <button className="btn btn-primary" onClick={onContinuar}>
            <Icon name="chevronRight" size={16} />{' '}
            {planHoy.cerrado
              ? 'Ver resumen del día'
              : preparando
                ? 'Elegir casos'
                : terminado
                  ? 'Ver el plan'
                  : hechos.length
                    ? 'Continuar ejecución'
                    : 'Ir a ejecutar'}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={onDescartar}>
            Descartar
          </button>
        </div>
      </div>
      {preparando ? (
        <p className="plan-hoy-nota">
          Marca cuáles casos sí vas a ejecutar hoy y cuáles no; luego pulsa <strong>Empezar ejecución</strong>.
        </p>
      ) : (
        <>
      <div className="meter meter-lg" role="img" aria-label={`Avance ${pct} %`}>
        <div className="meter-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="plan-hoy-stats">
        <span>
          <strong>
            {hechos.length}/{lista.length}
          </strong>{' '}
          ejecutados
        </span>
        <span className="plan-hoy-ok">{aprobados} aprobados</span>
        <span className="plan-hoy-ko">{fallidos} fallidos</span>
        <span>{restante > 0 ? `Quedan ${fmtMin(restante)}` : 'Sin pendientes'}</span>
      </div>
        </>
      )}
    </section>
  );
}

export function PlanEjecucion({ casos, planHoy, onAbrirCaso, onEjecutar, onContinuar, onDescartar }: Props) {
  const [incluirAprobados, setIncluirAprobados] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [verFuera, setVerFuera] = useState(false);
  // Niveles de riesgo que el QA quiere incluir en el plan.
  const [niveles, setNiveles] = useState<Set<string>>(() => new Set(ORDEN_RIESGO));

  // Casos que se pueden ejecutar (sin los aprobados, salvo que se pidan).
  const base = useMemo(
    () => casos.filter((c) => incluirAprobados || c.resultado_ejecucion !== 'APROBADO').sort(compararCasos),
    [casos, incluirAprobados],
  );
  // Solo los niveles de riesgo elegidos.
  const elegibles = useMemo(() => base.filter((c) => niveles.has(c.riesgo)), [base, niveles]);

  const resumenNivel = ORDEN_RIESGO.map((r) => {
    const lista = base.filter((c) => c.riesgo === r);
    return { r, n: lista.length, min: lista.reduce((s, c) => s + c.tiempo_estimado_minutos, 0) };
  });

  function toggleNivel(r: string) {
    setNiveles((prev) => {
      const n = new Set(prev);
      if (n.has(r)) n.delete(r);
      else n.add(r);
      return n;
    });
  }
  const sinNiveles = niveles.size === 0;
  const criticosExcluidos = !sinNiveles && !niveles.has('CRITICO') && base.some((c) => c.riesgo === 'CRITICO');

  const totalMin = elegibles.reduce((s, c) => s + c.tiempo_estimado_minutos, 0);
  const sumaHasta = (niveles: string[]) =>
    elegibles.filter((c) => niveles.includes(c.riesgo)).reduce((s, c) => s + c.tiempo_estimado_minutos, 0);
  const maxSlider = Math.max(15, Math.ceil(totalMin / 5) * 5);

  const [disponible, setDisponible] = useState(() => Math.min(240, maxSlider));
  const tiempo = Math.min(disponible, maxSlider);

  const { plan, fuera, usado } = useMemo(() => {
    const plan: CasoPrueba[] = [];
    const fuera: CasoPrueba[] = [];
    let usado = 0;
    for (const c of elegibles) {
      if (usado + c.tiempo_estimado_minutos <= tiempo) {
        plan.push(c);
        usado += c.tiempo_estimado_minutos;
      } else {
        fuera.push(c);
      }
    }
    return { plan, fuera, usado };
  }, [elegibles, tiempo]);

  const riesgoTotal = elegibles.reduce((s, c) => s + (PESO[c.riesgo] ?? 0), 0);
  const riesgoCubierto = plan.reduce((s, c) => s + (PESO[c.riesgo] ?? 0), 0);
  const pctRiesgo = riesgoTotal ? Math.round((riesgoCubierto / riesgoTotal) * 100) : 0;

  const porNivel = ORDEN_RIESGO.map((r) => ({
    r,
    total: elegibles.filter((c) => c.riesgo === r).length,
    enPlan: plan.filter((c) => c.riesgo === r).length,
  })).filter((n) => n.total > 0);

  const criticos = porNivel.find((n) => n.r === 'CRITICO');
  const faltanCriticos = criticos && criticos.enPlan < criticos.total;
  const minCriticos = sumaHasta(['CRITICO']);

  const presets = [
    { label: '1 h', min: 60 },
    { label: '2 h', min: 120 },
    { label: 'Media jornada', min: 240 },
    { label: 'Jornada completa', min: 480 },
  ]
    .filter((p) => p.min < totalMin)
    .concat(totalMin > 0 ? [{ label: 'Todo lo elegido', min: totalMin }] : []);

  async function copiarPlan() {
    const lineas = [
      `Plan de ejecución — ${fmtMin(usado)} de ${fmtMin(tiempo)} disponibles · riesgo cubierto ${pctRiesgo} %`,
      '',
      ...plan.map(
        (c, i) =>
          `${i + 1}. ${c.codigo} [${RIESGO_LABEL[c.riesgo]}] ${c.nombre} (${c.tiempo_estimado_minutos} min)${c.resultado_ejecucion === 'FALLIDO' ? ' — re-prueba' : ''}`,
      ),
    ];
    if (fuera.length) lineas.push('', `Quedan fuera: ${fuera.map((c) => c.codigo).join(', ')}`);
    try {
      await navigator.clipboard.writeText(lineas.join('\n'));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  const tarjetaHoy = planHoy ? (
    <TarjetaPlanHoy casos={casos} planHoy={planHoy} onContinuar={onContinuar} onDescartar={onDescartar} />
  ) : null;
  const planIds = plan.map((c) => c.id);
  const esElPlanDeHoy = !!planHoy && planHoy.ids.length === planIds.length && planHoy.ids.every((id, i) => id === planIds[i]);

  if (base.length === 0) {
    return (
      <section className="plan">
        {tarjetaHoy}
      <div className="card empty-state empty-state-sm">
        <div className="empty-icon">
          <Icon name="checkCircle" size={26} />
        </div>
        <h3>Todo está aprobado</h3>
        <p>No quedan casos pendientes ni fallidos por ejecutar.</p>
        <button className="link-btn" onClick={() => setIncluirAprobados(true)}>
          Incluir también los casos aprobados
        </button>
      </div>
      </section>
    );
  }

  let acumulado = 0;

  return (
    <section className="plan">
      {tarjetaHoy}
      {planHoy && <h3 className="plan-subtitle">¿Quieres armar otro plan?</h3>}
      <div className="card">
        <div className="num-title">
          <span className="num">1</span>
          <div>
            <h3>¿Qué quieres probar?</h3>
            <p className="card-sub">Marca los niveles de riesgo que entran al plan. Puedes elegir varios.</p>
          </div>
        </div>
        <div className="niveles-grid" role="group" aria-label="Niveles de riesgo a incluir">
          {resumenNivel.map(({ r, n, min }) => {
            const on = niveles.has(r);
            return (
              <button
                key={r}
                className={`nivel-opcion ${on ? 'nivel-on' : ''}`}
                onClick={() => toggleNivel(r)}
                aria-pressed={on}
                disabled={n === 0}
                style={{ ['--nivel' as string]: RIESGO_COLOR[r] }}
              >
                <span className="nivel-check">{on && <Icon name="check" size={13} />}</span>
                <span className="nivel-texto">
                  <strong>{RIESGO_LABEL[r]}</strong>
                  <span>
                    {n} {n === 1 ? 'caso' : 'casos'} · {fmtMin(min)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="plan-options">
          <div className="chips">
            {ATAJOS_NIVEL.map((a) => {
              const disponibles = a.niveles.filter((r) => base.some((c) => c.riesgo === r));
              const activo = disponibles.length === niveles.size && disponibles.every((r) => niveles.has(r));
              return (
                <button
                  key={a.label}
                  className={`chip ${activo ? 'chip-on' : ''}`}
                  onClick={() => setNiveles(new Set(disponibles))}
                  disabled={disponibles.length === 0}
                >
                  {a.label}
                </button>
              );
            })}
            <button className="chip" onClick={() => setNiveles(new Set())} disabled={sinNiveles}>
              Quitar todos
            </button>
          </div>
          <label className="check">
            <input type="checkbox" checked={incluirAprobados} onChange={(e) => setIncluirAprobados(e.target.checked)} />
            Incluir casos ya aprobados
          </label>
        </div>
        {criticosExcluidos && (
          <div className="alert alert-warn alert-inline">
            <Icon name="alert" size={16} />
            Dejaste fuera los casos críticos. Son los que más daño causan si fallan.
          </div>
        )}
      </div>

      {sinNiveles ? (
        <div className="card empty-state empty-state-sm">
          <div className="empty-icon">
            <Icon name="info" size={24} />
          </div>
          <h3>No has elegido ningún nivel</h3>
          <p>Marca al menos un nivel de riesgo arriba para calcular el tiempo y el orden de ejecución.</p>
        </div>
      ) : (
        <>
      <div className="card plan-control">
        <div className="plan-control-head">
          <div className="num-title">
            <span className="num">2</span>
            <div>
              <h3>¿Cuánto tiempo tienes hoy?</h3>
              <p className="card-sub">Mueve la barra o elige una opción rápida.</p>
            </div>
          </div>
          <div className="plan-tiempo">{fmtMin(tiempo)}</div>
        </div>

        <input
          type="range"
          className="plan-slider"
          min={15}
          max={maxSlider}
          step={5}
          value={tiempo}
          onChange={(e) => setDisponible(Number(e.target.value))}
          aria-label="Tiempo disponible para ejecutar pruebas"
        />
        <div className="plan-slider-scale">
          <span>15 min</span>
          <span>{fmtMin(maxSlider)}</span>
        </div>

        <div className="plan-options">
          <div className="chips">
            {presets.map((p) => (
              <button
                key={p.label}
                className={`chip ${tiempo === p.min ? 'chip-on' : ''}`}
                onClick={() => setDisponible(p.min)}
              >
                {p.label} {p.label !== fmtMin(p.min) && <span>{fmtMin(p.min)}</span>}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="num-title">
          <span className="num">3</span>
          <div>
            <h3>Esto es lo que alcanzas a probar</h3>
            <p className="card-sub">Van primero los casos de mayor riesgo: críticos, altos, medios y bajos.</p>
          </div>
        </div>
        <p className="plan-frase">
          En <strong>{fmtMin(tiempo)}</strong> alcanzas{' '}
          <strong>
            {plan.length} de {elegibles.length} casos
          </strong>{' '}
          y cubres el <strong>{pctRiesgo} %</strong> del riesgo.
        </p>
        <div className="meter meter-lg" role="img" aria-label={`Riesgo cubierto ${pctRiesgo} %`}>
          <div className="meter-fill" style={{ width: `${pctRiesgo}%` }} />
        </div>
        <div className="plan-niveles plan-niveles-flat">
          {porNivel.map((n) => (
            <span key={n.r} className="plan-nivel-txt">
              <span className="pill-dot" style={{ background: RIESGO_COLOR[n.r] }} />
              {RIESGO_LABEL[n.r]}: <strong>{n.enPlan}</strong> de {n.total}
            </span>
          ))}
        </div>
        {faltanCriticos ? (
          <div className="alert alert-warn alert-inline">
            <Icon name="alert" size={16} />
            No alcanzas a cubrir todos los casos críticos. Necesitas al menos {fmtMin(minCriticos)}.
          </div>
        ) : fuera.length === 0 ? (
          <div className="alert alert-ok alert-inline">
            <Icon name="checkCircle" size={16} />
            Te alcanza para ejecutar todos los casos.
          </div>
        ) : null}
      </div>

      <section className="card card-flush">
        <div className="toolbar">
          <div className="num-title">
            <span className="num">4</span>
            <div>
              <h3>Orden sugerido</h3>
              <p className="card-sub">Si te sirve, prepara tu plan de hoy. Luego podrás quitar o agregar casos.</p>
            </div>
          </div>
          <div className="toolbar-actions">
            <button className="btn btn-ghost btn-sm" onClick={copiarPlan} disabled={plan.length === 0}>
              <Icon name={copiado ? 'check' : 'list'} size={15} /> {copiado ? 'Copiado' : 'Copiar'}
            </button>
            {esElPlanDeHoy ? (
              <button className="btn btn-ghost btn-sm" onClick={onContinuar}>
                <Icon name="checkCircle" size={15} /> Ya es tu plan de hoy
              </button>
            ) : (
              <button className="btn btn-primary" onClick={() => onEjecutar(planIds)} disabled={plan.length === 0}>
                <Icon name="zap" size={16} /> {planHoy ? 'Reemplazar plan de hoy' : 'Preparar plan de hoy'}
              </button>
            )}
          </div>
        </div>
        {plan.length === 0 ? (
          <div className="empty-state empty-state-sm">
            <p>Ningún caso cabe en {fmtMin(tiempo)}. Aumenta el tiempo disponible.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 40 }}>#</th>
                <th>Caso</th>
                <th>Riesgo</th>
                <th className="num">Duración</th>
                <th className="num">Termina en</th>
              </tr>
            </thead>
            <tbody>
              {plan.map((c, i) => {
                acumulado += c.tiempo_estimado_minutos;
                return (
                  <tr key={c.id} className="row-link" onClick={() => onAbrirCaso(c)}>
                    <td className="muted">{i + 1}</td>
                    <td>
                      <span className="row-title">
                        <span className="caso-code">{c.codigo}</span> {c.nombre}
                      </span>
                      {c.resultado_ejecucion === 'FALLIDO' && <span className="tag tag-red">Re-prueba</span>}
                    </td>
                    <td>
                      <RiesgoBadge riesgo={c.riesgo} />
                    </td>
                    <td className="num nowrap">{c.tiempo_estimado_minutos} min</td>
                    <td className="num nowrap muted">{fmtMin(acumulado)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {fuera.length > 0 && (
        <section className="card">
          <button className="link-btn" onClick={() => setVerFuera((v) => !v)}>
            <Icon name={verFuera ? 'chevronDown' : 'chevronRight'} size={16} />
            Quedan fuera del plan ({fuera.length})
          </button>
          {verFuera && (
            <ul className="plan-fuera">
              {fuera.map((c) => (
                <li key={c.id}>
                  <button className="plan-fuera-item" onClick={() => onAbrirCaso(c)}>
                    <span className="pill-dot" style={{ background: RIESGO_COLOR[c.riesgo] }} />
                    <span className="caso-code">{c.codigo}</span>
                    <span className="plan-fuera-name">{c.nombre}</span>
                    <span className="muted nowrap">{c.tiempo_estimado_minutos} min</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
        </>
      )}
    </section>
  );
}
