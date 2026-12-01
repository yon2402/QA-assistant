import type { GeneratedScenario } from './llm-provider.interface';
import type { AnalisisFuncional, CasoUso, FlujoExcepcion, PasoCasoUso } from '../historias/af-parser';

/**
 * Casos de prueba a partir de un documento de Análisis Funcional.
 *
 * Por cada caso de uso se diseñan los casos que haría un analista de QA:
 *   - el flujo principal de extremo a extremo, con los pasos reales del documento;
 *   - el acceso de un usuario sin privilegios;
 *   - cada precondición incumplida (p. ej. hora anterior a la actual);
 *   - cada cancelación de una confirmación ("Cancelar no efectúa ningún cambio");
 *   - la advertencia de operación irreversible;
 *   - cada fila de "Validaciones y condiciones adicionales";
 *   - cada flujo de excepción referenciado (FE-xxx), con su mensaje exacto;
 *   - cada mensaje de error descrito en los pasos (p. ej. "Error al sincronizar").
 * Además, un caso por requisito funcional (RF) y por regla de negocio (RN).
 */

type Tipo = GeneratedScenario['tipo'];

type Nivel = 1 | 2 | 3;
interface Factor {
  nivel: Nivel;
  motivo: string;
}

export interface BorradorAF {
  /** Impacto y probabilidad decididos por la naturaleza del caso (si no, se calculan por el texto). */
  factores?: { impacto: Factor; probabilidad: Factor };
  tipo: Tipo;
  nombre: string;
  objetivo: string;
  precondiciones: string;
  pasos: string[];
  resultadoEsperado: string;
  datosPrueba: string;
  criterioTexto: string;
  herramienta?: string;
  especifico: boolean;
  probabilidadMinima?: { nivel: 1 | 2 | 3; motivo: string };
}

// ---------------------------------------------------------------------------
// Redacción
// ---------------------------------------------------------------------------

const VERBOS: Record<string, string> = {
  ingresa: 'ingresar', selecciona: 'seleccionar', establece: 'establecer', da: 'dar', registra: 'registrar',
  continua: 'continuar', continúa: 'continuar', confirma: 'confirmar', accede: 'acceder', aprueba: 'aprobar',
  certifica: 'certificar', edita: 'editar', modifica: 'modificar', elimina: 'eliminar', consulta: 'consultar',
  busca: 'buscar', guarda: 'guardar', cancela: 'cancelar', hace: 'hacer', digita: 'digitar', carga: 'cargar',
  adjunta: 'adjuntar', sube: 'subir', descarga: 'descargar', inicia: 'iniciar', cierra: 'cerrar', valida: 'validar',
  verifica: 'verificar', envía: 'enviar', envia: 'enviar', marca: 'marcar', habilita: 'habilitar', deshabilita: 'deshabilitar',
  presiona: 'presionar', pulsa: 'pulsar', elige: 'elegir', abre: 'abrir', escribe: 'escribir', actualiza: 'actualizar',
  sincroniza: 'sincronizar', diligencia: 'diligenciar', completa: 'completar', crea: 'crear', agrega: 'agregar',
  añade: 'añadir', define: 'definir', introduce: 'introducir', importa: 'importar', exporta: 'exportar', genera: 'generar',
  imprime: 'imprimir', revisa: 'revisar', acepta: 'aceptar', rechaza: 'rechazar', solicita: 'solicitar', asigna: 'asignar',
  programa: 'programar', ejecuta: 'ejecutar', filtra: 'filtrar', ordena: 'ordenar', navega: 'navegar', regresa: 'regresar',
  vuelve: 'volver', sale: 'salir', puede: 'poder',
};

const limpiar = (s: string) =>
  (s ?? '')
    .replace(/<<\s*([^>]+?)\s*>>/g, '«$1»')
    .replace(/\s+/g, ' ')
    .trim();
const sinPunto = (s: string) => limpiar(s).replace(/[.;:,…]+$/, '').trim();
const minuscula = (s: string) => (s && !/^[A-ZÁÉÍÓÚÑ]{2,}/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const capitalizar = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const resumir = (s: string, max = 90) => {
  const t = limpiar(s);
  return t.length > max ? `${t.slice(0, max).replace(/\s+\S*$/, '')}…` : t;
};

/** "Usuario ingresa al módulo y selecciona tarifas" → "Ingresar al módulo y seleccionar tarifas". */
export function imperativo(accion: string): string {
  let t = sinPunto(accion)
    .replace(/^(?:el\s+)?usuario(?:\s+autorizado)?\s+/i, '')
    .replace(/^puede\s+/i, '');
  const palabras = t.split(' ');
  const conjugar = (w: string) => VERBOS[w.toLowerCase()] ?? null;
  const primero = conjugar(palabras[0]);
  if (primero) palabras[0] = primero;
  for (let i = 1; i < palabras.length - 1; i++) {
    if (/^(y|e|o|u)$/i.test(palabras[i])) {
      const v = conjugar(palabras[i + 1]);
      if (v) palabras[i + 1] = v;
    }
  }
  t = palabras.join(' ');
  return capitalizar(t);
}

const PRESENTE: Record<string, string> = {
  mostrar: 'muestra', impedir: 'impide', permitir: 'permite', pedir: 'pide', exigir: 'exige', advertir: 'advierte',
  probar: 'prueba', aprobar: 'aprueba', volver: 'vuelve', cerrar: 'cierra', encontrar: 'encuentra',
};
/** "El sistema debe validar X" → "el sistema valida X". */
export function enPresente(texto: string): string {
  return texto.replace(/\b(el\s+sistema\s+)?debe(?:n|r[áa])?\s+([a-záéíóúñ]+(?:ar|er|ir))\b/gi, (_m, suj: string | undefined, inf: string) => {
    const v = inf.toLowerCase();
    const conj = PRESENTE[v] ?? (v.endsWith('ar') ? v.slice(0, -2) + 'a' : v.slice(0, -2) + 'e');
    return `${suj ? 'el sistema ' : ''}${conj}`;
  });
}

/** Paso del sistema → verificación: "Sistema despliega X" → "Verificar que el sistema despliega X". */
function verificacion(accion: string): string {
  const t = sinPunto(accion);
  const clic = t.match(/^al\s+dar\s+clic\s+en\s+(?:el\s+)?bot[óo]n\s+(.+)$/i);
  if (clic) return `Dar clic en el botón ${clic[1]} y verificar que el sistema solicita la confirmación`;
  if (/^sistema\s+/i.test(t)) return `Verificar que el sistema ${minuscula(t.replace(/^sistema\s+/i, ''))}`;
  if (/^(muestra|despliega|presenta|habilita|permite|valida|registra|guarda|actualiza|genera|env[ií]a)\b/i.test(t)) {
    return `Verificar que el sistema ${minuscula(t)}`;
  }
  return `Verificar que ${minuscula(t)}`;
}

// ---------------------------------------------------------------------------
// Pasos con resultado esperado por paso
// ---------------------------------------------------------------------------
//
// Cada paso se escribe como "Acción → Resultado esperado". La acción sale del
// paso del actor y el resultado, de la respuesta del sistema que le sigue en
// el documento (mensaje, confirmación o pantalla que se despliega).

/** Separador entre la acción y el resultado esperado de un paso. */
export const SEPARADOR_ESPERADO = ' → ';

const esPasoError = (p: PasoCasoUso) => /\bError\s+(al|en)\s/.test(p.accion);

/** Acción del paso sin la lista de opciones ni frases pegadas de otra oración. */
function accionLimpia(p: PasoCasoUso, cu: CasoUso): string {
  let a = p.accion;
  for (const c of cu.configuraciones) {
    const i = a.indexOf(c);
    if (i > 15) {
      a = a.slice(0, i);
      break;
    }
  }
  a = a
    .replace(/(?<=[a-záéíóúñ)])\s+(?=(?:El|La)\s+(?:usuario|sistema)\b).*$/, '')
    .replace(/,\s+una\s+vez\b.*$/i, '')
    .replace(/,\s+el\s+sistema\s+[a-z\s]*procede.*$/i, '');
  // "El usuario cuenta con los privilegios para editar y aprobar las tarifas si…" → "Editar y aprobar las tarifas".
  const privilegio = a.match(/^(?:el\s+)?usuario\s+cuenta\s+con\s+(?:los\s+)?privilegios\s+para\s+(.+?)(?:\s+si\s+.*)?$/i);
  if (privilegio) a = privilegio[1];
  return sinPunto(a).replace(/(\s+(para|de|del|a|al|en|con|por|que|y|e|o|u|el|la|los|las|un|una|dicho|dicha))+$/i, '');
}

function esperadoDelSistema(p: PasoCasoUso, cu: CasoUso): string {
  const a = accionLimpia(p, cu);
  const pregunta = p.texto.match(/¿[^?¿]{5,170}\?/)?.[0];
  const mensajes = [...p.texto.matchAll(/¡[^!¡]{3,170}!/g)].map((m) => m[0]).filter((m) => !/^¡confirmaci[óo]n exitosa!$/i.test(m));
  const principal = [...mensajes].sort((x, y) => y.length - x.length)[0];
  let base = /^sistema\s+/i.test(a)
    ? `El sistema ${minuscula(a.replace(/^sistema\s+/i, ''))}`
    : /^el\s+sistema\b/i.test(a)
      ? capitalizar(a)
      : /^(muestra|despliega|presenta|habilita|permite|valida|registra|guarda|actualiza|genera|env[ií]a|establece)\b/i.test(a)
        ? `El sistema ${minuscula(a)}`
        : capitalizar(a);
  if (principal && !base.includes(principal)) {
    base = base.replace(/\s+y\s+muestra\s+(?:el\s+)?mensaje\s+de\s+alerta\s+o\s+notificaci[óo]n$/i, '');
    base = /muestra\s+el\s+mensaje\s+«[^»]+»$/i.test(base)
      ? `${base} seguido de «${principal}»`
      : / y /.test(base)
        ? `${base}; muestra «${principal}»`
        : `${base} y muestra «${principal}»`;
  }
  else if (!principal && pregunta && !base.includes(pregunta)) base += ` y solicita confirmación: «${pregunta}»`;
  return base;
}

/** Convierte pasos del documento en pasos ejecutables "Acción → Resultado esperado". */
function redactarPasos(pasos: PasoCasoUso[], cu: CasoUso): string[] {
  const salida: { accion: string; esperado?: string }[] = [];
  for (const p of pasos) {
    if (esPasoError(p)) continue;
    const a = accionLimpia(p, cu);
    if (!a) continue;
    const clic = a.match(/^al\s+dar\s+clic\s+en\s+(?:el\s+)?bot[óo]n\s+(.+)$/i);
    if (clic) {
      const pregunta = p.texto.match(/¿[^?¿]{5,170}\?/)?.[0];
      salida.push({
        accion: `Dar clic en el botón ${clic[1]}`,
        esperado: pregunta ? `El sistema solicita confirmación: «${pregunta}»` : 'El sistema solicita confirmación',
      });
      continue;
    }
    if (!p.esSistema && !/^el\s+sistema\b/i.test(a)) {
      let accion = imperativo(a);
      if (/^(continuar el proceso|confirmar los cambios)$/i.test(accion)) accion = 'Confirmar la operación en el mensaje de confirmación';
      const ultimo = salida[salida.length - 1];
      if (ultimo && ultimo.accion === accion && !ultimo.esperado) continue;
      salida.push({ accion });
      continue;
    }
    const esperado = esperadoDelSistema(p, cu);
    const ultimo = salida[salida.length - 1];
    if (ultimo && !ultimo.esperado) ultimo.esperado = esperado;
    else salida.push({ accion: 'Esperar la respuesta del sistema', esperado });
  }
  return salida.map((s) => (s.esperado ? `${s.accion}${SEPARADOR_ESPERADO}${s.esperado}` : s.accion));
}

/** Pasos reales del documento hasta (sin incluir) el primer paso que contiene `patron`. */
function pasosHasta(cu: CasoUso, patron: RegExp, _maximo = 0): string[] {
  const idx = cu.pasos.findIndex((p) => patron.test(p.texto));
  const hasta = idx > 0 ? cu.pasos.slice(0, idx) : cu.pasos.slice(0, Math.min(4, cu.pasos.length));
  return redactarPasos(hasta, cu);
}

// ---------------------------------------------------------------------------
// Escenarios del flujo principal
// ---------------------------------------------------------------------------
//
// Un caso de uso largo suele contener varios flujos que terminan cada uno en
// un mensaje de éxito (registrar → actualizar → aprobar). Se separan en
// escenarios, cada uno con la navegación inicial y sus pasos completos.

export interface Escenario {
  nombre: string;
  pasos: PasoCasoUso[];
  exito: string | null;
}

const BOTONES_GENERICOS = /^(guardar|cancelar|continuar|aceptar|si|sí|no|ok)$/i;
const VERBO_MENSAJE: [RegExp, string][] = [
  [/registrad/i, 'registrar'],
  [/actualizad/i, 'actualizar'],
  [/sincronizad/i, 'sincronizar'],
  [/certificad/i, 'certificar'],
  [/aprobad/i, 'aprobar'],
  [/eliminad/i, 'eliminar'],
  [/conexi[óo]n\s+establecida|establecid/i, 'establecer conexión'],
  [/guardad/i, 'guardar'],
  [/publicad/i, 'publicar'],
  [/programad/i, 'programar'],
  [/enviad/i, 'enviar'],
  [/cread/i, 'crear'],
];

function mensajeExito(p: PasoCasoUso): string | null {
  if (!p.esSistema || esPasoError(p)) return null;
  const mensajes = [...p.texto.matchAll(/¡[^!¡]{3,170}!/g)].map((m) => m[0]);
  const exito = mensajes.filter((m) => /correctamente|exitos|registrad|actualizad|sincronizad|certificad|aprobad|establecida|publicad|programad/i.test(m) && !/^¡confirmaci[óo]n exitosa!$/i.test(m));
  return exito.length ? exito.sort((a, b) => b.length - a.length)[0] : null;
}

export function escenariosDe(cu: CasoUso): { prefijo: PasoCasoUso[]; escenarios: Escenario[] } {
  const validos = cu.pasos.filter((p) => !esPasoError(p));
  const grupos: { pasos: PasoCasoUso[]; exito: string | null }[] = [];
  let actual: PasoCasoUso[] = [];
  for (const p of validos) {
    actual.push(p);
    const exito = mensajeExito(p);
    if (exito) {
      grupos.push({ pasos: actual, exito });
      actual = [];
    }
  }
  if (actual.length) {
    if (grupos.length && !actual.some((p) => !p.esSistema)) grupos[grupos.length - 1].pasos.push(...actual);
    else grupos.push({ pasos: actual, exito: null });
  }

  // Navegación común: hasta el primer paso del actor que abre la operación (p. ej. "clic en iniciar").
  const primero = grupos[0]?.pasos ?? [];
  let fin = primero.findIndex((p) => !p.esSistema && /iniciar|consultar|establece\s+la|selecciona\s+la\s+estaci/i.test(p.texto));
  if (fin < 0) fin = Math.min(2, primero.length - 1);
  const prefijo = primero.slice(0, fin + 1);

  const usados = new Set<string>();
  const escenarios = grupos.map((g, i) => {
    const boton = [...g.pasos.map((p) => p.texto).join(' ').matchAll(/<<\s*([^>]{2,30}?)\s*>>/g)]
      .map((m) => m[1])
      .find((b) => !BOTONES_GENERICOS.test(b));
    let nombre = boton ? minuscula(boton) : VERBO_MENSAJE.find(([re]) => re.test(g.exito ?? ''))?.[1] ?? '';
    if (!nombre || usados.has(nombre)) {
      const verbo = g.pasos
        .filter((p) => !p.esSistema)
        .map((p) => p.texto.match(/\b(editar|modificar|corregir|actualizar|aprobar|certificar|eliminar|sincronizar|registrar|consultar|publicar|enviar)\b/i)?.[1])
        .find(Boolean);
      if (verbo && !usados.has(verbo.toLowerCase())) nombre = verbo.toLowerCase();
    }
    if (!nombre) nombre = i === 0 ? 'flujo principal' : `paso ${i + 1}`;
    if (usados.has(nombre)) nombre = `${nombre} (${i + 1})`;
    usados.add(nombre);
    return { nombre, pasos: i === 0 ? g.pasos : g.pasos.filter((p) => !prefijo.includes(p)), exito: g.exito };
  });
  return { prefijo, escenarios };
}

const actorHumano = (af: AnalisisFuncional) =>
  af.actores.find((a) => /(usuario|operador|administrador|analista|supervisor|cliente|rol)/i.test(a)) ?? 'usuario autorizado';

function datos(texto: string, af: AnalisisFuncional, variante: 'normal' | 'falla' = 'normal'): string {
  const t = texto.toLowerCase();
  const modulo = af.modulo ?? af.nombre ?? 'el módulo';
  const partes: string[] = [];
  if (/estaci[óo]n/.test(t)) partes.push('una estación de prueba');
  if (/nodo/.test(t)) {
    partes.push(variante === 'falla' ? 'al menos dos nodos, uno de ellos desconectado o sin respuesta' : 'al menos dos nodos conectados');
  }
  if (/vigencia|fecha|hora|turno/.test(t)) {
    partes.push('fecha y hora de inicio de vigencia posterior a la actual (p. ej. el día siguiente a las 06:00)');
  }
  if (/tarifa|valor|categor|precio|monto/.test(t)) partes.push(`valores sintéticos de ${modulo.toLowerCase()} por categoría, dentro de los límites definidos`);
  if (/privilegio|permis|rol|autoriza/.test(t)) partes.push(`una cuenta con privilegios sobre ${modulo} y otra sin privilegios`);
  if (!partes.length) return `Datos sintéticos de ${modulo}, sin información real de producción.`;
  return `${capitalizar(partes.join('; '))}.`;
}

function precondicionesCU(cu: CasoUso, af: AnalisisFuncional): string {
  const pre = cu.precondiciones.map(sinPunto).filter(Boolean);
  const base = pre.length ? pre.map((p) => `${capitalizar(p)}.`).join(' ') : `${actorHumano(af)} autenticado con privilegios sobre ${af.modulo ?? 'el módulo'}.`;
  return base;
}

const etiquetaCU = (cu: CasoUso) => `${cu.codigo} ${cu.nombre}`;

// ---------------------------------------------------------------------------
// Riesgo: impacto según lo que hace el caso de uso; probabilidad según el tipo de prueba
// ---------------------------------------------------------------------------

const modificaCU = (cu: CasoUso) =>
  /crear|cambi|actualiz|registr|aprob|certific|sincroniz|elimin|editar|modific|guardar/i.test(`${cu.nombre} ${cu.descripcion.join(' ')}`);
const esSensible = (t: string) => /tarifa|pago|cobro|precio|valor|dinero|factur|saldo|monto|peaje/i.test(t);

function impactoCU(cu: CasoUso, af: AnalisisFuncional): Factor {
  const t = `${cu.nombre} ${cu.descripcion.join(' ')} ${af.modulo ?? ''}`;
  if (modificaCU(cu)) {
    return esSensible(t)
      ? { nivel: 3, motivo: `el ${cu.codigo} modifica información monetaria (${af.modulo ?? 'del módulo'}) que se aplica en la operación` }
      : { nivel: 2, motivo: `el ${cu.codigo} modifica información del negocio` };
  }
  return esSensible(t)
    ? { nivel: 2, motivo: `el ${cu.codigo} muestra información monetaria, pero no la modifica` }
    : { nivel: 1, motivo: `el ${cu.codigo} solo consulta o muestra información` };
}

function probabilidad(nivel: Nivel, motivo: string, cu: CasoUso | null): Factor {
  if (cu?.complejidad && /alta/i.test(cu.complejidad) && nivel < 3) {
    return { nivel: (nivel + 1) as Nivel, motivo: `${motivo}; el documento califica el ${cu.codigo} con complejidad alta` };
  }
  return { nivel, motivo };
}
const referenciaCU = (cu: CasoUso, detalle: string) => `${etiquetaCU(cu)}: ${limpiar(detalle)}`;

// ---------------------------------------------------------------------------
// Casos por caso de uso
// ---------------------------------------------------------------------------

/** Flujo principal: un caso por escenario (registrar, actualizar, aprobar…), cada uno con sus pasos completos. */
function casosFlujo(cu: CasoUso, af: AnalisisFuncional): BorradorAF[] {
  const { prefijo, escenarios } = escenariosDe(cu);
  const post = cu.postcondiciones.map(sinPunto).join('; ');
  const varios = escenarios.length > 1;
  return escenarios.map((e, i) => {
    const ultimo = i === escenarios.length - 1;
    const propios = redactarPasos(e.pasos, cu);
    if (i > 0) {
      // El escenario continúa desde el mensaje de éxito del anterior ("Haga clic en CONTINUAR para certificar").
      const ultimoAnterior = escenarios[i - 1].pasos[escenarios[i - 1].pasos.length - 1]?.texto ?? '';
      const puente = ultimoAnterior.match(/haga\s+clic\s+en\s+([A-ZÁÉÍÓÚ]{3,})/i)?.[1] ?? ultimoAnterior.match(/<<\s*([^>]+?)\s*>>\s*que\s+gestiona/i)?.[1];
      if (puente && propios[0]?.startsWith('Confirmar la operación en el mensaje de confirmación')) {
        propios[0] = propios[0].replace('Confirmar la operación en el mensaje de confirmación', `En el mensaje anterior, dar clic en «${capitalizar(puente.toLowerCase())}» para ${e.nombre}`);
      }
    }
    const pasos = i === 0 ? propios : [...redactarPasos(prefijo, cu), ...propios];
    const resultado = [
      e.exito ? `El sistema confirma con «${e.exito}»` : '',
      ultimo && post ? capitalizar(post) : '',
    ]
      .filter(Boolean)
      .join('. ');
    const anterior = i > 0 ? escenarios[i - 1] : null;
    return {
      tipo: 'positivo' as Tipo,
      nombre: varios ? `${etiquetaCU(cu)} – escenario ${i + 1}: ${e.nombre}` : `${etiquetaCU(cu)} – flujo principal`,
      objetivo: varios
        ? `Validar el escenario "${e.nombre}" del flujo principal del ${cu.codigo} "${cu.nombre}" (${i + 1} de ${escenarios.length}).`
        : `Validar de extremo a extremo el flujo principal del ${cu.codigo} "${cu.nombre}": ${minuscula(sinPunto(cu.descripcion[0] ?? cu.nombre))}.`,
      precondiciones: `${precondicionesCU(cu, af)}${anterior ? ` Se completó el escenario ${i} ("${anterior.nombre}") sobre los mismos datos.` : ''}`,
      pasos,
      resultadoEsperado: resultado || `El ${cu.codigo} se completa sin errores`,
      datosPrueba: datos(`${cu.descripcion.join(' ')} ${cu.textoPasos}`, af),
      criterioTexto: referenciaCU(cu, `flujo principal${varios ? ` – escenario ${e.nombre}` : ''}. ${cu.descripcion.join(' ')}`),
      herramienta: 'Playwright (prueba E2E)',
      factores: {
        impacto: impactoCU(cu, af),
        probabilidad: probabilidad(1, i === 0 ? 'es el flujo más ejercitado durante el desarrollo' : 'escenario que depende del resultado del anterior', cu),
      },
      especifico: true,
    };
  });
}

/** Ciclo completo entre casos de uso: crear o cambiar → distribuir → verificar que queda vigente. */
function casosCicloCompleto(af: AnalisisFuncional): BorradorAF[] {
  const distribucion = af.casosUso.find((cu) => /sincroniz|certific|publica|distribu|despleg/i.test(cu.nombre));
  if (!distribucion) return [];
  const origenes = af.casosUso.filter((cu) => cu !== distribucion && modificaCU(cu) && cu.pasos.length);
  const consulta = af.casosUso.find((cu) => cu !== distribucion && /consult|visualiz|\bver\b/i.test(cu.nombre));
  const indiceVigencia = af.reglas.findIndex((r) => /hasta\s+que/i.test(r));
  const reglaVigencia = indiceVigencia >= 0 ? `RN-${String(indiceVigencia + 1).padStart(2, '0')}` : null;
  const estado = indiceVigencia >= 0 ? af.reglas[indiceVigencia].match(/no\s+se\s+consideran?\s+([a-záéíóúñ]+)/i)?.[1] ?? 'vigente' : 'vigente';
  const tabla = af.requisitos.join(' ').match(/tabla\s+([A-Z0-9_]+)/)?.[1];
  const actor = actorHumano(af);

  return origenes.map((origen) => {
    const pasos: string[] = [`Iniciar sesión como ${actor} con privilegios para todas las opciones del módulo${SEPARADOR_ESPERADO}El sistema permite el acceso al módulo ${af.modulo ?? ''}`.trim()];
    for (const e of escenariosDe(origen).escenarios) {
      pasos.push(`${origen.codigo} ${origen.nombre}: ejecutar el escenario "${e.nombre}" con datos válidos${SEPARADOR_ESPERADO}${e.exito ? `El sistema muestra «${e.exito}»` : 'La operación se confirma sin errores'}`);
    }
    if (reglaVigencia) {
      pasos.push(`Consultar el estado de lo registrado antes de ejecutar el ${distribucion.codigo}${SEPARADOR_ESPERADO}Todavía no figura como ${estado} (${reglaVigencia})`);
    }
    for (const e of escenariosDe(distribucion).escenarios) {
      pasos.push(`${distribucion.codigo} ${distribucion.nombre}: ejecutar el escenario "${e.nombre}"${SEPARADOR_ESPERADO}${e.exito ? `El sistema muestra «${e.exito}»` : 'La operación se confirma sin errores'}`);
    }
    if (consulta) {
      pasos.push(`${consulta.codigo} ${consulta.nombre}: consultar la misma información${SEPARADOR_ESPERADO}Se muestran los valores nuevos con su vigencia`);
    }
    if (reglaVigencia) {
      pasos.push(`Verificar el estado después de la certificación${SEPARADOR_ESPERADO}Ahora figura como ${estado} a partir de su fecha de inicio (${reglaVigencia})`);
    }
    if (tabla) pasos.push(`Consultar la tabla ${tabla}${SEPARADOR_ESPERADO}Existe el registro histórico de la operación con fecha, usuario y valores`);

    return {
      tipo: 'positivo' as Tipo,
      nombre: `Ciclo completo: ${etiquetaCU(origen)} → ${etiquetaCU(distribucion)}`,
      objetivo: `Validar de extremo a extremo la cadena completa: ${origen.codigo} "${origen.nombre}", luego ${distribucion.codigo} "${distribucion.nombre}"${consulta ? ` y la consulta en el ${consulta.codigo}` : ''}, hasta que la información queda ${estado}.`,
      precondiciones: `${actor} con privilegios para todas las opciones. ${datos(`${origen.textoPasos} ${distribucion.textoPasos}`, af)}`,
      pasos,
      resultadoEsperado: `La información creada en el ${origen.codigo} se distribuye con el ${distribucion.codigo}${reglaVigencia ? `, solo queda ${estado} después de certificarse (${reglaVigencia})` : ''} y se consulta con los valores correctos`,
      datosPrueba: datos(`${origen.textoPasos} ${distribucion.textoPasos}`, af),
      criterioTexto: `Ciclo completo ${origen.codigo} → ${distribucion.codigo}${reglaVigencia ? ` (${reglaVigencia})` : ''}`,
      herramienta: 'Playwright (prueba E2E de extremo a extremo)',
      factores: {
        impacto: { nivel: 3, motivo: 'recorre toda la cadena hasta que la información queda en operación' },
        probabilidad: { nivel: 3, motivo: 'integra varios casos de uso y componentes' },
      },
      especifico: true,
    };
  });
}

function casoSinPrivilegios(cu: CasoUso, af: AnalisisFuncional): BorradorAF {
  const opcion = cu.pasos.find((p) => !p.esSistema && /selecciona/i.test(p.texto) && !/m[óo]dulo de administraci/i.test(p.texto))?.accion;
  return {
    tipo: 'seguridad',
    nombre: `${etiquetaCU(cu)} – usuario sin privilegios`,
    objetivo: `Verificar que un usuario autenticado sin los privilegios requeridos no pueda ejecutar el ${cu.codigo} "${cu.nombre}".`,
    precondiciones: `Cuenta de prueba autenticada sin privilegios sobre la opción "${cu.nombre}" del módulo ${af.modulo ?? ''}.`.replace(/\s+\./, '.'),
    pasos: [
      'Iniciar sesión con la cuenta sin privilegios',
      `Ingresar al módulo y buscar la opción "${cu.nombre}"${opcion ? ` (${minuscula(sinPunto(opcion))})` : ''}`,
      'Intentar acceder a la opción escribiendo directamente su URL en el navegador',
      'Intentar la operación mediante una solicitud directa al servicio (API) con el token de la cuenta sin privilegios',
      'Verificar que no se haya registrado ningún cambio',
    ],
    resultadoEsperado: `La opción no se muestra o se deniega el acceso (HTTP 403) en la interfaz y en el servicio; no se ejecuta ni registra ninguna operación del ${cu.codigo}`,
    datosPrueba: datos('privilegios', af),
    criterioTexto: referenciaCU(cu, `precondición: ${cu.precondiciones.join(' ')}`),
    herramienta: 'Playwright + Supertest (pruebas de autorización)',
    factores: {
      impacto: { nivel: 3, motivo: 'un usuario sin privilegios podría operar el módulo (control de acceso)' },
      probabilidad: { nivel: 2, motivo: 'control de acceso por rol en cada opción del módulo' },
    },
    especifico: true,
  };
}

function casosPrecondiciones(cu: CasoUso, af: AnalisisFuncional): BorradorAF[] {
  return cu.precondiciones
    .filter((p) => !/autenticad|privilegio|permiso|sesi[óo]n/i.test(p) && /\b(debe|deben|no\s+debe)\b/i.test(p))
    .map((p) => {
      const condicion = sinPunto(p);
      return {
        tipo: /hora|fecha|turno|vigencia/i.test(condicion) ? ('limite' as Tipo) : ('negativo' as Tipo),
        nombre: `${etiquetaCU(cu)} – precondición incumplida: ${resumir(minuscula(condicion), 70)}`,
        objetivo: `Verificar que el sistema impida ejecutar el ${cu.codigo} cuando no se cumple la precondición: "${condicion}".`,
        precondiciones: `${actorHumano(af)} autenticado con privilegios. Entorno preparado para incumplir la precondición.`,
        pasos: [
          ...pasosHasta(cu, /ingresa\s+los\s+datos|registra\s+los\s+datos|valores|guardar/i, 5),
          /hora|fecha|turno/i.test(condicion)
            ? 'Ingresar una fecha y hora igual a la actual, otra un minuto anterior y, si aplica, una que caiga dentro del turno en curso'
            : `Preparar un escenario que incumpla la condición: ${minuscula(condicion)}`,
          'Intentar guardar la operación',
          'Repetir con un valor que sí cumpla la condición (p. ej. un minuto después de la hora actual, fuera del turno en curso)',
        ],
        resultadoEsperado: `Con la precondición incumplida el sistema rechaza la operación con un mensaje claro y no registra cambios; con un valor válido la operación continúa`,
        datosPrueba: datos(condicion, af),
        criterioTexto: referenciaCU(cu, `precondición: ${condicion}`),
        herramienta: 'Playwright + control del reloj del sistema',
        factores: {
          impacto: impactoCU(cu, af),
          probabilidad: /hora|fecha|turno|vigencia/i.test(condicion)
            ? { nivel: 3 as Nivel, motivo: 'lógica de fechas, horas o turnos' }
            : probabilidad(2, 'precondición del caso de uso', cu),
        },
        especifico: true,
      };
    });
}

function casosCancelacion(cu: CasoUso, af: AnalisisFuncional): BorradorAF[] {
  return cu.cancelaciones.map((c) => {
    const boton = c.contexto.match(/«(.+)»/)?.[1] ?? 'Confirmar';
    const efecto = sinPunto(c.efecto).replace(/\s+por\s+el$/, ' por el usuario');
    return {
      tipo: 'validacion' as Tipo,
      nombre: `${etiquetaCU(cu)} – cancelar en la confirmación de «${boton}»`,
      objetivo: `Verificar que al cancelar la confirmación de «${boton}» en el ${cu.codigo} el sistema ${minuscula(efecto)}.`,
      precondiciones: precondicionesCU(cu, af),
      pasos: [
        ...pasosHasta(cu, new RegExp(`<<\\s*${boton.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*>>`, 'i'), 5),
        `Llegar al mensaje de confirmación que ofrece los botones «${boton}» y «Cancelar»`,
        `Dar clic en «Cancelar» en lugar de «${boton}»`,
        `Verificar que el sistema ${minuscula(efecto)}`,
        'Consultar el registro y verificar que no se guardó ningún cambio',
      ],
      resultadoEsperado: `El sistema ${minuscula(efecto)}; la información queda exactamente como estaba antes de la confirmación`,
      datosPrueba: datos(cu.pasos.map((p) => p.texto).join(' '), af),
      criterioTexto: referenciaCU(cu, `flujo alterno: botón «Cancelar» en la ${c.contexto} – ${efecto}`),
      herramienta: 'Playwright (prueba E2E)',
      factores: { impacto: impactoCU(cu, af), probabilidad: probabilidad(1, 'flujo alterno sencillo', cu) },
      especifico: true,
    };
  });
}

function casoIrreversible(cu: CasoUso, af: AnalisisFuncional): BorradorAF {
  return {
    tipo: 'validacion',
    nombre: `${etiquetaCU(cu)} – advertencia de operación irreversible`,
    objetivo: `Verificar que, antes de confirmar el ${cu.codigo}, el sistema advierta que la operación no se puede reversar y que, una vez confirmada, no exista forma de deshacerla.`,
    precondiciones: precondicionesCU(cu, af),
    pasos: [
      ...pasosHasta(cu, /no\s+se\s+pueden?\s+reversar|permanentes/i, 5),
      'Verificar que el mensaje de confirmación indique que la operación no se puede reversar',
      'Confirmar la operación',
      'Buscar en la interfaz alguna opción para deshacer o revertir la operación confirmada',
      'Consultar el registro y verificar que conserva los valores confirmados',
    ],
    resultadoEsperado: 'El sistema advierte explícitamente que la operación no se puede reversar; después de confirmar no existe opción para deshacerla y el registro conserva los valores confirmados',
    datosPrueba: datos(cu.pasos.map((p) => p.texto).join(' '), af),
    criterioTexto: referenciaCU(cu, 'advertencia "Si continúa con el proceso estos no se pueden reversar"'),
    factores: { impacto: impactoCU(cu, af), probabilidad: probabilidad(1, 'advertencia y ausencia de la opción de deshacer', cu) },
    especifico: true,
  };
}

function casosValidaciones(cu: CasoUso, af: AnalisisFuncional): BorradorAF[] {
  return cu.validaciones.map((v) => {
    const regla = sinPunto(v.validacion);
    const observacion = sinPunto(v.observacion);
    const esFecha = /fecha|hora|vigencia|turno/i.test(`${v.campo} ${regla}`);
    const esBoton = /^bot[óo]n/i.test(v.campo);
    const pasos = esBoton
      ? [
          ...pasosHasta(cu, new RegExp(v.campo.replace(/^bot[óo]n\s+/i, ''), 'i'), 4),
          `Sin cumplir la condición (${minuscula(regla)}), dar clic en «${v.campo.replace(/^bot[óo]n\s+/i, '')}»`,
          'Verificar que el sistema no permita continuar e informe el motivo',
          `Cumplir la condición y repetir la acción con «${v.campo.replace(/^bot[óo]n\s+/i, '')}»`,
        ]
      : [
          ...pasosHasta(cu, /ingresa\s+los\s+datos|registra\s+los\s+datos|valores/i, 4),
          esFecha && /solap|igual|coincid/i.test(regla + observacion)
            ? `Ingresar en «${v.campo}» un valor que se solape o coincida con el de un registro vigente`
            : esFecha && /turno/i.test(regla + observacion)
              ? `Ingresar en «${v.campo}» una hora que caiga dentro del turno actualmente abierto`
              : `Ingresar en «${v.campo}» un valor que incumpla la validación: ${minuscula(regla)}`,
          'Intentar guardar',
          observacion ? `Verificar que ${minuscula(enPresente(observacion))}` : 'Verificar que el sistema rechace el valor con un mensaje claro',
          `Corregir «${v.campo}» con un valor válido y guardar`,
        ];
    return {
      tipo: esFecha ? ('limite' as Tipo) : ('validacion' as Tipo),
      nombre: `${etiquetaCU(cu)} – validación de «${v.campo}»: ${resumir(minuscula(regla), 60)}`,
      objetivo: `Verificar la validación de «${v.campo}» en el ${cu.codigo}: ${minuscula(regla)}${observacion ? `. ${capitalizar(observacion)}` : ''}.`,
      precondiciones: `${precondicionesCU(cu, af)}${esFecha ? ' Existe un registro vigente con el cual comparar las fechas.' : ''}`,
      pasos,
      resultadoEsperado: observacion
        ? `${capitalizar(enPresente(observacion))}; con el valor inválido no se registra nada y con el valor válido la operación continúa`
        : `El sistema exige que se cumpla: ${minuscula(regla)}; mientras no se cumpla no permite continuar`,
      datosPrueba: datos(`${v.campo} ${regla} ${observacion}`, af),
      criterioTexto: referenciaCU(cu, `validación «${v.campo}»: ${regla}${observacion ? ` – ${observacion}` : ''}`),
      factores: {
        impacto: impactoCU(cu, af),
        probabilidad: esFecha
          ? { nivel: 3 as Nivel, motivo: 'lógica de fechas, vigencias o turnos' }
          : probabilidad(2, 'regla de validación específica del documento', cu),
      },
      especifico: true,
    };
  });
}

function preparacionExcepcion(fe: FlujoExcepcion): string {
  const c = fe.condicion.toLowerCase();
  if (/conectividad|conexi[óo]n|nodo/.test(c)) return 'Desconectar o bloquear la comunicación con uno de los nodos de la estación de prueba';
  if (/no hay|no se encontr|sin resultados|no arrojan/.test(c)) return 'Elegir criterios sin registros asociados (p. ej. una estación sin datos) o aplicar filtros que no arrojen resultados';
  if (/fecha|hora/.test(c)) return 'Ingresar como inicio de vigencia una fecha y hora igual o anterior a la actual';
  return `Preparar el escenario de la excepción: ${fe.condicion}`;
}

function casoExcepcion(fe: FlujoExcepcion, cu: CasoUso | null, af: AnalisisFuncional): BorradorAF {
  const esConexion = /conectividad|conexi[óo]n|nodo/i.test(fe.condicion + fe.nombre);
  const esFecha = /fecha|hora/i.test(fe.condicion);
  const pasos = [
    ...(cu ? pasosHasta(cu, esFecha ? /ingresa\s+los\s+datos|valores/i : esConexion ? /conexi[óo]n|sincroniz/i : /consultar|muestra\s+las/i, 4) : []),
    preparacionExcepcion(fe),
    cu ? `Continuar con el ${cu.codigo} hasta el punto en que se dispara la excepción` : 'Ejecutar la operación que dispara la excepción',
    fe.mensaje ? `Verificar que el sistema muestra el mensaje: "${resumir(fe.mensaje, 220)}"` : 'Verificar que el sistema muestra un mensaje claro de la excepción',
    ...fe.acciones.map((a) => `Verificar que el usuario puede ${minuscula(sinPunto(a)).replace(/\s+si$/, '')}`),
    'Verificar que no se registraron datos incompletos o inconsistentes',
  ];
  return {
    tipo: esConexion ? 'error' : esFecha ? 'limite' : 'negativo',
    nombre: `${cu ? `${etiquetaCU(cu)} – ` : ''}${fe.codigo} ${fe.nombre}`,
    objetivo: `Verificar el flujo de excepción ${fe.codigo} "${fe.nombre}"${cu ? ` dentro del ${cu.codigo}` : ''}: si ${minuscula(sinPunto(fe.condicion))}, el sistema informa al usuario y no deja la información a medias.`,
    precondiciones: cu ? precondicionesCU(cu, af) : `${actorHumano(af)} autenticado con privilegios.`,
    pasos,
    resultadoEsperado: fe.mensaje
      ? `El sistema muestra el mensaje "${resumir(fe.mensaje, 260)}"${fe.acciones.length ? ' y permite al usuario corregir y reintentar' : ''}; no se registran cambios parciales`
      : 'El sistema informa la excepción con un mensaje claro y no registra cambios parciales',
    datosPrueba: datos(`${fe.condicion} ${cu?.nombre ?? ''}`, af, esConexion ? 'falla' : 'normal'),
    criterioTexto: `${cu ? `${etiquetaCU(cu)} – ` : ''}${fe.codigo} ${fe.nombre}: ${fe.condicion}`,
    herramienta: esConexion ? 'Prueba manual con simulación de falla de red / Playwright' : undefined,
    factores: {
      impacto: cu ? impactoCU(cu, af) : { nivel: 2, motivo: 'excepción general del módulo' },
      probabilidad: esConexion
        ? { nivel: 3, motivo: 'depende de la comunicación con componentes remotos (red y nodos)' }
        : esFecha
          ? { nivel: 3, motivo: 'lógica de fechas y horas' }
          : probabilidad(1, 'condición sencilla de reproducir y controlar', cu),
    },
    especifico: true,
  };
}

function casosErrores(cu: CasoUso, af: AnalisisFuncional): BorradorAF[] {
  const reintento = /ejecutar\s+nuevamente|nuevamente\s+solo|que\s+presentaron\s+falla|reintent/i.test(cu.pasos.map((p) => p.texto).join(' '));
  const parcial = /no\s+impide\s+que\s+el\s+sistema\s+certifique/i.test(cu.pasos.map((p) => p.texto).join(' '));
  const colores = /color\s+ROJO/i.test(cu.pasos.map((p) => p.texto).join(' '));
  return cu.errores.map((e) => {
    // Destino afectado según el propio mensaje: "en uno o más nodos", "en una o más cajas"…
    const destino = e.detalle.match(/en\s+(uno|una)\s+o\s+m[aá]s\s+([a-záéíóúñ]+)/i);
    const plural = destino?.[2] ?? 'destinos';
    const articulo = destino?.[1]?.toLowerCase() ?? 'uno';
    const singular = plural.replace(/es$/i, '').replace(/s$/i, '');
    return {
    tipo: 'error' as Tipo,
    nombre: `${etiquetaCU(cu)} – ${e.titulo.toLowerCase()} en ${articulo} o más ${plural}`,
    objetivo: `Verificar el manejo del "${e.titulo}" en el ${cu.codigo}: ${minuscula(sinPunto(e.detalle))}.`,
    precondiciones: `${precondicionesCU(cu, af)} Escenario con varios ${plural}, uno de ellos sin comunicación.`,
    pasos: [
      ...pasosHasta(cu, new RegExp(e.titulo, 'i'), 5),
      `Provocar una falla de comunicación en uno de los ${plural} durante el proceso`,
      `Verificar que el sistema muestra el mensaje «${e.titulo}»: "${sinPunto(e.detalle)}"`,
      ...(colores ? [`Verificar que el ${singular} con falla se muestra en color ROJO y los demás con su estado correcto`] : []),
      ...(parcial ? [`Verificar que los ${plural} sin falla sí completan el proceso`] : []),
      ...(reintento ? [`Restablecer la comunicación y ejecutar nuevamente el proceso solo sobre el ${singular} que falló`] : []),
      `Verificar que el sistema identifica el ${singular} afectado`,
    ],
    resultadoEsperado: `Se muestra «${e.titulo}» con el detalle "${sinPunto(e.detalle)}"${colores ? `, el ${singular} con falla se identifica en rojo` : ''}${parcial ? `, los ${plural} sin falla completan el proceso` : ''}${reintento ? ` y el proceso puede repetirse sobre el ${singular} afectado` : ''}`,
    datosPrueba: `Varios ${plural}, uno de ellos sin comunicación. ${datos(cu.textoPasos, af, 'falla')}`,
    criterioTexto: referenciaCU(cu, `${e.titulo}: ${e.detalle}`),
    herramienta: 'Prueba manual con simulación de falla de red',
    factores: {
      impacto: impactoCU(cu, af),
      probabilidad: { nivel: 3 as Nivel, motivo: `falla de comunicación con componentes remotos (${plural})` },
    },
    especifico: true,
  };
  });
}

// ---------------------------------------------------------------------------
// Requisitos y reglas
// ---------------------------------------------------------------------------

const raiz = (w: string) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').slice(0, 6);
const VACIAS = new Set(['permit', 'sistem', 'debe', 'deben', 'cada', 'todas', 'todos', 'estaci', 'tarifa', 'usuari', 'proces', 'datos', 'regist']);
function relacionado(texto: string, af: AnalisisFuncional): CasoUso | null {
  const palabras = new Set(
    (texto.match(/[a-záéíóúñ]{5,}/gi) ?? []).map(raiz).filter((w) => !VACIAS.has(w)),
  );
  let mejor: CasoUso | null = null;
  let puntos = 0;
  for (const cu of af.casosUso) {
    const fuente = `${cu.nombre} ${cu.nombre} ${cu.descripcion.join(' ')} ${cu.precondiciones.join(' ')} ${cu.validaciones
      .map((v) => `${v.campo} ${v.validacion}`)
      .join(' ')}`;
    const delCU = new Set((fuente.match(/[a-záéíóúñ]{5,}/gi) ?? []).map(raiz));
    let n = 0;
    for (const w of palabras) if (delCU.has(w)) n++;
    if (n > puntos) {
      puntos = n;
      mejor = cu;
    }
  }
  return puntos >= 1 ? mejor : null;
}

function casoRequisito(texto: string, i: number, af: AnalisisFuncional): BorradorAF {
  const codigo = `RF-${String(i + 1).padStart(2, '0')}`;
  const req = sinPunto(texto);
  const cu = relacionado(req, af);
  const tabla = req.match(/tabla\s+([A-Z0-9_]+)/)?.[1];
  const conectividad = /conectividad|conexi[óo]n/i.test(req);
  const vigencia = /vigencia|conflicto/i.test(req);
  const pasos = [
    `Iniciar sesión como ${actorHumano(af)} con privilegios`,
    cu ? `Ejecutar el ${etiquetaCU(cu)} con datos válidos` : `Ejecutar la funcionalidad: ${minuscula(req)}`,
    ...(conectividad ? ['Repetir con uno de los nodos desconectado y verificar que el sistema detecta la falta de conectividad antes de aplicar cambios'] : []),
    ...(vigencia ? ['Intentar registrar un rango de vigencia que se cruce con el de un registro existente'] : []),
    ...(tabla ? [`Consultar la tabla ${tabla} y verificar el registro histórico de la operación (valores anteriores y nuevos, fecha y usuario)`] : []),
    `Verificar que se cumple el requisito: ${minuscula(req)}`,
  ];
  return {
    tipo: conectividad ? 'integracion' : vigencia ? 'validacion' : tabla ? 'validacion' : 'positivo',
    nombre: `${codigo} – ${resumir(req, 80)}`,
    objetivo: `Verificar el requisito funcional ${codigo}: ${minuscula(req)}.`,
    precondiciones: `${actorHumano(af)} con privilegios.${cu ? ` Requisito cubierto por el ${etiquetaCU(cu)}.` : ''}`,
    pasos,
    resultadoEsperado: conectividad
      ? 'El sistema valida la conectividad antes de aplicar cambios: si un nodo no responde lo informa y no aplica cambios parciales'
      : vigencia
        ? 'El sistema impide registrar rangos de vigencia que se crucen; para cada periodo existe un único registro vigente'
        : tabla
          ? `Cada operación queda registrada en ${tabla} con sus valores, fecha y usuario`
          : `El requisito se cumple: ${minuscula(req)}`,
    datosPrueba: datos(req, af, conectividad ? 'falla' : 'normal'),
    criterioTexto: `${codigo}: ${req}`,
    especifico: true,
  };
}

function casoRegla(texto: string, i: number, af: AnalisisFuncional): BorradorAF {
  const codigo = `RN-${String(i + 1).padStart(2, '0')}`;
  const regla = sinPunto(texto);
  const cu = relacionado(regla, af);
  const ejecutar = cu ? `Ejecutar el ${etiquetaCU(cu)}` : `Ejecutar la operación del módulo ${af.modulo ?? ''}`.trim();
  const base = {
    nombre: `${codigo} – ${resumir(regla, 80)}`,
    criterioTexto: `${codigo}: ${regla}`,
    precondiciones: `${actorHumano(af)} con privilegios.${cu ? ` Regla aplicada en el ${etiquetaCU(cu)}.` : ''}`,
    datosPrueba: datos(regla, af),
    especifico: true,
  };

  const soloRol = regla.match(/^s[óo]lo\s+(?:el|la|los|las)?\s*(.+?)\s+(?:puede|pueden)\s+(.+)$/i);
  if (soloRol) {
    const [, rol, accion] = soloRol;
    return {
      ...base,
      tipo: 'seguridad',
      objetivo: `Verificar la regla ${codigo}: únicamente ${rol} puede ${minuscula(accion)}.`,
      pasos: [
        `Iniciar sesión con un usuario que no pertenezca a ${rol}`,
        `${ejecutar} e intentar ${minuscula(accion)}`,
        'Verificar que el sistema lo impide y no registra cambios',
        `Iniciar sesión con un usuario de ${rol} y repetir la operación`,
        'Verificar que la operación se completa',
      ],
      resultadoEsperado: `Solo ${rol} puede ${minuscula(accion)}; cualquier otro usuario recibe acceso denegado y no se registran cambios`,
    };
  }

  const hasta = regla.match(/no\s+se\s+consideran?\s+([a-záéíóúñ]+)\s+hasta\s+que\s+(.+)$/i);
  if (hasta) {
    const [, estado, condicion] = hasta;
    return {
      ...base,
      tipo: 'validacion',
      objetivo: `Verificar la regla ${codigo}: los registros no quedan ${estado} hasta que ${minuscula(condicion)}.`,
      pasos: [
        `${ejecutar} y registrar la información sin completar el paso: ${minuscula(condicion)}`,
        `Verificar que el registro aún no figura como ${estado}`,
        `Completar el paso pendiente: ${minuscula(condicion)}`,
        `Verificar que ahora el registro figura como ${estado}`,
      ],
      resultadoEsperado: `Mientras no se cumpla que ${minuscula(condicion)}, el registro no está ${estado}; después sí`,
    };
  }

  if (/registrar\s+la\s+fecha|usuario\s+que\s+realiza|auditor|hist[óo]ric|trazabilidad/i.test(regla)) {
    return {
      ...base,
      tipo: 'validacion',
      objetivo: `Verificar la regla ${codigo}: ${minuscula(regla)}.`,
      pasos: [
        `${ejecutar} modificando un registro existente`,
        'Consultar el registro de auditoría o histórico de la operación',
        'Verificar la fecha, la hora y el usuario que realizó el cambio, junto con los valores anteriores y nuevos',
        'Verificar que el registro de auditoría no se pueda editar ni eliminar desde la aplicación',
      ],
      resultadoEsperado: 'Cada modificación queda registrada con fecha, hora y usuario, y ese registro no se puede alterar',
      herramienta: 'Consulta a base de datos / Supertest',
    };
  }

  if (/conectad|conexi[óo]n|conectividad/i.test(regla)) {
    return {
      ...base,
      tipo: 'integracion',
      objetivo: `Verificar la regla ${codigo}: ${minuscula(regla)}.`,
      pasos: [
        'Dejar sin conexión uno de los componentes que deben recibir la actualización (p. ej. una estación o nodo)',
        `${ejecutar} sobre ese componente`,
        'Verificar que el sistema informa la falta de conexión y no marca la actualización como aplicada',
        'Restablecer la conexión y repetir la operación',
        'Verificar que la actualización se recibe correctamente',
      ],
      resultadoEsperado: 'Sin conexión la actualización no se aplica y se informa al usuario; con conexión se aplica correctamente',
      datosPrueba: datos(`${regla} nodo`, af, 'falla'),
    };
  }

  if (/\btodos?\s+los\b|\btodas?\s+las\b|uniforme/i.test(regla)) {
    return {
      ...base,
      tipo: 'integracion',
      objetivo: `Verificar la regla ${codigo}: ${minuscula(regla)}.`,
      pasos: [
        `${ejecutar} sobre un escenario con varios componentes destino (p. ej. una estación con varios nodos)`,
        'Consultar el valor aplicado en cada uno de los componentes destino',
        'Comparar los valores entre sí y con los registrados en el sistema central',
      ],
      resultadoEsperado: 'Todos los componentes destino quedan con los mismos valores registrados en el sistema central, sin diferencias',
    };
  }

  if (/l[íi]mites?|m[áa]xim|m[íi]nim|normativ/i.test(regla)) {
    return {
      ...base,
      tipo: 'limite',
      objetivo: `Verificar mediante valores límite la regla ${codigo}: ${minuscula(regla)}.`,
      pasos: [
        `${ejecutar} con un valor exactamente en el límite permitido`,
        'Repetir con un valor inmediatamente por encima del límite',
        'Repetir con un valor inmediatamente por debajo del mínimo (si existe)',
        'Repetir con valores no válidos: cero, negativo, vacío y texto',
      ],
      resultadoEsperado: 'El sistema acepta los valores dentro de los límites y rechaza los demás con un mensaje claro, sin registrar cambios',
    };
  }

  if (/\bno\s+(deben?|se\s+permite|puede|pueden)\b|solap|duplic/i.test(regla)) {
    return {
      ...base,
      tipo: 'negativo',
      objetivo: `Verificar que el sistema impida incumplir la regla ${codigo}: ${minuscula(regla)}.`,
      pasos: [
        `${ejecutar} con datos que incumplan la regla (p. ej. ${/solap|fecha|rango/i.test(regla) ? 'un rango de fechas que se cruce con uno existente' : 'un registro duplicado'})`,
        'Intentar guardar',
        'Verificar que el sistema rechaza la operación con un mensaje claro',
        'Verificar que no se registró ningún cambio',
        'Repetir con datos que cumplan la regla y verificar que se guarda',
      ],
      resultadoEsperado: `El sistema rechaza los datos que incumplen la regla ${codigo} sin registrar cambios y acepta los que la cumplen`,
    };
  }

  if (/\bdeben?\b/i.test(regla)) {
    return {
      ...base,
      tipo: 'validacion',
      objetivo: `Verificar que el sistema exija la regla ${codigo}: ${minuscula(regla)}.`,
      pasos: [
        `${ejecutar} omitiendo lo que exige la regla`,
        'Verificar que el sistema no permite continuar e indica qué falta',
        `${ejecutar} cumpliendo la regla`,
        'Verificar que la operación se completa',
      ],
      resultadoEsperado: `El sistema exige que ${minuscula(enPresente(regla))}; sin cumplirlo no permite continuar`,
    };
  }

  return {
    ...base,
    tipo: 'positivo',
    objetivo: `Verificar la regla ${codigo}: ${minuscula(regla)}.`,
    pasos: [`${ejecutar} con datos válidos`, `Verificar que se cumple: ${minuscula(regla)}`],
    resultadoEsperado: `Se cumple la regla ${codigo}: ${minuscula(regla)}`,
  };
}

// ===========================================================================
// Análisis profundo: técnicas adicionales de diseño de pruebas
// ===========================================================================
//
// Además de los casos directos de cada caso de uso, se aplican técnicas que
// usa un analista de QA al leer el documento con detalle:
//   - partición de equivalencia por cada opción o combinación enumerada;
//   - partición por cada tipo/categoría listado en requisitos y descripciones;
//   - valores inválidos en los campos de valores (vacío, cero, negativo, formato, máximo);
//   - análisis de valores límite sobre rangos de vigencia y solapamientos;
//   - cada capacidad adicional descrita ("Permite actualizar…", "Permite aprobar…");
//   - cada postcondición condicionada ("…inhabilita los campos si ya existen");
//   - cada nota o regla escrita dentro de los pasos ("solo permite editar si…");
//   - cada botón con navegación descrita y cada mensaje con su texto exacto;
//   - cada estado visual por color, concurrencia y auditoría por operación;
//   - funcionalidades del alcance que no tienen caso de uso (brechas).

const oraciones = (texto: string) =>
  limpiar(texto)
    .replace(/Nota importante:/gi, '. ')
    .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¡¿•])|\s•\s|\s(?=¡|Mensaje de confirmaci|Muestra (?:el )?mensaje|Acompañado|\d\.\s[A-ZÁÉÍÓÚ])|(?<=[a-záéíóúñ])\s(?=Sistema\s[a-záéíóúñ])/)
    .map((o) => o.replace(/^[•▪o]\s+/, '').trim())
    .filter((o) => o.length > 20);

const clave = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, '')
    .slice(0, 80);

function casosConfiguraciones(cu: CasoUso, af: AnalisisFuncional): BorradorAF[] {
  return cu.configuraciones.map((conf, i) => ({
    tipo: 'positivo' as Tipo,
    nombre: `${etiquetaCU(cu)} – combinación ${i + 1}: ${resumir(conf, 75)}`,
    objetivo: `Verificar el ${cu.codigo} con la combinación de opciones "${conf}" (partición de equivalencia sobre las opciones que enumera el documento).`,
    precondiciones: `${precondicionesCU(cu, af)} Escenario de prueba configurado para la combinación "${conf}".`,
    pasos: [
      ...pasosHasta(cu, /selecciona\s+las|habilit|ingresa\s+los\s+datos|valores/i, 4),
      `Habilitar únicamente las opciones de la combinación: ${conf}`,
      'Ingresar valores válidos en cada campo habilitado',
      'Verificar que el sistema muestra solo los campos correspondientes a la combinación',
      'Guardar y confirmar la operación',
      'Consultar el resultado y verificar que se registró exactamente la combinación elegida, sin campos de otras opciones',
    ],
    resultadoEsperado: `El sistema muestra y registra únicamente los campos de "${conf}"; las opciones no seleccionadas no se registran`,
    datosPrueba: `Combinación: ${conf}. ${datos(cu.textoPasos, af)}`,
    criterioTexto: referenciaCU(cu, `opción enumerada en el documento: ${conf}`),
    factores: { impacto: impactoCU(cu, af), probabilidad: probabilidad(1, 'combinación de opciones habilitables', cu) },
    especifico: true,
  }));
}

/** Listas de tipos o categorías: "(categoría plena, especial, ejes, seguridad vial, sobre tasa)". */
function tiposDelDocumento(af: AnalisisFuncional): string[] {
  const fuentes = [...af.requisitos, ...af.casosUso.flatMap((c) => c.descripcion)];
  for (const f of fuentes) {
    const m = f.match(/\(([^()]{10,200})\)/);
    if (!m) continue;
    const items = m[1]
      .split(/\s*,\s*|\s+y\s+/)
      .map((x) => x.replace(/^(categor[íi]as?|tipo|tarifas?)\s+/i, '').trim())
      .filter((x) => x.length >= 3 && x.split(' ').length <= 4);
    if (items.length >= 3) return Array.from(new Set(items));
  }
  return [];
}

function casosPorTipo(cu: CasoUso, tipos: string[], af: AnalisisFuncional): BorradorAF[] {
  const texto = cu.descripcion.join(' ').toLowerCase();
  const aplica = tipos.filter((t) => texto.includes(t.toLowerCase().split(' ')[0].slice(0, 5)));
  if (aplica.length < 3 || !modificaCU(cu)) return [];
  return aplica.map((t) => ({
    tipo: 'positivo' as Tipo,
    nombre: `${etiquetaCU(cu)} – tipo «${t}»`,
    objetivo: `Verificar el ${cu.codigo} para el tipo «${t}» de forma aislada (partición por tipo).`,
    precondiciones: `${precondicionesCU(cu, af)} Escenario donde aplica el tipo «${t}».`,
    pasos: [
      ...pasosHasta(cu, /selecciona\s+las|ingresa\s+los\s+datos|valores/i, 4),
      `Habilitar solo el tipo «${t}» e ingresar valores válidos para todas sus categorías`,
      'Guardar y confirmar la operación',
      `Verificar que los valores del tipo «${t}» se registran correctamente y que los demás tipos no cambian`,
    ],
    resultadoEsperado: `Los valores del tipo «${t}» quedan registrados tal como se ingresaron y no se alteran los de otros tipos`,
    datosPrueba: `Tipo: ${t}. ${datos(cu.textoPasos, af)}`,
    criterioTexto: referenciaCU(cu, `tipo «${t}» listado en el documento`),
    factores: { impacto: impactoCU(cu, af), probabilidad: probabilidad(1, 'cada tipo tiene campos y cálculos propios', cu) },
    especifico: true,
  }));
}

const CLASES_INVALIDAS: { nombre: string; dato: string; esperado: string; prob: Nivel }[] = [
  { nombre: 'campo de valor vacío', dato: 'dejar vacío uno de los campos de valor habilitados', esperado: 'el sistema indica que el campo es obligatorio y no guarda', prob: 2 },
  { nombre: 'valor cero o negativo', dato: 'ingresar 0 y luego -1 en un campo de valor', esperado: 'el sistema rechaza valores no positivos con un mensaje claro', prob: 3 },
  { nombre: 'valor no numérico', dato: 'ingresar letras, espacios y caracteres especiales (p. ej. "abc", "12a", "$%&") en un campo de valor', esperado: 'el campo no acepta caracteres no numéricos o el sistema los rechaza al guardar', prob: 2 },
  { nombre: 'decimales y separadores', dato: 'ingresar valores con decimales y separador de miles (p. ej. 12.500, 12,5)', esperado: 'el sistema interpreta el valor según el formato definido o lo rechaza de forma consistente, sin redondeos inesperados', prob: 3 },
  { nombre: 'valor excesivamente grande', dato: 'ingresar un valor de muchos dígitos (p. ej. 999999999999)', esperado: 'el sistema rechaza el valor fuera de rango sin errores técnicos ni desbordamientos', prob: 2 },
];

function casosValoresInvalidos(cu: CasoUso, af: AnalisisFuncional): BorradorAF[] {
  if (!modificaCU(cu) || !/valor(es)?\b/i.test(cu.textoPasos)) return [];
  return CLASES_INVALIDAS.map((c) => ({
    tipo: 'negativo' as Tipo,
    nombre: `${etiquetaCU(cu)} – ${c.nombre}`,
    objetivo: `Verificar que el ${cu.codigo} rechace datos inválidos en los campos de valor: ${c.nombre}.`,
    precondiciones: precondicionesCU(cu, af),
    pasos: [
      ...pasosHasta(cu, /ingresa\s+los\s+datos|registra\s+los\s+datos|valores/i, 4),
      capitalizar(c.dato),
      'Intentar guardar',
      `Verificar que ${c.esperado}`,
      'Verificar que no se registró ningún cambio',
    ],
    resultadoEsperado: `${capitalizar(c.esperado)}; no se registra ningún cambio`,
    datosPrueba: capitalizar(c.dato),
    criterioTexto: referenciaCU(cu, `validación de datos de entrada en campos de valor (${c.nombre})`),
    herramienta: 'Playwright (pruebas parametrizadas)',
    factores: {
      impacto: impactoCU(cu, af),
      probabilidad: { nivel: c.prob, motivo: c.prob === 3 ? 'conversión y límites de valores numéricos, donde se concentran los defectos' : 'validación básica de datos de entrada' },
    },
    especifico: true,
  }));
}

const ESCENARIOS_SOLAPE: { nombre: string; rango: string; esperado: 'rechaza' | 'acepta' }[] = [
  { nombre: 'mismo inicio que el vigente', rango: 'inicio igual al inicio del rango vigente', esperado: 'rechaza' },
  { nombre: 'inicio dentro del rango vigente', rango: 'inicio un día después del inicio vigente y fin posterior al fin vigente', esperado: 'rechaza' },
  { nombre: 'fin dentro del rango vigente', rango: 'inicio anterior al vigente y fin dentro del rango vigente', esperado: 'rechaza' },
  { nombre: 'rango que contiene al vigente', rango: 'inicio antes y fin después del rango vigente', esperado: 'rechaza' },
  { nombre: 'rango contiguo al vigente', rango: 'inicio inmediatamente después del fin del rango vigente', esperado: 'acepta' },
  { nombre: 'rango sin cruce', rango: 'rango completamente posterior al vigente', esperado: 'acepta' },
];

const ESCENARIOS_RANGO: { nombre: string; dato: string }[] = [
  { nombre: 'sin fecha de inicio', dato: 'dejar vacía la fecha de inicio de vigencia' },
  { nombre: 'sin fecha de fin', dato: 'dejar vacía la fecha de fin de vigencia' },
  { nombre: 'fin anterior al inicio', dato: 'ingresar una fecha de fin anterior a la de inicio' },
  { nombre: 'inicio igual al fin', dato: 'ingresar la misma fecha y hora como inicio y fin' },
];

function casosVigencia(af: AnalisisFuncional): BorradorAF[] {
  const reglas = af.reglas.map((r, i) => ({ r, codigo: `RN-${String(i + 1).padStart(2, '0')}` }));
  const solape = reglas.find((x) => /solap|cruc|traslap/i.test(x.r));
  const rango = reglas.find((x) => /rango\s+de\s+vigencia|inicio\s+y\s+fin/i.test(x.r));
  const cu =
    af.casosUso.find((c) => c.validaciones.some((v) => /solap|vigencia/i.test(`${v.campo} ${v.validacion}`))) ??
    af.casosUso.find((c) => modificaCU(c)) ??
    null;
  const ejecutar = cu ? `Ejecutar el ${etiquetaCU(cu)} hasta el ingreso de fechas` : 'Iniciar el registro de un nuevo rango de vigencia';
  const casos: BorradorAF[] = [];
  const fac = (motivo: string) => ({
    impacto: cu ? impactoCU(cu, af) : { nivel: 3 as Nivel, motivo: 'define qué valor aplica en cada periodo' },
    probabilidad: { nivel: 3 as Nivel, motivo },
  });
  if (solape) {
    for (const e of ESCENARIOS_SOLAPE) {
      casos.push({
        tipo: e.esperado === 'rechaza' ? 'limite' : 'positivo',
        nombre: `${solape.codigo} – solapamiento: ${e.nombre}`,
        objetivo: `Verificar la regla ${solape.codigo} con un rango de prueba con ${e.rango} (análisis de valores límite sobre fechas).`,
        precondiciones: `${actorHumano(af)} con privilegios. Existe un rango vigente registrado (p. ej. del día 1 al día 30 del mes siguiente).`,
        pasos: [ejecutar, `Ingresar un rango con ${e.rango}`, 'Guardar y confirmar', e.esperado === 'rechaza' ? 'Verificar que el sistema rechaza el rango por solapamiento' : 'Verificar que el sistema acepta el rango'],
        resultadoEsperado:
          e.esperado === 'rechaza'
            ? 'El sistema rechaza el rango con un mensaje de solapamiento y no registra cambios'
            : 'El sistema acepta el rango porque no se cruza con el vigente',
        datosPrueba: `Rango vigente: día 1 al día 30. Rango de prueba: ${e.rango}.`,
        criterioTexto: `${solape.codigo}: ${sinPunto(solape.r)} – escenario: ${e.nombre}`,
        factores: e.esperado === 'rechaza' ? fac('cruces de fechas entre rangos') : { ...fac('cruces de fechas entre rangos'), probabilidad: { nivel: 2, motivo: 'rango válido cercano al límite' } },
        especifico: true,
      });
    }
  }
  if (rango) {
    for (const e of ESCENARIOS_RANGO) {
      casos.push({
        tipo: 'limite',
        nombre: `${rango.codigo} – rango de vigencia: ${e.nombre}`,
        objetivo: `Verificar la regla ${rango.codigo} cuando se intenta ${e.dato}.`,
        precondiciones: `${actorHumano(af)} con privilegios.`,
        pasos: [ejecutar, capitalizar(e.dato), 'Intentar guardar', 'Verificar que el sistema exige un rango de vigencia completo y coherente'],
        resultadoEsperado: 'El sistema rechaza el rango incompleto o incoherente con un mensaje claro y no registra cambios',
        datosPrueba: capitalizar(e.dato),
        criterioTexto: `${rango.codigo}: ${sinPunto(rango.r)} – escenario: ${e.nombre}`,
        factores: /sin fecha/.test(e.nombre) ? { ...fac('validación de rangos de fechas'), probabilidad: { nivel: 2, motivo: 'campo obligatorio de fecha' } } : fac('validación de rangos de fechas'),
        especifico: true,
      });
    }
  }
  return casos;
}

function casosCapacidades(cu: CasoUso, af: AnalisisFuncional): BorradorAF[] {
  return cu.descripcion.slice(1).filter((d) => /^permite\b/i.test(d)).map((d) => {
    const capacidad = sinPunto(d).replace(/^permite\s+/i, '');
    return {
      tipo: 'positivo' as Tipo,
      nombre: `${etiquetaCU(cu)} – ${resumir(capacidad, 80)}`,
      objetivo: `Verificar la capacidad descrita en el ${cu.codigo}: ${minuscula(capacidad)}.`,
      precondiciones: precondicionesCU(cu, af),
      pasos: [
        ...pasosHasta(cu, /selecciona\s+las|ingresa\s+los\s+datos|valores/i, 3),
        `${capitalizar(imperativo(capacidad))}`,
        'Confirmar la operación',
        'Verificar el mensaje de confirmación y el estado final del registro',
      ],
      resultadoEsperado: `El sistema permite ${minuscula(capacidad)} y refleja el cambio en el registro`,
      datosPrueba: datos(`${capacidad} ${cu.textoPasos}`, af),
      criterioTexto: referenciaCU(cu, `descripción: ${d}`),
      factores: { impacto: impactoCU(cu, af), probabilidad: probabilidad(1, 'capacidad secundaria del caso de uso', cu) },
      especifico: true,
    };
  });
}

function casosPostcondiciones(cu: CasoUso, af: AnalisisFuncional): BorradorAF[] {
  return cu.postcondiciones
    .flatMap((p) => p.split(/\s+e\s+(?=inhabilita|bloquea|deshabilita)/i))
    .filter((p) => /\bsi\b|inhabilita|bloquea|deshabilita|programad/i.test(p))
    .map((p) => {
      const post = sinPunto(p);
      return {
        tipo: 'validacion' as Tipo,
        nombre: `${etiquetaCU(cu)} – postcondición: ${resumir(minuscula(post), 75)}`,
        objetivo: `Verificar la postcondición del ${cu.codigo}: ${minuscula(post)}.`,
        precondiciones: precondicionesCU(cu, af),
        pasos: [
          `Ejecutar el ${etiquetaCU(cu)} hasta el final`,
          `Verificar que ${minuscula(enPresente(post))}`,
          'Volver a ingresar a la misma opción con el mismo escenario y verificar el comportamiento',
        ],
        resultadoEsperado: capitalizar(enPresente(post)),
        datosPrueba: datos(`${post} ${cu.textoPasos}`, af),
        criterioTexto: referenciaCU(cu, `postcondición: ${post}`),
        factores: { impacto: impactoCU(cu, af), probabilidad: probabilidad(1, 'estado posterior a la operación', cu) },
        especifico: true,
      };
    });
}

/** Notas y reglas escritas dentro de los pasos. */
function casosNotas(cu: CasoUso, af: AnalisisFuncional): BorradorAF[] {
  const vistos = new Set<string>();
  const salida: BorradorAF[] = [];
  for (const o of oraciones(cu.textoPasos)) {
    if (/¿|está seguro|no se pueden reversar|tenga en cuenta que la fecha|acompañado del bot|por favor (espere|consulte)|^usuario (ingresa|accede)|^sistema (despliega|muestra)|^¡/i.test(o)) continue;
    // Contenido de un mensaje con apartados ("Reglas de negocio: …", "Sincronización: …").
    if (/^(\d\.\s+)?[A-ZÁÉÍÓÚ][a-záéíóúñ ]{2,30}:\s/.test(o)) continue;
    const restriccion = /\b(s[óo]lo|[úu]nicamente)\s+permite|\bno\s+(permite|se\s+puede|debe)|deber[áa]\b/i.test(o);
    const condicional = /^si\s+/i.test(o) || /\bsi\s+(no|hay|existe|presenta)/i.test(o);
    if (/^no\s+cierre\b/i.test(o)) continue; // instrucción al usuario dentro de un mensaje de espera
    const reinicio = /reiniciar[áa]|no\s+salir/i.test(o);
    const parcial = /no\s+impide/i.test(o);
    const capacidad = /\bpermite\b|\bpermitir[áa]\b|\bpuede\s+ejecutar/i.test(o);
    if (!(restriccion || condicional || reinicio || parcial || capacidad)) continue;
    const k = clave(o);
    if (vistos.has(k)) continue;
    vistos.add(k);
    const texto = resumir(o, 260);
    const tipo: Tipo = reinicio || parcial ? 'error' : restriccion ? 'negativo' : 'validacion';
    const pasos = reinicio
      ? [...pasosHasta(cu, /espere|conexi[óo]n|sincroniz/i, 4), 'Iniciar el proceso y, mientras está en curso, salir del módulo o cerrar la pestaña', 'Volver a ingresar al módulo', `Verificar el comportamiento descrito: ${minuscula(sinPunto(texto))}`]
      : parcial
        ? [...pasosHasta(cu, /sincroniz|certific/i, 4), 'Preparar varios destinos, uno de ellos con falla', 'Ejecutar el proceso', `Verificar: ${minuscula(sinPunto(texto))}`]
        : restriccion
          ? (() => {
              const m = sinPunto(o).match(/s[óo]lo\s+permite\s+(.+?)\s+si\s+(.+)$/i);
              const previos = pasosHasta(cu, /ingresa\s+los\s+datos|valores|editar|aprobar/i, 4);
              if (!m) {
                return [...previos, `Preparar un escenario que incumpla la condición: ${minuscula(sinPunto(texto))}`, 'Intentar la operación', 'Verificar que el sistema la impide y explica el motivo', 'Repetir en un escenario que sí cumpla la condición y verificar que se permite'];
              }
              const [, accion, condicion] = m;
              return [
                ...previos,
                `Preparar un escenario donde NO se cumpla la condición: ${minuscula(condicion)}`,
                `Intentar ${minuscula(accion)}`,
                'Verificar que el sistema lo impide y explica el motivo',
                `Preparar un escenario donde sí se cumpla: ${minuscula(condicion)}`,
                `${capitalizar(minuscula(accion))} y verificar que el sistema lo permite`,
              ];
            })()
          : [...pasosHasta(cu, /ingresa\s+los\s+datos|valores|sincroniz|certific/i, 4), `Preparar el escenario descrito: ${minuscula(sinPunto(texto))}`, 'Ejecutar la operación', 'Verificar que el sistema se comporta como lo describe el documento'];
    salida.push({
      tipo,
      nombre: `${etiquetaCU(cu)} – ${resumir(minuscula(sinPunto(o)), 80)}`,
      objetivo: `Verificar la condición escrita en los pasos del ${cu.codigo}: "${sinPunto(texto)}".`,
      precondiciones: precondicionesCU(cu, af),
      pasos,
      resultadoEsperado: restriccion
        ? `El sistema solo permite la operación cuando se cumple la condición; en otro caso la impide con un mensaje claro`
        : `El sistema se comporta como indica el documento: ${minuscula(sinPunto(texto))}`,
      datosPrueba: datos(`${o} ${cu.textoPasos}`, af, reinicio || parcial ? 'falla' : 'normal'),
      criterioTexto: referenciaCU(cu, `nota del documento: ${o}`),
      factores: {
        impacto: impactoCU(cu, af),
        probabilidad:
          reinicio || parcial
            ? { nivel: 3, motivo: 'interrupciones y fallas parciales durante procesos largos' }
            : restriccion
              ? probabilidad(2, 'restricción particular descrita en los pasos', cu)
              : probabilidad(1, 'comportamiento descrito en los pasos', cu),
      },
      especifico: true,
    });
    if (salida.length >= 8) break;
  }
  return salida;
}

/** Botones con navegación descrita: «Aceptar» que redirecciona a…, «No» que no aplica… */
function casosBotones(cu: CasoUso, af: AnalisisFuncional): BorradorAF[] {
  const vistos = new Set<string>();
  const salida: BorradorAF[] = [];
  for (const m of cu.textoPasos.matchAll(/<<\s*([^>]{1,30}?)\s*>>\s*(?:que\s+)?((?:redirecciona|retorna|regresa|habilita|no\s+aplica|vuelve)\b[^<]{3,140}?)(?=\s+y\s+el\s+bot|,\s*el\s+bot|\.\s|$|<<|\s+(?:Al\s+dar|Si\s+no|Muestra|Sistema|Usuario|Web|\d{1,2}\s)|\s+(?=[A-ZÁÉÍÓÚ][a-záéíóúñ]+\s))/g)) {
    const boton = m[1].trim();
    if (/^cancelar$/i.test(boton)) continue;
    const efecto = sinPunto(m[2]);
    const k = `${boton}|${clave(efecto)}`;
    if (vistos.has(k)) continue;
    vistos.add(k);
    salida.push({
      tipo: 'validacion',
      nombre: `${etiquetaCU(cu)} – botón «${boton}»: ${resumir(minuscula(efecto), 70)}`,
      objetivo: `Verificar que el botón «${boton}» del ${cu.codigo} ${minuscula(efecto)}.`,
      precondiciones: precondicionesCU(cu, af),
      pasos: [
        ...pasosHasta(cu, new RegExp(`<<\\s*${boton.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}\\s*>>`, 'i'), 4),
        `Llegar al mensaje que ofrece el botón «${boton}»`,
        `Dar clic en «${boton}»`,
        `Verificar que el sistema ${minuscula(efecto)}`,
      ],
      resultadoEsperado: `Al dar clic en «${boton}» el sistema ${minuscula(efecto)}`,
      datosPrueba: datos(cu.textoPasos, af),
      criterioTexto: referenciaCU(cu, `botón «${boton}» que ${efecto}`),
      factores: { impacto: { nivel: 1, motivo: 'navegación entre pantallas' }, probabilidad: probabilidad(2, 'varias rutas de navegación', cu) },
      especifico: true,
    });
  }
  return salida;
}

/** Un caso por mensaje del sistema con su texto exacto. */
function casosMensajes(cu: CasoUso, af: AnalisisFuncional): BorradorAF[] {
  const salida: BorradorAF[] = [];
  const vistos = new Set<string>();
  // Mensajes con apartados numerados: "1. Revisar vigencia: … 2. Sincronización: …"
  for (const p of cu.pasos) {
    const apartados = [...p.texto.matchAll(/(?:^|\s)\d\.\s+([A-ZÁÉÍÓÚ][a-záéíóúñ ]{2,30}):\s/g)].map((m) => m[1].trim());
    if (apartados.length < 3) continue;
    const titulo = p.texto.match(/((?:Precauci[óo]n|Advertencia|Importante)(?:\s+[a-záéíóúñ]{1,3}){0,1}(?:\s+[A-ZÁÉÍÓÚ][a-záéíóúñ]+){0,2})/)?.[1]?.trim() ?? 'mensaje de condiciones';
    salida.push({
      tipo: 'validacion',
      nombre: `${etiquetaCU(cu)} – contenido de «${resumir(titulo, 50)}»`,
      objetivo: `Verificar que el mensaje «${titulo}» del ${cu.codigo} presente completas las ${apartados.length} condiciones del documento: ${apartados.join(', ')}.`,
      precondiciones: precondicionesCU(cu, af),
      pasos: [
        ...pasosHasta(cu, /precauci|advertencia/i, 3),
        `Verificar que el mensaje muestra el título «${titulo}»`,
        ...apartados.map((a, i) => `Verificar el apartado ${i + 1}: «${a}» con su texto completo`),
        'Verificar los botones del mensaje y su comportamiento',
      ],
      resultadoEsperado: `El mensaje muestra las ${apartados.length} condiciones (${apartados.join(', ')}) con el texto especificado`,
      datosPrueba: datos(cu.textoPasos, af),
      criterioTexto: referenciaCU(cu, `mensaje «${titulo}»: ${apartados.join(', ')}`),
      factores: { impacto: { nivel: 2, motivo: 'el usuario decide continuar según estas advertencias' }, probabilidad: { nivel: 1, motivo: 'texto estático' } },
      especifico: true,
    });
  }
  for (const p of cu.pasos) {
    const exclamaciones = [...p.texto.matchAll(/¡[^!¡]{3,220}!/g)].map((m) => m[0]);
    if (!exclamaciones.length) continue;
    const principal = [...exclamaciones].sort((a, b) => b.length - a.length)[0];
    const k = clave(principal);
    if (vistos.has(k)) continue;
    vistos.add(k);
    const siguiente = p.texto.slice(p.texto.indexOf(principal) + principal.length).match(/^\s*((?:Por favor|Haga clic|Estableciendo|No cierre)[^¡<]{5,220}?)(?=\s*(?:Acompañado|¡|<<|$|\d{1,2}\s))/)?.[1];
    const espera = /espere|estableciendo|sincronizando|certificar tarifas/i.test(p.texto);
    salida.push({
      tipo: 'validacion',
      nombre: `${etiquetaCU(cu)} – mensaje ${principal}`,
      objetivo: `Verificar que el ${cu.codigo} muestre el mensaje ${principal} con el texto exacto del documento${espera ? ' y que se mantenga mientras dura el proceso' : ''}.`,
      precondiciones: precondicionesCU(cu, af),
      pasos: [
        ...pasosHasta(cu, new RegExp(principal.slice(0, 40).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')), 4),
        'Ejecutar la acción que muestra el mensaje',
        `Verificar el texto exacto: ${exclamaciones.join(' ')}${siguiente ? ` ${sinPunto(siguiente)}` : ''}`,
        ...(espera ? ['Verificar que el mensaje permanece visible hasta que termina el proceso y luego se cierra'] : ['Verificar los botones del mensaje y a dónde lleva cada uno']),
      ],
      resultadoEsperado: `Se muestra ${exclamaciones.join(' ')}${siguiente ? ` ${sinPunto(siguiente)}` : ''}, sin errores de redacción ni ortografía`,
      datosPrueba: datos(cu.textoPasos, af),
      criterioTexto: referenciaCU(cu, `mensaje del sistema: ${exclamaciones.join(' ')}`),
      factores: { impacto: { nivel: 1, motivo: 'texto informativo para el usuario' }, probabilidad: { nivel: 2, motivo: 'textos largos propensos a diferencias con lo especificado' } },
      especifico: true,
    });
  }
  return salida;
}

function casosColores(cu: CasoUso, af: AnalisisFuncional): BorradorAF[] {
  const vistos = new Set<string>();
  const salida: BorradorAF[] = [];
  for (const m of cu.textoPasos.matchAll(/color\s+([A-ZÁÉÍÓÚ]{3,})\s+(.{10,140}?)(?=\s•|\.\s|\.$|$|,\s+certificaci|\s+y\s+en\s+color)/g)) {
    const color = m[1];
    if (vistos.has(color)) continue;
    vistos.add(color);
    const significado = sinPunto(m[2]);
    salida.push({
      tipo: 'validacion',
      nombre: `${etiquetaCU(cu)} – estado en color ${color}`,
      objetivo: `Verificar que el sistema use el color ${color} para ${minuscula(significado)}.`,
      precondiciones: `${precondicionesCU(cu, af)} Escenario que produzca el estado representado por el color ${color}.`,
      pasos: [
        ...pasosHasta(cu, /color/i, 4),
        `Provocar el estado: ${minuscula(significado)}`,
        `Verificar que el elemento correspondiente se muestra en color ${color}`,
        'Verificar que los demás elementos conservan el color de su propio estado',
      ],
      resultadoEsperado: `El estado "${minuscula(significado)}" se muestra en color ${color}`,
      datosPrueba: datos(cu.textoPasos, af, /ROJO/.test(color) ? 'falla' : 'normal'),
      criterioTexto: referenciaCU(cu, `color ${color}: ${significado}`),
      factores: { impacto: { nivel: 2, motivo: 'el operador decide qué hacer según el color mostrado' }, probabilidad: probabilidad(1, 'representación visual de estados', cu) },
      especifico: true,
    });
  }
  return salida;
}

function casoConcurrencia(cu: CasoUso, af: AnalisisFuncional): BorradorAF {
  return {
    tipo: 'error',
    nombre: `${etiquetaCU(cu)} – dos usuarios a la vez sobre el mismo registro`,
    objetivo: `Verificar que el ${cu.codigo} mantenga la información íntegra cuando dos usuarios lo ejecutan al mismo tiempo sobre el mismo elemento.`,
    precondiciones: `Dos cuentas con privilegios sobre ${af.modulo ?? 'el módulo'}, en navegadores distintos.`,
    pasos: [
      `Abrir el ${etiquetaCU(cu)} con ambas cuentas sobre el mismo elemento (p. ej. la misma estación)`,
      'Ingresar valores distintos en cada sesión',
      'Confirmar la operación en ambas sesiones casi al mismo tiempo',
      'Verificar qué valores quedaron registrados y qué mensaje recibió cada usuario',
    ],
    resultadoEsperado: 'Solo una operación se aplica o la segunda se rechaza con un aviso; no quedan valores mezclados ni registros duplicados',
    datosPrueba: `Dos usuarios con privilegios. ${datos(cu.textoPasos, af)}`,
    criterioTexto: referenciaCU(cu, 'integridad ante operaciones simultáneas'),
    herramienta: 'Prueba manual en dos navegadores / k6',
    factores: { impacto: impactoCU(cu, af), probabilidad: { nivel: 3, motivo: 'operaciones simultáneas (condiciones de carrera)' } },
    especifico: true,
  };
}

function casoAuditoriaCU(cu: CasoUso, af: AnalisisFuncional, regla: string | null): BorradorAF {
  return {
    tipo: 'validacion',
    nombre: `${etiquetaCU(cu)} – registro de auditoría de la operación`,
    objetivo: `Verificar que cada operación del ${cu.codigo} quede registrada con fecha, hora y usuario${regla ? ` (${regla})` : ''}.`,
    precondiciones: precondicionesCU(cu, af),
    pasos: [
      `Ejecutar el ${etiquetaCU(cu)} con datos válidos`,
      'Consultar el registro de auditoría o histórico de la operación',
      'Verificar fecha, hora, usuario, acción y valores anteriores y nuevos',
    ],
    resultadoEsperado: 'La operación queda registrada con fecha, hora, usuario y valores, y el registro no se puede modificar',
    datosPrueba: datos(cu.textoPasos, af),
    criterioTexto: referenciaCU(cu, `auditoría de la operación${regla ? ` – ${regla}` : ''}`),
    herramienta: 'Consulta a base de datos / Supertest',
    factores: { impacto: { nivel: 2, motivo: 'afecta la trazabilidad y las auditorías' }, probabilidad: probabilidad(2, 'registro adicional por cada operación', cu) },
    especifico: true,
  };
}

/** Funcionalidades del alcance que ningún caso de uso desarrolla. */
function casosBrechas(af: AnalisisFuncional): BorradorAF[] {
  const salida: BorradorAF[] = [];
  const textoCU = af.casosUso.map((cu) => `${cu.nombre} ${cu.descripcion.join(' ')} ${cu.textoPasos}`).join(' ');
  const raicesCU = new Set((textoCU.match(/[a-záéíóúñ]{4,}/gi) ?? []).map((w) => raiz(w).slice(0, 5)));
  const nombresCU = new Set(
    af.casosUso.flatMap((cu) => `${cu.nombre} ${cu.descripcion.join(' ')}`.match(/[a-záéíóúñ]{4,}/gi) ?? []).map((w) => raiz(w).slice(0, 5)),
  );
  for (const item of af.alcance) {
    for (const parte of item.split(/(?<=[a-záéíóúñ.])\s+(?=[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+r\s)/)) {
      const t = sinPunto(parte);
      const verbo = raiz(t.split(' ')[0]).slice(0, 5);
      const especiales = (t.match(/[a-záéíóúñ]{5,}/gi) ?? [])
        .map((w) => raiz(w).slice(0, 5))
        .filter((r) => /^(histo|repor|expor|impor|impri|desca|notif|anter)/.test(r) && !raicesCU.has(r));
      if (nombresCU.has(verbo) && !especiales.length) continue;
      salida.push({
        tipo: 'positivo',
        nombre: `Alcance sin caso de uso: ${resumir(t, 80)}`,
        objetivo: `Verificar la funcionalidad del alcance "${t}", que el documento no desarrolla en ningún caso de uso (brecha a confirmar con el analista funcional).`,
        precondiciones: `${actorHumano(af)} con privilegios.`,
        pasos: ['Buscar en el módulo la opción que cubre esta funcionalidad', `Ejecutar: ${minuscula(t)}`, 'Verificar que la información mostrada es completa y correcta'],
        resultadoEsperado: `La funcionalidad "${minuscula(t)}" existe y funciona; si no existe, se reporta como brecha del documento`,
        datosPrueba: datos(t, af),
        criterioTexto: `Alcance: ${t}`,
        factores: { impacto: { nivel: 2, motivo: 'funcionalidad comprometida en el alcance' }, probabilidad: { nivel: 3, motivo: 'no tiene caso de uso que la especifique' } },
        especifico: true,
      });
    }
  }
  return salida;
}

/** Todos los casos adicionales del análisis profundo. */
function casosProfundos(af: AnalisisFuncional): BorradorAF[] {
  const casos: BorradorAF[] = [];
  const tipos = tiposDelDocumento(af);
  const reglaAuditoria = af.reglas.find((r) => /registrar\s+la\s+fecha|usuario\s+que\s+realiza|auditor/i.test(r)) ?? null;
  for (const cu of af.casosUso) {
    if (escenariosDe(cu).escenarios.length < 2) casos.push(...casosCapacidades(cu, af));
    casos.push(...casosPostcondiciones(cu, af));
    casos.push(...casosConfiguraciones(cu, af));
    casos.push(...casosPorTipo(cu, tipos, af));
    casos.push(...casosValoresInvalidos(cu, af));
    casos.push(...casosNotas(cu, af));
    casos.push(...casosBotones(cu, af));
    casos.push(...casosMensajes(cu, af));
    casos.push(...casosColores(cu, af));
    if (modificaCU(cu)) {
      casos.push(casoConcurrencia(cu, af));
      if (reglaAuditoria) casos.push(casoAuditoriaCU(cu, af, sinPunto(reglaAuditoria)));
    }
  }
  casos.push(...casosVigencia(af));
  casos.push(...casosBrechas(af));
  return casos;
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

export function casosDesdeAnalisisFuncional(af: AnalisisFuncional): BorradorAF[] {
  const casos: BorradorAF[] = [];
  const excepciones = new Map(af.excepciones.map((f) => [f.codigo, f]));
  const usadas = new Set<string>();

  for (const cu of af.casosUso) {
    if (cu.pasos.length) casos.push(...casosFlujo(cu, af));
    casos.push(casoSinPrivilegios(cu, af));
    casos.push(...casosPrecondiciones(cu, af));
    casos.push(...casosValidaciones(cu, af));
    for (const codigo of cu.excepciones) {
      const fe = excepciones.get(codigo);
      if (fe) {
        casos.push(casoExcepcion(fe, cu, af));
        usadas.add(codigo);
      }
    }
    casos.push(...casosErrores(cu, af));
    casos.push(...casosCancelacion(cu, af));
    if (cu.irreversible && modificaCU(cu)) casos.push(casoIrreversible(cu, af));
  }

  casos.push(...casosCicloCompleto(af));

  // Flujos de excepción que ningún caso de uso referencia.
  for (const fe of af.excepciones) if (!usadas.has(fe.codigo)) casos.push(casoExcepcion(fe, null, af));

  af.requisitos.forEach((r, i) => casos.push(casoRequisito(r, i, af)));
  af.reglas.forEach((r, i) => casos.push(casoRegla(r, i, af)));

  // Análisis profundo, sin repetir casos con el mismo nombre.
  const nombres = new Set(casos.map((c) => clave(c.nombre)));
  for (const c of casosProfundos(af)) {
    const k = clave(c.nombre);
    if (nombres.has(k)) continue;
    nombres.add(k);
    casos.push(c);
  }

  // Orden de lectura: por caso de uso, luego requisitos, reglas y el resto.
  const grupo = (n: string) => (/^Ciclo completo/.test(n) ? 'A0' : n.match(/^CU-\d+/)?.[0] ?? (/^RF-/.test(n) ? 'X1' : /^RN-/.test(n) ? 'X2' : 'X3'));
  return casos
    .map((c, i) => ({ c, i }))
    .sort((a, b) => grupo(a.c.nombre).localeCompare(grupo(b.c.nombre)) || a.i - b.i)
    .map(({ c }) => c);
}

/** Resumen del proyecto en líneas "Apartado: texto". */
export function resumenAnalisisFuncional(af: AnalisisFuncional): string[] {
  const lineas: string[] = [];
  const titulo = [af.nombre, af.producto ? `(${af.producto})` : ''].filter(Boolean).join(' ');
  lineas.push(`Proyecto: ${titulo || af.modulo || 'Análisis funcional'}${af.contexto ? `. ${resumir(af.contexto, 420)}` : ''}`);
  if (af.alcance.length) lineas.push(`Alcance: ${af.alcance.length} funcionalidades: ${af.alcance.map((a) => minuscula(sinPunto(a))).slice(0, 7).join('; ')}.`);
  if (af.actores.length) lineas.push(`Actores: ${af.actores.join(', ')}.`);
  if (af.requisitos.length) lineas.push(`Requisitos funcionales: ${af.requisitos.length} (RF-01 a RF-${String(af.requisitos.length).padStart(2, '0')}).`);
  if (af.reglas.length) lineas.push(`Reglas de negocio: ${af.reglas.length}; entre ellas: ${af.reglas.slice(0, 3).map((r) => minuscula(sinPunto(r))).join('; ')}.`);
  if (af.casosUso.length) {
    lineas.push(
      `Casos de uso: ${af.casosUso.map((c) => `${c.codigo} ${c.nombre}${c.complejidad ? ` (complejidad ${c.complejidad.toLowerCase()})` : ''}`).join(', ')}.`,
    );
  }
  if (af.excepciones.length) lineas.push(`Flujos de excepción: ${af.excepciones.map((f) => `${f.codigo} ${f.nombre}`).join(', ')}.`);
  return lineas;
}
