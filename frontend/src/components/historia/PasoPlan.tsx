import { useEffect, useRef, useState } from 'react';
import type { CasoPrueba } from '../../types';
import { CasoCard } from '../CasoCard';
import { ConfirmDialog } from '../ConfirmDialog';
import { Icon } from '../Icons';
import { RIESGO_COLOR, RIESGO_LABEL } from '../Badges';
import { PlanEjecucion, fmtMin } from '../PlanEjecucion';
import type { PlanHoy } from '../PlanEjecucion';
import { PreparaPlan } from '../PreparaPlan';
import { nuevoPlanHoy } from '../../lib/planHoy';

type Vista = 'armar' | 'preparar' | 'ejecutar' | 'cerrado';

interface Props {
  titulo: string;
  casos: CasoPrueba[];
  planHoy: PlanHoy | null;
  onPlanChange: (plan: PlanHoy | null) => void;
  onCasoUpdated: (c: CasoPrueba) => void;
  onAbrirCaso: (c: CasoPrueba) => void;
  onVerResultados: () => void;
}

const vistaInicial = (p: PlanHoy | null): Vista =>
  !p ? 'armar' : p.cerrado ? 'cerrado' : p.iniciado ? 'ejecutar' : 'preparar';

function FilaCaso({ caso, onClick }: { caso: CasoPrueba; onClick: () => void }) {
  return (
    <li>
      <button className="plan-fuera-item" onClick={onClick}>
        <span className="pill-dot" style={{ background: RIESGO_COLOR[caso.riesgo] }} />
        <span className="caso-code">{caso.codigo}</span>
        <span className="plan-fuera-name">{caso.nombre}</span>
        <span className="muted nowrap">Riesgo {RIESGO_LABEL[caso.riesgo]?.toLowerCase()}</span>
      </button>
    </li>
  );
}

/**
 * Paso 3: plan de hoy, en cuatro momentos que se ven uno a la vez:
 * armar (cuánto tiempo hay) → preparar (qué casos sí y cuáles no) →
 * ejecutar → terminar por hoy (resumen del día).
 */
export function PasoPlan({ titulo, casos, planHoy, onPlanChange, onCasoUpdated, onAbrirCaso, onVerResultados }: Props) {
  const [vista, setVista] = useState<Vista>(() => vistaInicial(planHoy));
  const [abiertos, setAbiertos] = useState<Set<string>>(new Set());
  const [foco, setFoco] = useState<string | null>(null);
  const [confirmarCierre, setConfirmarCierre] = useState(false);
  const [verListos, setVerListos] = useState(true);
  const [copiado, setCopiado] = useState(false);

  // Si el plan se descarta vuelve al inicio; si el plan guardado llega después
  // de montar (al recargar la página), se abre en el momento en que quedó.
  const habiaPlan = useRef(!!planHoy);
  useEffect(() => {
    if (!planHoy) setVista('armar');
    else if (!habiaPlan.current) setVista(vistaInicial(planHoy));
    habiaPlan.current = !!planHoy;
  }, [planHoy]);

  useEffect(() => {
    if (!foco) return;
    const t = window.setTimeout(() => {
      document.getElementById(`plan-caso-${foco}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setFoco(null);
    }, 120);
    return () => window.clearTimeout(t);
  }, [foco]);

  const hechos = planHoy?.hechos ?? [];
  const casosPlan = planHoy ? (planHoy.ids.map((id) => casos.find((c) => c.id === id)).filter(Boolean) as CasoPrueba[]) : [];
  const numero = (id: string) => (planHoy ? planHoy.ids.indexOf(id) + 1 : 0);
  const porHacer = casosPlan.filter((c) => !hechos.includes(c.id));
  const listos = casosPlan.filter((c) => hechos.includes(c.id));
  const restante = porHacer.reduce((s, c) => s + c.tiempo_estimado_minutos, 0);
  const pct = casosPlan.length ? Math.round((listos.length / casosPlan.length) * 100) : 0;
  const aprobadosHoy = listos.filter((c) => c.resultado_ejecucion === 'APROBADO');
  const fallidosHoy = listos.filter((c) => c.resultado_ejecucion === 'FALLIDO');

  // Al marcar el caso abierto como Pasó/Falló, se abre solo el siguiente pendiente.
  const hechosPrevios = useRef<string[]>(hechos);
  useEffect(() => {
    const antes = hechosPrevios.current;
    hechosPrevios.current = hechos;
    if (vista !== 'ejecutar') return;
    const nuevo = hechos.find((id) => !antes.includes(id));
    if (!nuevo || !abiertos.has(nuevo)) return;
    const sig = planHoy?.ids.find((id) => !hechos.includes(id) && casos.some((c) => c.id === id));
    setAbiertos(new Set(sig ? [sig] : []));
    if (sig) setFoco(sig);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hechos.join('|')]);

  function irA(v: Vista) {
    setVista(v);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function abrirSiguiente(plan: PlanHoy) {
    const sig = plan.ids.find((id) => !plan.hechos.includes(id) && casos.some((c) => c.id === id)) ?? null;
    setAbiertos(new Set(sig ? [sig] : []));
    if (sig) setFoco(sig);
  }

  function preparar(ids: string[]) {
    onPlanChange(nuevoPlanHoy(ids));
    irA('preparar');
  }

  function continuar() {
    if (!planHoy) return;
    if (planHoy.cerrado) irA('cerrado');
    else if (planHoy.iniciado) {
      abrirSiguiente(planHoy);
      irA('ejecutar');
    } else irA('preparar');
  }

  function empezar() {
    if (!planHoy || planHoy.ids.length === 0) return;
    const plan = { ...planHoy, iniciado: true, cerrado: null };
    onPlanChange(plan);
    abrirSiguiente(plan);
    irA('ejecutar');
  }

  function editarSeleccion() {
    if (!planHoy) return;
    onPlanChange({ ...planHoy, iniciado: false });
    irA('preparar');
  }

  function terminarPorHoy() {
    if (!planHoy) return;
    onPlanChange({ ...planHoy, cerrado: new Date().toISOString() });
    setConfirmarCierre(false);
    irA('cerrado');
  }

  function reabrir() {
    if (!planHoy) return;
    const plan = { ...planHoy, cerrado: null, iniciado: true };
    onPlanChange(plan);
    abrirSiguiente(plan);
    irA('ejecutar');
  }

  function toggle(id: string) {
    setAbiertos((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  async function copiarResumen() {
    const fecha = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
    const linea = (c: CasoPrueba) => `- ${c.codigo} ${c.nombre} (riesgo ${RIESGO_LABEL[c.riesgo]?.toLowerCase()})`;
    const texto = [
      `Resumen de pruebas — ${fecha}`,
      `Historia: ${titulo}`,
      `Ejecutados: ${listos.length} de ${casosPlan.length} (${aprobadosHoy.length} aprobados, ${fallidosHoy.length} fallidos)`,
      ...(fallidosHoy.length ? ['', 'Fallaron:', ...fallidosHoy.map(linea)] : []),
      ...(porHacer.length ? ['', 'Quedan pendientes:', ...porHacer.map(linea)] : []),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  const tarjetaCaso = (c: CasoPrueba) => {
    const hecho = hechos.includes(c.id);
    return (
      <div key={c.id} id={`plan-caso-${c.id}`} className={`plan-paso ${hecho ? 'plan-paso-hecho' : ''}`}>
        <span className="plan-paso-num" aria-label={`Caso ${numero(c.id)}${hecho ? ', listo' : ''}`}>
          {hecho ? <Icon name="check" size={14} /> : numero(c.id)}
        </span>
        <div className="plan-paso-card">
          <CasoCard caso={c} onUpdated={onCasoUpdated} expanded={abiertos.has(c.id)} onToggle={() => toggle(c.id)} />
        </div>
      </div>
    );
  };

  // ---------------- Preparar ----------------
  if (vista === 'preparar' && planHoy) {
    return (
      <PreparaPlan
        casos={casos}
        seleccion={planHoy.ids}
        onCambiar={(ids) => onPlanChange({ ...planHoy, ids, hechos: planHoy.hechos.filter((id) => ids.includes(id)) })}
        onEmpezar={empezar}
        onVolver={() => irA('armar')}
      />
    );
  }

  // ---------------- Resumen del día ----------------
  if (vista === 'cerrado' && planHoy) {
    const hora = planHoy.cerrado
      ? new Date(planHoy.cerrado).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })
      : '';
    return (
      <section className="bloques">
        <div className="card dia-resumen">
          <div className="dia-head">
            <div className="plan-hoy-icon plan-hoy-icon-ok">
              <Icon name="checkCircle" size={22} />
            </div>
            <div>
              <h3>Terminaste por hoy</h3>
              <p className="card-sub">Cerraste el plan a las {hora}; este es el resumen de tu día.</p>
            </div>
          </div>
          <div className="stat-row stat-row-flat">
            <div className="stat">
              <strong>
                {listos.length}/{casosPlan.length}
              </strong>
              <span>casos ejecutados</span>
            </div>
            <div className="stat stat-ok">
              <strong>{aprobadosHoy.length}</strong>
              <span>aprobados</span>
            </div>
            <div className="stat stat-danger">
              <strong>{fallidosHoy.length}</strong>
              <span>fallidos</span>
            </div>
            <div className="stat">
              <strong>{porHacer.length}</strong>
              <span>quedan pendientes</span>
            </div>
          </div>
          <div className="meter meter-lg" role="img" aria-label={`Avance ${pct} %`}>
            <div className="meter-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="dia-grid">
          <section className="card">
            <h3 className="card-title">Fallaron hoy ({fallidosHoy.length})</h3>
            {fallidosHoy.length === 0 ? (
              <p className="muted">Ningún caso falló hoy.</p>
            ) : (
              <>
                <p className="card-sub card-sub-gap">Repórtalos como defecto. Haz clic para ver el caso.</p>
                <ul className="fallidos">
                  {fallidosHoy.map((c) => (
                    <FilaCaso key={c.id} caso={c} onClick={() => onAbrirCaso(c)} />
                  ))}
                </ul>
              </>
            )}
          </section>
          <section className="card">
            <h3 className="card-title">Quedan pendientes ({porHacer.length})</h3>
            {porHacer.length === 0 ? (
              <p className="muted">Ejecutaste todo el plan.</p>
            ) : (
              <>
                <p className="card-sub card-sub-gap">Siguen sin ejecutar y volverán a aparecer en tu próximo plan.</p>
                <ul className="fallidos">
                  {porHacer.map((c) => (
                    <FilaCaso key={c.id} caso={c} onClick={() => onAbrirCaso(c)} />
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>

        <div className="card acciones-dia">
          <button className="btn btn-primary" onClick={copiarResumen}>
            <Icon name={copiado ? 'check' : 'list'} size={16} /> {copiado ? 'Resumen copiado' : 'Copiar resumen del día'}
          </button>
          <button className="btn btn-ghost" onClick={onVerResultados}>
            <Icon name="checkCircle" size={16} /> Ver resultados
          </button>
          <span className="acciones-sep" />
          <button className="link-btn" onClick={reabrir}>
            Reabrir el plan
          </button>
          <button className="link-btn" onClick={() => onPlanChange(null)}>
            Armar un plan nuevo
          </button>
        </div>
      </section>
    );
  }

  // ---------------- Ejecutar ----------------
  if (vista === 'ejecutar' && planHoy) {
    return (
      <section>
        <div className="plan-banner">
          <div className="plan-banner-top">
            <button className="btn btn-ghost btn-sm" onClick={() => irA('armar')}>
              <Icon name="arrowLeft" size={15} /> Volver al plan
            </button>
            <div className="plan-banner-title">
              <strong>Ejecutando el plan de hoy</strong>
              <span className="muted">
                {listos.length} de {casosPlan.length} listos · {restante > 0 ? `faltan ${fmtMin(restante)}` : 'sin pendientes'}
              </span>
            </div>
            <div className="plan-banner-actions">
              {porHacer.length > 0 && (
                <button className="btn btn-ghost btn-sm" onClick={() => abrirSiguiente(planHoy)}>
                  Siguiente pendiente <Icon name="chevronRight" size={15} />
                </button>
              )}
              <button
                className={`btn btn-sm ${porHacer.length === 0 ? 'btn-primary' : 'btn-success'}`}
                onClick={() => setConfirmarCierre(true)}
              >
                <Icon name="checkCircle" size={15} /> Terminar por hoy
              </button>
            </div>
          </div>
          <div className="meter" role="img" aria-label={`Avance del plan ${pct} %`}>
            <div className="meter-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="grupo">
          <div className="grupo-head">
            <h3>
              Por hacer <span className="tab-count">{porHacer.length}</span>
            </h3>
            <button className="link-btn" onClick={editarSeleccion}>
              <Icon name="edit" size={14} /> Editar selección
            </button>
          </div>
          {porHacer.length === 0 ? (
            <div className="card empty-state empty-state-sm">
              <div className="empty-icon">
                <Icon name="checkCircle" size={24} />
              </div>
              <h3>Ejecutaste todo el plan</h3>
              <p>Pulsa “Terminar por hoy” para ver el resumen del día.</p>
            </div>
          ) : (
            <>
              <p className="ayuda">
                Abre el caso, sigue los pasos y marca <strong>Pasó</strong> o <strong>Falló</strong>. Al marcarlo, pasa a
                “Listos hoy” y se abre el siguiente.
              </p>
              <div className="case-list">{porHacer.map(tarjetaCaso)}</div>
            </>
          )}
        </div>

        {listos.length > 0 && (
          <div className="grupo">
            <div className="grupo-head">
              <button className="grupo-toggle" onClick={() => setVerListos((v) => !v)} aria-expanded={verListos}>
                <Icon name={verListos ? 'chevronDown' : 'chevronRight'} size={18} />
                <h3>
                  Listos hoy <span className="tab-count tab-count-ok">{listos.length}</span>
                </h3>
              </button>
              <span className="muted grupo-nota">
                {aprobadosHoy.length} aprobados · {fallidosHoy.length} fallidos
              </span>
            </div>
            {verListos && <div className="case-list">{listos.map(tarjetaCaso)}</div>}
          </div>
        )}

        <ConfirmDialog
          open={confirmarCierre}
          tone="primary"
          icon="checkCircle"
          title="¿Terminas por hoy?"
          message={
            porHacer.length === 0
              ? `Ejecutaste los ${casosPlan.length} casos del plan.`
              : `Ejecutaste ${listos.length} de ${casosPlan.length} casos. Los ${porHacer.length} que faltan quedan pendientes para tu próximo plan.`
          }
          confirmLabel="Sí, terminar por hoy"
          onConfirm={terminarPorHoy}
          onCancel={() => setConfirmarCierre(false)}
        >
          <ul className="modal-resumen">
            <li>
              <span className="legend-swatch" style={{ background: '#0ca30c' }} /> Aprobados <strong>{aprobadosHoy.length}</strong>
            </li>
            <li>
              <span className="legend-swatch" style={{ background: '#d03b3b' }} /> Fallidos <strong>{fallidosHoy.length}</strong>
            </li>
            <li>
              <span className="legend-swatch" style={{ background: '#a3a9b5' }} /> Sin ejecutar <strong>{porHacer.length}</strong>
            </li>
          </ul>
        </ConfirmDialog>
      </section>
    );
  }

  // ---------------- Armar ----------------
  return (
    <PlanEjecucion
      casos={casos}
      planHoy={planHoy}
      onAbrirCaso={onAbrirCaso}
      onEjecutar={preparar}
      onContinuar={continuar}
      onDescartar={() => onPlanChange(null)}
    />
  );
}
