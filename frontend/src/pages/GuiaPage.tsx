import { Link } from 'react-router-dom';
import { Icon } from '../components/Icons';
import type { IconName } from '../components/Icons';
import { RIESGO_COLOR, RIESGO_LABEL } from '../components/Badges';

const PASOS: { icon: IconName; titulo: string; texto: string }[] = [
  {
    icon: 'upload',
    titulo: 'Sube el documento',
    texto: 'En "Historias de Usuario" pulsa "Nueva historia" y adjunta el PDF, Word o texto con la historia y sus criterios de aceptación.',
  },
  {
    icon: 'sparkles',
    titulo: 'Revisa y genera los casos',
    texto: 'Verifica lo que la aplicación extrajo del documento y pulsa "Generar casos de prueba". Cada caso trae pasos, datos y resultado esperado.',
  },
  {
    icon: 'clock',
    titulo: 'Arma tu plan de hoy',
    texto: 'Indica cuánto tiempo tienes. La aplicación propone primero los casos de mayor riesgo; tú decides cuáles sí y cuáles no.',
  },
  {
    icon: 'checkCircle',
    titulo: 'Ejecuta y reporta',
    texto: 'Abre cada caso, sigue los pasos y marca "Pasó" o "Falló". En "Resultados" ves lo que falló y descargas el reporte en PDF o CSV.',
  },
];

const SIGNIFICADO: Record<string, string> = {
  CRITICO: 'Si falla, afecta dinero, seguridad o datos y es muy probable que pase. Pruébalo primero.',
  ALTO: 'Falla importante o bastante probable. Debe probarse en este ciclo.',
  MEDIO: 'Afecta una parte de la funcionalidad. Pruébalo si el tiempo alcanza.',
  BAJO: 'Detalle menor o poco probable. Puede esperar.',
};

const IMPACTO = [
  { label: 'Alto', v: 3 },
  { label: 'Medio', v: 2 },
  { label: 'Bajo', v: 1 },
];
const PROBABILIDAD = [
  { label: 'Baja', v: 1 },
  { label: 'Media', v: 2 },
  { label: 'Alta', v: 3 },
];

function nivel(puntaje: number) {
  if (puntaje >= 9) return 'CRITICO';
  if (puntaje >= 6) return 'ALTO';
  if (puntaje >= 3) return 'MEDIO';
  return 'BAJO';
}

const GLOSARIO: { termino: string; definicion: string }[] = [
  { termino: 'Historia de Usuario', definicion: 'Lo que el usuario necesita, en una frase: "Como… quiero… para…".' },
  { termino: 'Criterio de aceptación', definicion: 'Condición que debe cumplirse para dar la historia por terminada.' },
  { termino: 'Caso de prueba', definicion: 'Pasos concretos para comprobar un criterio, con datos y resultado esperado.' },
  { termino: 'Matriz de trazabilidad', definicion: 'Tabla que muestra qué caso de prueba cubre cada criterio.' },
];

export function GuiaPage() {
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Guía rápida</h1>
          <p className="page-sub">De un documento a un reporte de pruebas en cuatro pasos.</p>
        </div>
        <Link to="/historias" className="btn btn-primary">
          <Icon name="stories" size={16} /> Ir a Historias de Usuario
        </Link>
      </header>

      <ol className="guia-pasos">
        {PASOS.map((p, i) => (
          <li key={p.titulo} className="card guia-paso">
            <span className="guia-num">{i + 1}</span>
            <div className="guia-icon">
              <Icon name={p.icon} size={20} />
            </div>
            <div>
              <h3>{p.titulo}</h3>
              <p>{p.texto}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="guia-grid">
        <section className="card">
          <h3 className="card-title">¿Cómo se decide el riesgo?</h3>
          <p className="guia-texto">
            Cada caso se califica con dos preguntas: <strong>¿qué tan grave es si falla?</strong> (impacto) y{' '}
            <strong>¿qué tan probable es que falle?</strong> (probabilidad). Se multiplican y el resultado da el nivel.
          </p>
          <div className="matriz" role="table" aria-label="Matriz de impacto por probabilidad">
            <div className="matriz-corner" role="columnheader">
              Impacto ↓ / Probabilidad →
            </div>
            {PROBABILIDAD.map((p) => (
              <div key={p.label} className="matriz-head" role="columnheader">
                {p.label}
              </div>
            ))}
            {IMPACTO.map((im) => (
              <div key={im.label} className="matriz-row" role="row">
                <div className="matriz-head" role="rowheader">
                  {im.label}
                </div>
                {PROBABILIDAD.map((p) => {
                  const n = nivel(im.v * p.v);
                  return (
                    <div key={p.label} className="matriz-celda" role="cell" style={{ background: RIESGO_COLOR[n], color: n === 'MEDIO' ? '#3b2a00' : '#fff' }}>
                      <strong>{RIESGO_LABEL[n]}</strong>
                      <span>{im.v * p.v}</span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <h3 className="card-title">Qué significa cada color</h3>
          <ul className="guia-niveles">
            {(['CRITICO', 'ALTO', 'MEDIO', 'BAJO'] as const).map((r) => (
              <li key={r}>
                <span className="guia-swatch" style={{ background: RIESGO_COLOR[r] }} />
                <div>
                  <strong>{RIESGO_LABEL[r]}</strong>
                  <p>{SIGNIFICADO[r]}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card">
        <h3 className="card-title">Palabras clave</h3>
        <dl className="glosario">
          {GLOSARIO.map((g) => (
            <div key={g.termino}>
              <dt>{g.termino}</dt>
              <dd>{g.definicion}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
