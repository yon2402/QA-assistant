import type { Analisis, CasoPrueba } from '../../types';
import { Icon } from '../Icons';
import { ESTADO_COLOR, PRIORIDAD_LABEL, RIESGO_COLOR, RIESGO_LABEL } from '../Badges';

const ORDEN_RIESGO = ['CRITICO', 'ALTO', 'MEDIO', 'BAJO'] as const;

interface Props {
  analisis: Analisis;
  onExport: (tipo: 'csv' | 'pdf') => void;
  onAbrirCaso: (c: CasoPrueba) => void;
}

/** Paso 4: cómo va la ejecución, qué falló, trazabilidad y descargas. */
export function PasoResultados({ analisis, onExport, onAbrirCaso }: Props) {
  const casos = analisis.casos;
  const total = casos.length;
  const aprobados = casos.filter((c) => c.resultado_ejecucion === 'APROBADO');
  const fallidos = casos.filter((c) => c.resultado_ejecucion === 'FALLIDO');
  const pendientes = total - aprobados.length - fallidos.length;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  const ejecutados = aprobados.length + fallidos.length;

  const fallidosOrdenados = [...fallidos].sort((a, b) => ORDEN_RIESGO.indexOf(a.riesgo) - ORDEN_RIESGO.indexOf(b.riesgo));

  const segmentos = [
    { label: 'Aprobados', n: aprobados.length, color: ESTADO_COLOR.APROBADO },
    { label: 'Fallidos', n: fallidos.length, color: ESTADO_COLOR.FALLIDO },
    { label: 'Sin ejecutar', n: pendientes, color: ESTADO_COLOR.PENDIENTE },
  ];

  return (
    <section>
      <div className="card">
        <div className="card-head">
          <div>
            <h3>Avance de la ejecución</h3>
            <p className="card-sub">
              {ejecutados} de {total} casos ejecutados ({pct(ejecutados)} %)
            </p>
          </div>
        </div>
        <div className="progress-stack" role="img" aria-label="Avance de ejecución">
          {segmentos
            .filter((s) => s.n > 0)
            .map((s) => (
              <div key={s.label} className="progress-seg" style={{ width: `${(s.n / total) * 100}%`, background: s.color }} />
            ))}
        </div>
        <div className="resultado-grid">
          {segmentos.map((s) => (
            <div key={s.label} className="resultado-item">
              <span className="legend-swatch" style={{ background: s.color }} />
              <span className="resultado-label">{s.label}</span>
              <strong>{s.n}</strong>
              <span className="muted">{pct(s.n)} %</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div>
            <h3>Casos que fallaron</h3>
            <p className="card-sub">Ordenados por riesgo: estos son los que hay que reportar primero.</p>
          </div>
        </div>
        {fallidosOrdenados.length === 0 ? (
          <p className="muted">
            <Icon name="checkCircle" size={15} /> No hay casos fallidos por ahora.
          </p>
        ) : (
          <ul className="fallidos">
            {fallidosOrdenados.map((c) => (
              <li key={c.id}>
                <button className="plan-fuera-item" onClick={() => onAbrirCaso(c)}>
                  <span className="pill-dot" style={{ background: RIESGO_COLOR[c.riesgo] }} />
                  <span className="caso-code">{c.codigo}</span>
                  <span className="plan-fuera-name">{c.nombre}</span>
                  <span className="muted nowrap">Riesgo {RIESGO_LABEL[c.riesgo]?.toLowerCase()}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <div className="card-head">
          <div>
            <h3>Descargar reporte</h3>
            <p className="card-sub">Incluye todos los casos con su riesgo, prioridad y resultado.</p>
          </div>
        </div>
        <div className="descargas">
          <button className="btn btn-ghost" onClick={() => onExport('pdf')}>
            <Icon name="download" size={16} /> PDF para compartir
          </button>
          <button className="btn btn-ghost" onClick={() => onExport('csv')}>
            <Icon name="download" size={16} /> CSV para Excel
          </button>
        </div>
      </div>

      <section className="card card-flush">
        <div className="toolbar">
          <div>
            <strong>Matriz de trazabilidad</strong>
            <p className="card-sub">Qué caso de prueba cubre cada criterio de aceptación.</p>
          </div>
        </div>
        <table className="data-table data-table-wrap">
          <thead>
            <tr>
              <th style={{ width: '48%' }}>Criterio de aceptación / requisito</th>
              <th>Escenario</th>
              <th>Caso</th>
              <th>Prioridad</th>
            </tr>
          </thead>
          <tbody>
            {analisis.trazabilidad.map((t) => (
              <tr key={t.id}>
                <td className="small">{t.criterio_aceptacion}</td>
                <td>
                  <span className="tag">{t.escenario}</span>
                </td>
                <td className="nowrap">
                  <strong>{t.caso_prueba_codigo}</strong>
                </td>
                <td>{PRIORIDAD_LABEL[t.prioridad] ?? t.prioridad}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </section>
  );
}
