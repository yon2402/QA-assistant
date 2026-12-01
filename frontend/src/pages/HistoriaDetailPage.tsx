import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import type { Analisis, CasoPrueba, HistoriaUsuario } from '../types';
import { Icon } from '../components/Icons';
import type { IconName } from '../components/Icons';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { PlanHoy } from '../components/PlanEjecucion';
import { PasoCasos } from '../components/historia/PasoCasos';
import { PasoPlan } from '../components/historia/PasoPlan';
import { PasoResultados } from '../components/historia/PasoResultados';
import { guardarPlanHoy, leerPlanHoy } from '../lib/planHoy';

type Paso = 'documento' | 'casos' | 'plan' | 'resultados';
const PASOS: Paso[] = ['documento', 'casos', 'plan', 'resultados'];

const INFO_PASO: Record<Paso, { titulo: string; icon: IconName; ayuda: string }> = {
  documento: {
    titulo: 'Documento',
    icon: 'file',
    ayuda: 'Revisa lo que la aplicación entendió del documento antes de generar las pruebas.',
  },
  casos: {
    titulo: 'Casos de prueba',
    icon: 'list',
    ayuda: 'Todos los casos generados. Abre uno para ver sus pasos y el resultado esperado.',
  },
  plan: {
    titulo: 'Plan de hoy',
    icon: 'clock',
    ayuda: 'Di cuánto tiempo tienes, elige qué casos vas a probar hoy y ejecútalos uno por uno.',
  },
  resultados: {
    titulo: 'Resultados',
    icon: 'checkCircle',
    ayuda: 'Cómo va la ejecución, qué falló y el reporte para compartir.',
  },
};

/**
 * Resumen del proyecto. El análisis lo entrega como líneas "Apartado: texto";
 * los análisis generados con versiones anteriores (un solo párrafo) se
 * muestran tal cual.
 */
function ResumenProyecto({ resumen }: { resumen: string }) {
  const lineas = (resumen ?? '').split(/\r?\n/).filter((l) => l.trim());
  const apartados = lineas.map((l) => l.match(/^([^:]{3,45}):\s+([\s\S]+)$/));
  const estructurado = lineas.length > 1 && apartados.every(Boolean);

  return (
    <section className="ai-summary">
      <header className="ai-summary-head">
        <div className="ai-summary-icon">
          <Icon name="sparkles" size={18} />
        </div>
        <div>
          <h3>Resumen del proyecto</h3>
          <p className="card-sub">Generado a partir del documento de soporte</p>
        </div>
      </header>
      {estructurado ? (
        <dl className="summary-list">
          {apartados.map((m, i) => (
            <div key={i} className="summary-row">
              <dt>{m![1]}</dt>
              <dd>{m![2]}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="summary-text">{resumen}</p>
      )}
    </section>
  );
}

export function HistoriaDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [historia, setHistoria] = useState<HistoriaUsuario | null>(null);
  const [analisis, setAnalisis] = useState<Analisis | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmRegenerar, setConfirmRegenerar] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [planHoy, setPlanHoy] = useState<PlanHoy | null>(null);
  // Caso abierto desde el plan o los resultados: se muestra solo, con opción de volver.
  const [casoDesde, setCasoDesde] = useState<{ caso: CasoPrueba; origen: Paso; n: number } | null>(null);

  const pasoParam = params.get('paso') as Paso | null;
  const paso: Paso = !analisis ? 'documento' : pasoParam && PASOS.includes(pasoParam) ? pasoParam : 'casos';

  function irAPaso(p: Paso) {
    setCasoDesde(null);
    setParams(p === 'casos' ? {} : { paso: p }, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const analisisId = analisis?.id;
  useEffect(() => {
    setPlanHoy(analisisId ? leerPlanHoy(analisisId) : null);
  }, [analisisId]);

  async function load() {
    setLoading(true);
    const { data: h } = await api.get<HistoriaUsuario>(`/historias/${id}`);
    setHistoria(h);
    const { data: lista } = await api.get<Analisis[]>(`/historias/${id}/analisis`);
    if (lista.length > 0) {
      const { data: full } = await api.get<Analisis>(`/analisis/${lista[0].id}`);
      setAnalisis(full);
    } else {
      setAnalisis(null);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleAnalyze() {
    setError(null);
    setConfirmRegenerar(false);
    setAnalyzing(true);
    try {
      const { data } = await api.post<Analisis>(`/historias/${id}/analizar`);
      setAnalisis(data);
      // El análisis puede volver a leer el documento y completar módulo y criterios.
      const { data: h } = await api.get<HistoriaUsuario>(`/historias/${id}`);
      setHistoria(h);
      irAPaso('casos');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'No fue posible generar los casos de prueba.');
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleDelete() {
    if (!historia) return;
    setDeleting(true);
    try {
      await api.delete(`/historias/${historia.id}`);
      navigate('/historias');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'No fue posible eliminar la Historia de Usuario.');
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  function cambiarPlanHoy(plan: PlanHoy | null) {
    setPlanHoy(plan);
    if (analisis) guardarPlanHoy(analisis.id, plan);
  }

  function handleCasoUpdated(updated: CasoPrueba) {
    if (!analisis) return;
    const anterior = analisis.casos.find((c) => c.id === updated.id);
    setAnalisis({ ...analisis, casos: analisis.casos.map((c) => (c.id === updated.id ? updated : c)) });
    // Avance del plan de hoy: cuenta cuando cambia el resultado de un caso del plan.
    if (planHoy && planHoy.ids.includes(updated.id) && anterior?.resultado_ejecucion !== updated.resultado_ejecucion) {
      const hechos = planHoy.hechos.filter((x) => x !== updated.id);
      if (updated.resultado_ejecucion !== 'PENDIENTE') hechos.push(updated.id);
      cambiarPlanHoy({ ...planHoy, hechos });
    }
  }

  function abrirCasoDesde(origen: Paso) {
    return (c: CasoPrueba) => {
      setCasoDesde({ caso: c, origen, n: Date.now() });
      window.scrollTo({ top: 0 });
    };
  }

  async function handleExport(tipo: 'csv' | 'pdf') {
    if (!analisis) return;
    const res = await api.get(`/analisis/${analisis.id}/export/${tipo}`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = `casos-${historia?.titulo ?? analisis.id}.${tipo}`.replace(/[\\/:*?"<>|]+/g, '-');
    a.click();
    window.URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <div className="page">
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-block" />
      </div>
    );
  }
  if (!historia) return <div className="page">No se encontró la Historia de Usuario.</div>;

  const casos = analisis?.casos ?? [];
  const ejecutados = casos.filter((c) => c.resultado_ejecucion !== 'PENDIENTE').length;
  const pctEjecutado = casos.length ? Math.round((ejecutados / casos.length) * 100) : 0;
  const criticos = casos.filter((c) => c.riesgo === 'CRITICO').length;

  const estadoPaso: Record<Paso, string> = {
    documento: analisis ? 'Revisado' : 'Empieza aquí',
    casos: analisis ? `${casos.length} casos` : 'Pendiente',
    plan: !analisis
      ? 'Pendiente'
      : !planHoy
        ? 'Sin plan aún'
        : planHoy.cerrado
          ? 'Terminado por hoy'
          : `${planHoy.hechos.length} de ${planHoy.ids.length} hoy`,
    resultados: analisis ? `${pctEjecutado} % ejecutado` : 'Pendiente',
  };

  const indice = PASOS.indexOf(paso);
  const siguiente = PASOS[indice + 1];

  return (
    <div className="page">
      <Link to="/historias" className="back-link">
        <Icon name="arrowLeft" size={16} /> Historias de Usuario
      </Link>

      <header className="detail-head">
        <div className="detail-title">
          <h1>{historia.titulo}</h1>
          <div className="meta-row">
            <span className="meta">
              <Icon name="layers" size={14} /> {historia.modulo}
            </span>
            {historia.prioridad_negocio && (
              <span className="meta">
                <Icon name="zap" size={14} /> Prioridad de negocio: {historia.prioridad_negocio}
              </span>
            )}
            {analisis && (
              <span className="meta">
                <Icon name="clock" size={14} /> Casos generados el{' '}
                {new Date(analisis.created_at).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}
              </span>
            )}
          </div>
        </div>
        <div className="detail-actions">
          {analisis && (
            <button className="btn btn-ghost btn-sm" onClick={() => setConfirmRegenerar(true)} disabled={analyzing}>
              {analyzing ? <span className="spinner" /> : <Icon name="sparkles" size={15} />}
              {analyzing ? 'Generando…' : 'Volver a generar'}
            </button>
          )}
          <button className="icon-btn icon-btn-danger icon-btn-bordered" onClick={() => setConfirmDelete(true)} title="Eliminar Historia">
            <Icon name="trash" size={17} />
          </button>
        </div>
      </header>

      <nav className="pasos" aria-label="Pasos de la Historia de Usuario">
        {PASOS.map((p, i) => {
          const activo = p === paso && !casoDesde;
          const bloqueado = !analisis && p !== 'documento';
          return (
            <button
              key={p}
              className={`paso ${activo ? 'paso-on' : ''} ${analisis && i < indice ? 'paso-hecho' : ''}`}
              onClick={() => irAPaso(p)}
              disabled={bloqueado}
              aria-current={activo ? 'step' : undefined}
              title={bloqueado ? 'Primero genera los casos de prueba' : undefined}
            >
              <span className="paso-num">{i + 1}</span>
              <span className="paso-text">
                <span className="paso-titulo">{INFO_PASO[p].titulo}</span>
                <span className="paso-estado">{estadoPaso[p]}</span>
              </span>
            </button>
          );
        })}
      </nav>

      {error && (
        <div className="alert alert-error">
          <Icon name="alert" size={16} />
          {error}
        </div>
      )}

      {casoDesde ? (
        <>
          <div className="desde-plan">
            <button className="btn btn-ghost btn-sm" onClick={() => irAPaso(casoDesde.origen)}>
              <Icon name="arrowLeft" size={15} /> Volver a {INFO_PASO[casoDesde.origen].titulo.toLowerCase()}
            </button>
            <button className="link-btn" onClick={() => irAPaso('casos')}>
              Ver todos los casos
            </button>
          </div>
          <PasoCasos key={casoDesde.n} casos={casos} onCasoUpdated={handleCasoUpdated} casoInicial={casoDesde.caso} />
        </>
      ) : (
        <>
          <div className="paso-intro">
            <h2>
              <span className="paso-intro-num">{indice + 1}</span> {INFO_PASO[paso].titulo}
            </h2>
            <p>{INFO_PASO[paso].ayuda}</p>
          </div>

          {paso === 'documento' && (
            <>
              {!analisis && (
                <div className="card cta-card">
                  <div className="empty-icon">
                    <Icon name="sparkles" size={26} />
                  </div>
                  <div className="cta-text">
                    <h3>Siguiente: generar los casos de prueba</h3>
                    <p>Si la información de abajo es correcta, genera los casos, su riesgo y la matriz de trazabilidad.</p>
                  </div>
                  <button className="btn btn-primary btn-lg" onClick={handleAnalyze} disabled={analyzing}>
                    {analyzing ? <span className="spinner" /> : <Icon name="sparkles" size={16} />}
                    {analyzing ? 'Generando casos…' : 'Generar casos de prueba'}
                  </button>
                </div>
              )}

              {analisis && (
                <div className="stat-row">
                  <div className="stat">
                    <strong>{casos.length}</strong>
                    <span>casos de prueba</span>
                  </div>
                  <div className="stat stat-danger">
                    <strong>{criticos}</strong>
                    <span>de riesgo crítico</span>
                  </div>
                  <div className="stat">
                    <strong>{(analisis.tiempo_estimado_total_minutos / 60).toFixed(1)} h</strong>
                    <span>para ejecutarlos todos</span>
                  </div>
                  <div className="stat">
                    <strong>{pctEjecutado} %</strong>
                    <span>ya ejecutado</span>
                  </div>
                </div>
              )}

              {analisis && <ResumenProyecto resumen={analisis.resumen} />}

              <section className="card doc-info">
                <h3 className="card-title">Lo que se extrajo del documento</h3>
                <dl>
                  <div>
                    <dt>Módulo</dt>
                    <dd>{historia.modulo}</dd>
                  </div>
                  <div>
                    <dt>Historia de Usuario</dt>
                    <dd>{historia.descripcion}</dd>
                  </div>
                  <div>
                    <dt>Criterios de aceptación detectados</dt>
                    <dd className="pre">{historia.criterios_aceptacion}</dd>
                  </div>
                  {historia.archivo_nombre && (
                    <div>
                      <dt>Documento de soporte</dt>
                      <dd>
                        <span className="file-chip">
                          <Icon name="file" size={14} /> {historia.archivo_nombre}
                        </span>
                      </dd>
                    </div>
                  )}
                </dl>
              </section>
            </>
          )}

          {analisis && paso === 'casos' && <PasoCasos casos={casos} onCasoUpdated={handleCasoUpdated} />}

          {analisis && paso === 'plan' && (
            <PasoPlan
              key={analisis.id}
              titulo={historia.titulo}
              casos={casos}
              planHoy={planHoy}
              onPlanChange={cambiarPlanHoy}
              onCasoUpdated={handleCasoUpdated}
              onAbrirCaso={abrirCasoDesde('plan')}
              onVerResultados={() => irAPaso('resultados')}
            />
          )}

          {analisis && paso === 'resultados' && (
            <PasoResultados analisis={analisis} onExport={handleExport} onAbrirCaso={abrirCasoDesde('resultados')} />
          )}

          {analisis && siguiente && (
            <div className="paso-siguiente">
              <button className="btn btn-ghost" onClick={() => irAPaso(siguiente)}>
                Siguiente paso: {INFO_PASO[siguiente].titulo} <Icon name="chevronRight" size={16} />
              </button>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Eliminar Historia de Usuario"
        message={`Se eliminará "${historia.titulo}" junto con sus casos de prueba. Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
      <ConfirmDialog
        open={confirmRegenerar}
        title="Volver a generar los casos"
        message="Se creará un análisis nuevo a partir del documento. Los resultados marcados (aprobado / fallido) y el plan de hoy empiezan de cero."
        confirmLabel="Generar de nuevo"
        busy={analyzing}
        onConfirm={handleAnalyze}
        onCancel={() => setConfirmRegenerar(false)}
      />
    </div>
  );
}
