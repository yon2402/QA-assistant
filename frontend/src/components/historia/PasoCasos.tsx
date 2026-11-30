import { useEffect, useMemo, useState } from 'react';
import type { CasoPrueba } from '../../types';
import { CasoCard } from '../CasoCard';
import { Icon } from '../Icons';
import type { IconName } from '../Icons';
import { RIESGO_COLOR, RIESGO_LABEL } from '../Badges';

const ORDEN_RIESGO = ['CRITICO', 'ALTO', 'MEDIO', 'BAJO'] as const;
const ESTADOS: { valor: CasoPrueba['resultado_ejecucion']; label: string; icon: IconName }[] = [
  { valor: 'PENDIENTE', label: 'Sin ejecutar', icon: 'clock' },
  { valor: 'APROBADO', label: 'Aprobados', icon: 'checkCircle' },
  { valor: 'FALLIDO', label: 'Fallidos', icon: 'xCircle' },
];

interface Props {
  casos: CasoPrueba[];
  onCasoUpdated: (c: CasoPrueba) => void;
  /** Caso abierto desde el plan: se busca y se abre al entrar. */
  casoInicial?: CasoPrueba | null;
}

/** Paso 2: catálogo completo de casos con filtros sencillos. */
export function PasoCasos({ casos, onCasoUpdated, casoInicial }: Props) {
  const [busqueda, setBusqueda] = useState(casoInicial?.codigo ?? '');
  const [riesgo, setRiesgo] = useState('');
  const [estado, setEstado] = useState('');
  const [abiertos, setAbiertos] = useState<Set<string>>(() => new Set(casoInicial ? [casoInicial.id] : []));

  useEffect(() => {
    if (casoInicial) document.getElementById(`caso-${casoInicial.id}`)?.scrollIntoView({ block: 'start' });
  }, [casoInicial]);

  const conteoRiesgo = useMemo(() => {
    const c: Record<string, number> = {};
    casos.forEach((x) => (c[x.riesgo] = (c[x.riesgo] ?? 0) + 1));
    return c;
  }, [casos]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return casos.filter(
      (c) =>
        (!riesgo || c.riesgo === riesgo) &&
        (!estado || c.resultado_ejecucion === estado) &&
        (!q || `${c.codigo} ${c.nombre} ${c.objetivo}`.toLowerCase().includes(q)),
    );
  }, [casos, busqueda, riesgo, estado]);

  const hayFiltros = Boolean(busqueda.trim() || riesgo || estado);
  const todosAbiertos = filtrados.length > 0 && filtrados.every((c) => abiertos.has(c.id));

  function limpiar() {
    setBusqueda('');
    setRiesgo('');
    setEstado('');
  }

  function toggle(id: string) {
    setAbiertos((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  return (
    <section>
      <div className="card filtros">
        <div className="search search-lg">
          <Icon name="search" size={17} />
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por código (CP-012), nombre u objetivo…"
            aria-label="Buscar casos"
          />
        </div>

        <div className="filtro-fila">
          <span className="filtro-label">Riesgo</span>
          <div className="chips" role="group" aria-label="Filtrar por riesgo">
            <button className={`chip ${riesgo === '' ? 'chip-on' : ''}`} onClick={() => setRiesgo('')}>
              Todos
            </button>
            {ORDEN_RIESGO.map((r) => (
              <button
                key={r}
                className={`chip ${riesgo === r ? 'chip-on' : ''}`}
                onClick={() => setRiesgo(riesgo === r ? '' : r)}
                disabled={!conteoRiesgo[r]}
              >
                <span className="pill-dot" style={{ background: RIESGO_COLOR[r] }} />
                {RIESGO_LABEL[r]} <span>{conteoRiesgo[r] ?? 0}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="filtro-fila">
          <span className="filtro-label">Resultado</span>
          <div className="chips" role="group" aria-label="Filtrar por resultado de ejecución">
            <button className={`chip ${estado === '' ? 'chip-on' : ''}`} onClick={() => setEstado('')}>
              Todos
            </button>
            {ESTADOS.map((e) => (
              <button
                key={e.valor}
                className={`chip chip-estado chip-${e.valor.toLowerCase()} ${estado === e.valor ? 'chip-on' : ''}`}
                onClick={() => setEstado(estado === e.valor ? '' : e.valor)}
                aria-pressed={estado === e.valor}
              >
                <Icon name={e.icon} size={14} />
                {e.label} <span>{casos.filter((c) => c.resultado_ejecucion === e.valor).length}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="lista-head">
        <span>
          Mostrando <strong>{filtrados.length}</strong> de {casos.length} casos
          {hayFiltros && (
            <button className="link-btn link-inline" onClick={limpiar}>
              Quitar filtros
            </button>
          )}
        </span>
        <button
          className="link-btn"
          onClick={() => setAbiertos(todosAbiertos ? new Set() : new Set(filtrados.map((c) => c.id)))}
        >
          {todosAbiertos ? 'Contraer todos' : 'Expandir todos'}
        </button>
      </div>

      {filtrados.length === 0 ? (
        <div className="empty-state empty-state-sm card">
          <p>No hay casos que coincidan con los filtros.</p>
          <button className="link-btn" onClick={limpiar}>
            Quitar filtros
          </button>
        </div>
      ) : (
        <div className="case-list">
          {filtrados.map((c) => (
            <div key={c.id} id={`caso-${c.id}`} className="caso-anchor">
              <CasoCard caso={c} onUpdated={onCasoUpdated} expanded={abiertos.has(c.id)} onToggle={() => toggle(c.id)} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
