import { useMemo, useState } from 'react';
import type { CasoPrueba } from '../types';
import { Icon } from './Icons';
import { PrioridadBadge, RiesgoBadge } from './Badges';
import { compararCasos, fmtMin } from './PlanEjecucion';

interface Props {
  casos: CasoPrueba[];
  seleccion: string[];
  onCambiar: (ids: string[]) => void;
  onEmpezar: () => void;
  onVolver: () => void;
}

function FilaCaso({ caso, marcado, numero, onToggle }: { caso: CasoPrueba; marcado: boolean; numero?: number; onToggle: () => void }) {
  return (
    <label className={`prep-row ${marcado ? 'prep-row-on' : 'prep-row-off'}`}>
      <input type="checkbox" checked={marcado} onChange={onToggle} aria-label={`Incluir ${caso.codigo} en el plan de hoy`} />
      <span className="prep-num">{numero ?? '–'}</span>
      <span className="caso-code">{caso.codigo}</span>
      <span className="prep-name" title={caso.nombre}>
        {caso.nombre}
      </span>
      {caso.resultado_ejecucion === 'FALLIDO' && <span className="tag tag-red">Re-prueba</span>}
      {caso.resultado_ejecucion === 'APROBADO' && <span className="tag tag-green">Ya aprobado</span>}
      <span className="prep-badges">
        <RiesgoBadge riesgo={caso.riesgo} />
        <PrioridadBadge prioridad={caso.prioridad} />
      </span>
      <span className="prep-min">
        <Icon name="clock" size={13} /> {caso.tiempo_estimado_minutos} min
      </span>
    </label>
  );
}

/**
 * Paso previo a ejecutar: el QA marca qué casos sí entran al plan de hoy y
 * cuáles no. Arriba se ven los que se ejecutan; abajo, los que quedan fuera.
 */
export function PreparaPlan({ casos, seleccion, onCambiar, onEmpezar, onVolver }: Props) {
  const [busqueda, setBusqueda] = useState('');
  const marcados = useMemo(() => new Set(seleccion), [seleccion]);

  const incluidos = useMemo(() => casos.filter((c) => marcados.has(c.id)).sort(compararCasos), [casos, marcados]);
  const excluidos = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return casos
      .filter((c) => !marcados.has(c.id))
      .filter((c) => !q || `${c.codigo} ${c.nombre}`.toLowerCase().includes(q))
      .sort(compararCasos);
  }, [casos, marcados, busqueda]);
  const totalExcluidos = casos.length - incluidos.length;

  const minutos = incluidos.reduce((s, c) => s + c.tiempo_estimado_minutos, 0);
  const criticosFuera = casos.filter((c) => c.riesgo === 'CRITICO' && !marcados.has(c.id) && c.resultado_ejecucion !== 'APROBADO').length;

  const ordenar = (ids: Set<string>) => casos.filter((c) => ids.has(c.id)).sort(compararCasos).map((c) => c.id);

  function toggle(id: string) {
    const n = new Set(marcados);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    onCambiar(ordenar(n));
  }

  function agregarVisibles() {
    const n = new Set(marcados);
    excluidos.forEach((c) => n.add(c.id));
    onCambiar(ordenar(n));
  }

  return (
    <section className="prep">
      <div className="plan-banner">
        <div className="plan-banner-top">
          <button className="btn btn-ghost btn-sm" onClick={onVolver}>
            <Icon name="arrowLeft" size={15} /> Volver al plan
          </button>
          <div className="plan-banner-title">
            <strong>Prepara tu plan de hoy</strong>
            <span className="muted">
              {incluidos.length} {incluidos.length === 1 ? 'caso seleccionado' : 'casos seleccionados'} · {fmtMin(minutos)}
            </span>
          </div>
          <div className="plan-banner-actions">
            <button className="btn btn-primary" onClick={onEmpezar} disabled={incluidos.length === 0}>
              <Icon name="zap" size={16} /> Empezar ejecución
            </button>
          </div>
        </div>
      </div>

      {criticosFuera > 0 && (
        <div className="alert alert-warn">
          <Icon name="alert" size={16} />
          {criticosFuera === 1
            ? 'Hay 1 caso de riesgo crítico pendiente que no está en el plan de hoy.'
            : `Hay ${criticosFuera} casos de riesgo crítico pendientes que no están en el plan de hoy.`}
        </div>
      )}

      <section className="card card-flush prep-group">
        <div className="toolbar">
          <strong className="prep-group-title">
            <span className="prep-dot prep-dot-on" /> Sí se ejecutan hoy <span className="tab-count">{incluidos.length}</span>
          </strong>
          {incluidos.length > 0 && (
            <button className="link-btn" onClick={() => onCambiar([])}>
              Quitar todos
            </button>
          )}
        </div>
        {incluidos.length === 0 ? (
          <div className="empty-state empty-state-sm">
            <p>Aún no hay casos en el plan. Márcalos en la lista de abajo.</p>
          </div>
        ) : (
          <div className="prep-list">
            {incluidos.map((c, i) => (
              <FilaCaso key={c.id} caso={c} marcado numero={i + 1} onToggle={() => toggle(c.id)} />
            ))}
          </div>
        )}
      </section>

      <section className="card card-flush prep-group">
        <div className="toolbar">
          <strong className="prep-group-title">
            <span className="prep-dot" /> No se ejecutan hoy <span className="tab-count">{totalExcluidos}</span>
          </strong>
          <div className="toolbar-actions">
            <div className="search search-sm">
              <Icon name="search" size={15} />
              <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar caso…" aria-label="Buscar casos fuera del plan" />
            </div>
            {excluidos.length > 0 && (
              <button className="link-btn" onClick={agregarVisibles}>
                Agregar {busqueda.trim() ? 'resultados' : 'todos'}
              </button>
            )}
          </div>
        </div>
        {excluidos.length === 0 ? (
          <div className="empty-state empty-state-sm">
            <p>{totalExcluidos === 0 ? 'Todos los casos están en el plan de hoy.' : 'Ningún caso coincide con la búsqueda.'}</p>
          </div>
        ) : (
          <div className="prep-list">
            {excluidos.map((c) => (
              <FilaCaso key={c.id} caso={c} marcado={false} onToggle={() => toggle(c.id)} />
            ))}
          </div>
        )}
      </section>
    </section>
  );
}
