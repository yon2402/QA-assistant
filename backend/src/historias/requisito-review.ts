/**
 * Revisión estática del requisito (Historia de Usuario + criterios).
 *
 * Analiza el texto antes de diseñar pruebas y señala lo que un QA preguntaría
 * en un refinamiento: términos ambiguos, criterios incompletos, límites sin
 * definir, falta de escenarios negativos, etc. Cada hallazgo trae el fragmento
 * exacto del documento y una pregunta concreta para el Product Owner.
 *
 * Es 100 % basado en reglas: el mismo texto siempre produce el mismo resultado
 * y cada hallazgo se puede explicar.
 */

export type Severidad = 'ALTA' | 'MEDIA' | 'BAJA';

export interface Hallazgo {
  id: string;
  severidad: Severidad;
  categoria: string;
  titulo: string;
  detalle: string;
  fragmento: string | null;
  termino: string | null;
  pregunta: string;
}

export interface RevisionRequisito {
  puntaje: number;
  nivel: 'Bueno' | 'Aceptable' | 'Necesita aclaración';
  resumen: { alta: number; media: number; baja: number };
  hallazgos: Hallazgo[];
  cumple: string[];
}

const CATEGORIA = {
  AMBIGUEDAD: 'Ambigüedad',
  COMPLETITUD: 'Completitud',
  LIMITES: 'Valores límite',
  NEGATIVOS: 'Escenarios negativos',
  SEGURIDAD: 'Permisos y roles',
  CONSISTENCIA: 'Consistencia',
  MENSAJES: 'Mensajes al usuario',
  DATOS: 'Datos de prueba',
  ESTADOS: 'Estados y transiciones',
  MEDIBLE: 'Requisito no medible',
} as const;

interface TerminoAmbiguo {
  termino: string;
  severidad: Severidad;
  pregunta: string;
}

/** Términos que no se pueden verificar con una prueba objetiva. */
const TERMINOS_AMBIGUOS: TerminoAmbiguo[] = [
  { termino: 'por definir', severidad: 'ALTA', pregunta: '¿Cuál es el valor o comportamiento definitivo de este punto y quién lo confirma?' },
  { termino: 'tbd', severidad: 'ALTA', pregunta: 'Este punto está marcado como pendiente (TBD). ¿Cuál es la definición final?' },
  { termino: 'pendiente de definir', severidad: 'ALTA', pregunta: '¿Cuándo se define este punto y cuál será su valor?' },
  { termino: 'lo antes posible', severidad: 'MEDIA', pregunta: '¿Cuál es el tiempo máximo aceptable, en segundos o minutos?' },
  { termino: 'rápido', severidad: 'MEDIA', pregunta: '¿Cuál es el tiempo de respuesta máximo esperado (p. ej. ≤ 2 s con N usuarios)?' },
  { termino: 'rápidamente', severidad: 'MEDIA', pregunta: '¿Cuál es el tiempo de respuesta máximo esperado (p. ej. ≤ 2 s con N usuarios)?' },
  { termino: 'inmediatamente', severidad: 'MEDIA', pregunta: '¿Qué tiempo máximo se considera "inmediato" (en segundos)?' },
  { termino: 'en tiempo real', severidad: 'MEDIA', pregunta: '¿Cuál es la latencia máxima aceptable para considerarlo "tiempo real"?' },
  { termino: 'fácil', severidad: 'MEDIA', pregunta: '¿Qué criterio objetivo define que es fácil (número de pasos, clics, tiempo de la tarea)?' },
  { termino: 'fácilmente', severidad: 'MEDIA', pregunta: '¿Qué criterio objetivo define que es fácil (número de pasos, clics, tiempo de la tarea)?' },
  { termino: 'intuitivo', severidad: 'MEDIA', pregunta: '¿Cómo se mide que la interfaz es intuitiva? ¿Hay una guía de diseño o prototipo de referencia?' },
  { termino: 'amigable', severidad: 'MEDIA', pregunta: '¿Qué criterio verificable define una interfaz "amigable"?' },
  { termino: 'adecuado', severidad: 'MEDIA', pregunta: '¿Qué valor o condición concreta se considera adecuada?' },
  { termino: 'adecuada', severidad: 'MEDIA', pregunta: '¿Qué valor o condición concreta se considera adecuada?' },
  { termino: 'apropiado', severidad: 'MEDIA', pregunta: '¿Qué valor o condición concreta se considera apropiada?' },
  { termino: 'apropiada', severidad: 'MEDIA', pregunta: '¿Qué valor o condición concreta se considera apropiada?' },
  { termino: 'suficiente', severidad: 'MEDIA', pregunta: '¿Cuál es la cantidad mínima exacta que se considera suficiente?' },
  { termino: 'eficiente', severidad: 'MEDIA', pregunta: '¿Con qué métrica se mide la eficiencia (tiempo, consumo, número de pasos)?' },
  { termino: 'óptimo', severidad: 'MEDIA', pregunta: '¿Qué valor objetivo define el resultado óptimo?' },
  { termino: 'óptima', severidad: 'MEDIA', pregunta: '¿Qué valor objetivo define el resultado óptimo?' },
  { termino: 'flexible', severidad: 'MEDIA', pregunta: '¿Qué variaciones concretas debe soportar la funcionalidad?' },
  { termino: 'razonable', severidad: 'MEDIA', pregunta: '¿Cuál es el valor exacto que se considera razonable?' },
  { termino: 'oportuno', severidad: 'MEDIA', pregunta: '¿Cuál es el plazo exacto en que debe ocurrir?' },
  { termino: 'oportuna', severidad: 'MEDIA', pregunta: '¿Cuál es el plazo exacto en que debe ocurrir?' },
  { termino: 'etc.', severidad: 'MEDIA', pregunta: 'La lista termina en "etc.". ¿Cuáles son todos los elementos que se deben soportar?' },
  { termino: 'entre otros', severidad: 'MEDIA', pregunta: 'La lista está abierta ("entre otros"). ¿Cuál es la lista completa?' },
  { termino: 'y/o', severidad: 'MEDIA', pregunta: '"y/o" admite dos lecturas. ¿Deben cumplirse ambas condiciones o basta con una?' },
  { termino: 'si es posible', severidad: 'MEDIA', pregunta: '¿Este comportamiento es obligatorio u opcional? ¿Qué pasa si no es posible?' },
  { termino: 'cuando aplique', severidad: 'MEDIA', pregunta: '¿En qué casos exactos aplica?' },
  { termino: 'según corresponda', severidad: 'MEDIA', pregunta: '¿Cuál es la regla que define qué corresponde en cada caso?' },
  { termino: 'normalmente', severidad: 'BAJA', pregunta: '¿Qué ocurre en los casos que no son "normales"?' },
  { termino: 'generalmente', severidad: 'BAJA', pregunta: '¿Cuáles son las excepciones a este comportamiento general?' },
  { termino: 'aproximadamente', severidad: 'BAJA', pregunta: '¿Cuál es el valor exacto o el margen de tolerancia permitido?' },
  { termino: 'algunos', severidad: 'BAJA', pregunta: '¿Cuáles son exactamente o cuántos son?' },
  { termino: 'algunas', severidad: 'BAJA', pregunta: '¿Cuáles son exactamente o cuántas son?' },
  { termino: 'varios', severidad: 'BAJA', pregunta: '¿Cuántos exactamente?' },
  { termino: 'varias', severidad: 'BAJA', pregunta: '¿Cuántas exactamente?' },
  { termino: 'muchos', severidad: 'BAJA', pregunta: '¿Cuál es la cantidad concreta esperada?' },
  { termino: 'pocos', severidad: 'BAJA', pregunta: '¿Cuál es la cantidad concreta esperada?' },
];

const MAX_AMBIGUOS = 8;
const MAX_LIMITES = 3;
const PESO: Record<Severidad, number> = { ALTA: 12, MEDIA: 6, BAJA: 2 };

// ---------------------------------------------------------------------------
// Utilidades de texto
// ---------------------------------------------------------------------------

const VOCALES: Record<string, string> = { a: '[aá]', e: '[eé]', i: '[ií]', o: '[oó]', u: '[uúü]', á: '[aá]', é: '[eé]', í: '[ií]', ó: '[oó]', ú: '[uúü]' };

function escapar(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

/** Regex que tolera tildes omitidas y respeta límites de palabra en español. */
function regexTermino(termino: string): RegExp {
  const cuerpo = [...termino.toLowerCase()].map((ch) => VOCALES[ch] ?? escapar(ch)).join('').replace(/ /g, '\\s+');
  const inicio = /^[\p{L}\p{N}]/u.test(termino) ? '(?<![\\p{L}\\p{N}])' : '';
  const fin = /[\p{L}\p{N}]$/u.test(termino) ? '(?![\\p{L}\\p{N}])' : '';
  return new RegExp(`${inicio}${cuerpo}${fin}`, 'iu');
}

/** Devuelve la oración (o línea) que contiene la posición dada, recortada. */
function fragmentoEn(texto: string, indice: number, largoMax = 180): string {
  const separadores = /[\n.;!?]/;
  let ini = indice;
  while (ini > 0 && !separadores.test(texto[ini - 1])) ini--;
  let fin = indice;
  while (fin < texto.length && !separadores.test(texto[fin])) fin++;
  // Conserva el "etc." completo si el término terminaba en punto.
  if (texto[fin] === '.' && /etc$/i.test(texto.slice(Math.max(0, fin - 3), fin))) fin++;
  let frag = texto.slice(ini, fin).replace(/\s+/g, ' ').trim();
  frag = frag.replace(/^[-•*\d.)\s]+/, '').trim();
  if (frag.length > largoMax) {
    const rel = Math.max(0, indice - ini - Math.floor(largoMax / 2));
    frag = (rel > 0 ? '…' : '') + frag.slice(rel, rel + largoMax).trim() + '…';
  }
  return frag;
}

function lineas(texto: string) {
  return texto
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

const tiene = (texto: string, re: RegExp) => re.test(texto);

// ---------------------------------------------------------------------------
// Reglas
// ---------------------------------------------------------------------------

function revisarAmbiguedad(texto: string, add: (h: Omit<Hallazgo, 'id'>) => void) {
  const vistos = new Set<string>();
  let total = 0;
  for (const t of TERMINOS_AMBIGUOS) {
    if (total >= MAX_AMBIGUOS) break;
    const m = regexTermino(t.termino).exec(texto);
    if (!m) continue;
    // Evita duplicar variantes (adecuado/adecuada) con la misma pregunta.
    if (vistos.has(t.pregunta)) continue;
    vistos.add(t.pregunta);
    total++;
    add({
      severidad: t.severidad,
      categoria: t.severidad === 'ALTA' ? CATEGORIA.COMPLETITUD : CATEGORIA.AMBIGUEDAD,
      titulo: t.severidad === 'ALTA' ? `Punto sin definir: "${m[0]}"` : `Término ambiguo: "${m[0]}"`,
      detalle:
        t.severidad === 'ALTA'
          ? 'El documento deja este punto abierto; no es posible diseñar un resultado esperado verificable.'
          : 'El término es subjetivo o abierto, por lo que dos personas pueden interpretar distinto el resultado esperado.',
      fragmento: fragmentoEn(texto, m.index),
      termino: m[0],
      pregunta: t.pregunta,
    });
  }
}

function revisarCriterios(texto: string, criterios: string, add: (h: Omit<Hallazgo, 'id'>) => void, cumple: string[]) {
  const ls = lineas(texto);
  const tieneSeccion = /criterios?\s+de\s+aceptaci[oó]n/i.test(texto) || criterios.trim().length > 0;
  const dado = ls.filter((l) => /^(dado|given)\b/i.test(l)).length;
  const cuando = ls.filter((l) => /^(cuando|when)\b/i.test(l)).length;
  const entonces = ls.filter((l) => /^(entonces|then)\b/i.test(l)).length;

  if (!tieneSeccion && dado === 0) {
    add({
      severidad: 'ALTA',
      categoria: CATEGORIA.COMPLETITUD,
      titulo: 'No hay criterios de aceptación',
      detalle: 'Sin criterios de aceptación no existe un resultado esperado acordado contra el cual aprobar o rechazar la funcionalidad.',
      fragmento: null,
      termino: null,
      pregunta: '¿Cuáles son los criterios de aceptación que el equipo usará para dar por terminada la historia?',
    });
    return;
  }
  cumple.push('Incluye criterios de aceptación.');

  if ((dado > 0 || cuando > 0) && entonces < Math.max(dado, cuando)) {
    const linea = ls.find((l) => /^(dado|cuando|given|when)\b/i.test(l)) ?? null;
    add({
      severidad: 'ALTA',
      categoria: CATEGORIA.COMPLETITUD,
      titulo: 'Escenario Gherkin sin resultado esperado',
      detalle: `Se encontraron ${Math.max(dado, cuando)} escenario(s) con "Dado/Cuando" pero solo ${entonces} "Entonces". Un escenario sin "Entonces" no se puede verificar.`,
      fragmento: linea,
      termino: null,
      pregunta: '¿Cuál es el resultado esperado ("Entonces…") de cada escenario incompleto?',
    });
  } else if (entonces > 0) {
    cumple.push('Los escenarios Gherkin tienen resultado esperado.');
  }
}

function revisarNegativos(texto: string, add: (h: Omit<Hallazgo, 'id'>) => void, cumple: string[]) {
  const negativo =
    /\b(error|inv[aá]lid[oa]s?|rechaz|no\s+(puede|podr[aá]|debe|deber[aá]|se\s+permit)|no\s+permit|deneg|bloque|fall[aoe]|incorrect|vac[ií]o|obligatori|excede|supera)/i;
  if (tiene(texto, negativo)) {
    cumple.push('Contempla escenarios de error o validaciones.');
    return;
  }
  add({
    severidad: 'ALTA',
    categoria: CATEGORIA.NEGATIVOS,
    titulo: 'Solo se describe el camino feliz',
    detalle: 'El requisito no menciona errores, validaciones ni entradas inválidas. Las pruebas negativas quedarían sin resultado esperado.',
    fragmento: null,
    termino: null,
    pregunta: '¿Qué debe hacer el sistema ante datos inválidos, campos vacíos o una falla del servicio? ¿Qué mensaje ve el usuario?',
  });
}

function revisarLimites(texto: string, add: (h: Omit<Hallazgo, 'id'>) => void, cumple: string[]) {
  const re =
    /(?<![\p{L}])(hasta|m[aá]ximo(?:\s+de)?|m[ií]nimo(?:\s+de)?|m[aá]s\s+de|menos\s+de|superior\s+a|inferior\s+a|mayor\s+a|menor\s+a|antes\s+de|despu[eé]s\s+de|a\s+partir\s+de)\s+(\$?\s?\d[\d.,]*)\s*([\p{L}%]+)?/giu;
  let m: RegExpExecArray | null;
  let total = 0;
  let hayNumeros = false;
  const vistos = new Set<string>();
  while ((m = re.exec(texto)) && total < MAX_LIMITES) {
    hayNumeros = true;
    const clave = `${m[2]}${m[3] ?? ''}`.toLowerCase();
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    // Si la misma oración ya aclara inclusión, no se reporta.
    const frag = fragmentoEn(texto, m.index);
    if (/(inclusive|incluid|exclusive|excluid|igual\s+o|o\s+igual|≤|≥|<=|>=)/i.test(frag)) continue;
    total++;
    const valor = `${m[2].trim()}${m[3] ? ' ' + m[3] : ''}`;
    add({
      severidad: 'MEDIA',
      categoria: CATEGORIA.LIMITES,
      titulo: `Límite sin aclarar: "${m[0].trim()}"`,
      detalle: 'No se indica si el valor del límite está incluido. Es justo donde suelen aparecer los defectos (prueba de valores frontera).',
      fragmento: frag,
      termino: m[0].trim(),
      pregunta: `¿El valor ${valor} está incluido en el rango permitido? ¿Qué pasa exactamente con ${valor} y con el valor inmediatamente superior/inferior?`,
    });
  }
  if (hayNumeros || /\d/.test(texto)) cumple.push('Define valores numéricos concretos.');
}

function revisarRoles(texto: string, add: (h: Omit<Hallazgo, 'id'>) => void, cumple: string[]) {
  const roles = new Set(
    [...texto.matchAll(/(?<![\p{L}])(administrador|admin|supervisor|coordinador|gerente|operador|cliente|invitado|auditor|analista|asesor|cajero|vendedor|l[ií]der|aprobador)(?:es|a|as|s)?(?![\p{L}])/giu)].map(
      (m) => m[1].toLowerCase().replace('í', 'i'),
    ),
  );
  if (roles.size === 0) return;
  const restringe = /(s[oó]lo|[uú]nicamente|exclusivamente|no\s+(puede|podr[aá]|tiene\s+acceso)|sin\s+permiso|permiso|autoriz|perfil|restring)/i;
  if (tiene(texto, restringe)) {
    cumple.push('Indica qué roles pueden o no pueden hacer la acción.');
    return;
  }
  add({
    severidad: 'MEDIA',
    categoria: CATEGORIA.SEGURIDAD,
    titulo: 'Roles sin reglas de acceso',
    detalle: `Se mencionan roles (${[...roles].join(', ')}) pero no se indica qué puede hacer cada uno ni qué pasa si un rol sin permiso lo intenta.`,
    fragmento: null,
    termino: null,
    pregunta: '¿Qué roles pueden ejecutar esta acción y qué debe ver un usuario que no tiene permiso?',
  });
}

function revisarMensajes(texto: string, add: (h: Omit<Hallazgo, 'id'>) => void) {
  const re = /(?<![\p{L}])(mensaje|alerta|notificaci[oó]n|aviso)(?:es|s)?(?![\p{L}])/giu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) {
    const frag = fragmentoEn(texto, m.index, 400);
    if (/["“”«»']/.test(frag)) continue;
    add({
      severidad: 'BAJA',
      categoria: CATEGORIA.MENSAJES,
      titulo: `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} sin texto definido`,
      detalle: 'No se especifica el texto exacto que verá el usuario, así que la prueba no puede validar el contenido del mensaje.',
      fragmento: fragmentoEn(texto, m.index),
      termino: m[0],
      pregunta: '¿Cuál es el texto exacto del mensaje y dónde se muestra (pantalla, correo, notificación)?',
    });
    return;
  }
}

function revisarContradicciones(texto: string, add: (h: Omit<Hallazgo, 'id'>) => void) {
  const unidades =
    'intentos?|minutos?|segundos?|horas?|d[ií]as?|caracteres|car[aá]cteres|d[ií]gitos?|mb|kb|gb|registros?|archivos?|veces|meses|a[nñ]os?';
  const re = new RegExp(`(?<![\\p{L}\\d.,])(\\d+(?:[.,]\\d+)?)\\s*(${unidades})(?![\\p{L}])`, 'giu');
  const porUnidad = new Map<string, { valor: string; indice: number; palabras: string[] }[]>();
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) {
    const unidad = m[2].toLowerCase().replace(/s$/, '').replace(/e$/, '').normalize('NFD').replace(/[̀-ͯ]/g, '');
    // Palabra significativa previa para no comparar conceptos distintos
    // (p. ej. "contraseña de 8 caracteres" vs "nombre de 50 caracteres").
    const previo = texto
      .slice(Math.max(0, m.index - 60), m.index)
      .toLowerCase()
      .match(/[\p{L}]{4,}/gu);
    // Palabras de la misma oración que preceden al número (el "concepto").
    const oracion = texto.slice(Math.max(0, m.index - 60), m.index).split(/[.\n;]/).pop() ?? '';
    const palabras = (oracion.toLowerCase().match(/[\p{L}]{5,}/gu) ?? []).filter(
      (w) => !/^(hasta|m[aá]ximo|m[ií]nimo|menos|para|como|debe|deber[aá]|tener|tiene|tenga|despu[eé]s|antes|durante|entre|validar|verificar|sistema|valor|valores)$/.test(w),
    );
    const lista = porUnidad.get(unidad) ?? [];
    lista.push({ valor: m[1], indice: m.index, palabras });
    porUnidad.set(unidad, lista);
  }
  for (const [unidad, lista] of porUnidad) {
    for (let i = 0; i < lista.length; i++) {
      for (let j = i + 1; j < lista.length; j++) {
        const a = lista[i];
        const b = lista[j];
        const comun = a.palabras.find((w) => b.palabras.includes(w));
        if (a.valor === b.valor || !comun) continue;
        const concepto = comun;
        add({
          severidad: 'ALTA',
          categoria: CATEGORIA.CONSISTENCIA,
          titulo: 'Posible contradicción en un valor',
          detalle: `El documento menciona "${concepto}" con ${a.valor} y con ${b.valor} (${unidad}). Si se refieren a la misma regla, una de las dos está mal.`,
          fragmento: `${fragmentoEn(texto, a.indice, 110)}  ·  ${fragmentoEn(texto, b.indice, 110)}`,
          termino: null,
          pregunta: `¿Cuál es el valor correcto para "${concepto}": ${a.valor} o ${b.valor}?`,
        });
        return;
      }
    }
  }
}

function revisarEstados(texto: string, add: (h: Omit<Hallazgo, 'id'>) => void) {
  if (!/(?<![\p{L}])estados?(?![\p{L}])/iu.test(texto)) return;
  if (/(pasa\s+a|cambia\s+a|transici[oó]n|queda\s+en|se\s+actualiza\s+a|de\s+["“]?[\p{L}]+["”]?\s+a\s+["“]?[\p{L}]+)/iu.test(texto)) return;
  const idx = texto.search(/(?<![\p{L}])estados?(?![\p{L}])/iu);
  add({
    severidad: 'MEDIA',
    categoria: CATEGORIA.ESTADOS,
    titulo: 'Estados sin transiciones definidas',
    detalle: 'Se mencionan estados pero no qué los hace cambiar ni qué transiciones están prohibidas.',
    fragmento: fragmentoEn(texto, idx),
    termino: null,
    pregunta: '¿Cuáles son los estados posibles, qué evento provoca cada cambio y qué transiciones no están permitidas?',
  });
}

function revisarMedible(texto: string, add: (h: Omit<Hallazgo, 'id'>) => void) {
  const re = /(tiempo\s+de\s+respuesta|rendimiento|desempe[nñ]o|carga|disponibilidad|concurrencia|usuarios\s+simult[aá]neos)/i;
  const m = re.exec(texto);
  if (!m) return;
  const frag = fragmentoEn(texto, m.index, 400);
  if (/\d/.test(frag)) return;
  add({
    severidad: 'MEDIA',
    categoria: CATEGORIA.MEDIBLE,
    titulo: `Requisito no funcional sin métrica: "${m[0]}"`,
    detalle: 'Se menciona un atributo de calidad sin un valor numérico objetivo, por lo que no se puede aprobar ni rechazar.',
    fragmento: fragmentoEn(texto, m.index),
    termino: m[0],
    pregunta: `¿Cuál es el valor objetivo de "${m[0]}" (por ejemplo, segundos, porcentaje o número de usuarios)?`,
  });
}

function revisarZonaHoraria(texto: string, add: (h: Omit<Hallazgo, 'id'>) => void) {
  const m = /(\b\d{1,2}:\d{2}\b|\ba\s+las\s+\d{1,2}\b|medianoche|mediod[ií]a|fin\s+del\s+d[ií]a|cierre\s+del\s+d[ií]a)/i.exec(texto);
  if (!m) return;
  if (/(utc|gmt|zona\s+horaria|hora\s+(local|de\s+colombia|del\s+servidor|del\s+usuario))/i.test(texto)) return;
  add({
    severidad: 'BAJA',
    categoria: CATEGORIA.COMPLETITUD,
    titulo: 'Hora sin zona horaria',
    detalle: 'Se usa una hora como regla pero no se indica en qué zona horaria se evalúa (servidor, usuario, Colombia).',
    fragmento: fragmentoEn(texto, m.index),
    termino: m[0],
    pregunta: '¿En qué zona horaria se evalúa esta hora y qué pasa con usuarios en otra zona?',
  });
}

function revisarDatosPrueba(texto: string, add: (h: Omit<Hallazgo, 'id'>) => void, cumple: string[]) {
  if (/(datos\s+de\s+prueba|por\s+ejemplo|p\.\s?ej|ejemplo:|ejemplos?\s+de|\be\.g\.)/i.test(texto)) {
    cumple.push('Trae ejemplos o datos de prueba.');
    return;
  }
  add({
    severidad: 'BAJA',
    categoria: CATEGORIA.DATOS,
    titulo: 'Sin ejemplos ni datos de prueba',
    detalle: 'Un ejemplo concreto (entrada → salida) reduce interpretaciones y acelera el diseño de los casos.',
    fragmento: null,
    termino: null,
    pregunta: '¿Puedes compartir al menos un ejemplo real de entrada y el resultado esperado?',
  });
}

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------

export function revisarRequisito(texto: string, criterios = ''): RevisionRequisito {
  const fuente = (texto ?? '').trim();
  const hallazgos: Hallazgo[] = [];
  const cumple: string[] = [];
  const add = (h: Omit<Hallazgo, 'id'>) => hallazgos.push({ id: `R-${String(hallazgos.length + 1).padStart(2, '0')}`, ...h });

  if (!fuente) {
    add({
      severidad: 'ALTA',
      categoria: CATEGORIA.COMPLETITUD,
      titulo: 'El requisito está vacío',
      detalle: 'No hay texto para revisar.',
      fragmento: null,
      termino: null,
      pregunta: '¿Cuál es la descripción de la Historia de Usuario y sus criterios de aceptación?',
    });
  } else {
    revisarCriterios(fuente, criterios, add, cumple);
    revisarNegativos(fuente, add, cumple);
    revisarContradicciones(fuente, add);
    revisarAmbiguedad(fuente, add);
    revisarLimites(fuente, add, cumple);
    revisarRoles(fuente, add, cumple);
    revisarEstados(fuente, add);
    revisarMedible(fuente, add);
    revisarMensajes(fuente, add);
    revisarZonaHoraria(fuente, add);
    revisarDatosPrueba(fuente, add, cumple);
  }

  // Orden: severidad y luego aparición.
  const ordenSev: Record<Severidad, number> = { ALTA: 0, MEDIA: 1, BAJA: 2 };
  hallazgos.sort((a, b) => ordenSev[a.severidad] - ordenSev[b.severidad] || a.id.localeCompare(b.id));
  hallazgos.forEach((h, i) => (h.id = `R-${String(i + 1).padStart(2, '0')}`));

  const resumen = {
    alta: hallazgos.filter((h) => h.severidad === 'ALTA').length,
    media: hallazgos.filter((h) => h.severidad === 'MEDIA').length,
    baja: hallazgos.filter((h) => h.severidad === 'BAJA').length,
  };
  const puntaje = Math.max(0, 100 - hallazgos.reduce((s, h) => s + PESO[h.severidad], 0));
  const nivel = puntaje >= 80 ? 'Bueno' : puntaje >= 60 ? 'Aceptable' : 'Necesita aclaración';

  return { puntaje, nivel, resumen, hallazgos, cumple };
}
