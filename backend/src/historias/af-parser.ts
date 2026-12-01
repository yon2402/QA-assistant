/**
 * Lectura de documentos de Análisis Funcional (AF).
 *
 * Muchos equipos no escriben Historias de Usuario con "Criterios de
 * aceptación", sino documentos de análisis funcional con esta estructura:
 *
 *   Nombre / Módulo / Productos impactados          (portada)
 *   1. Introducción · 1.1 Alcance                    (contexto)
 *   2. Requisitos funcionales                        (lista numerada)
 *   3. Reglas de negocio                             (tabla Id | Regla)
 *   5. Casos de uso: CU-001 … con Descripción, Precondición, Post condición,
 *      Actores, Flujos de excepción, Pasos (Actor | Actividad) y
 *      Validaciones y condiciones adicionales (Campo | Validación | Observación)
 *   5.4 Flujos de excepción: FE-001 … con la condición y el mensaje
 *
 * Al extraer texto de un PDF las tablas llegan "aplanadas", con
 * encabezados y pies de página repetidos y con el encabezado de la tabla del
 * caso de uso ("Id: CU-003 Nombre: …") repetido en cada página. Este módulo
 * limpia ese ruido y reconstruye la estructura, que luego se usa para
 * generar casos de prueba específicos de cada caso de uso.
 */

export interface PasoCasoUso {
  numero: number | null;
  actor: string;
  esSistema: boolean;
  /** Actividad completa del paso. */
  texto: string;
  /** Primera frase de la actividad (lo que hace el actor o el sistema). */
  accion: string;
}

export interface Validacion {
  campo: string;
  validacion: string;
  observacion: string;
}

export interface CasoUso {
  codigo: string;
  nombre: string;
  descripcion: string[];
  precondiciones: string[];
  postcondiciones: string[];
  actores: string[];
  complejidad: string | null;
  excepciones: string[];
  alternos: string[];
  pasos: PasoCasoUso[];
  validaciones: Validacion[];
  /** Mensajes que el sistema muestra durante el flujo (títulos y textos entre ¡…!). */
  mensajes: string[];
  /** Mensajes de error que aparecen dentro de los pasos (p. ej. "Error al sincronizar …"). */
  errores: { titulo: string; detalle: string }[];
  /** Descripción del botón Cancelar en las confirmaciones (qué debe pasar al cancelar). */
  cancelaciones: { contexto: string; efecto: string }[];
  /** El documento advierte que la operación no se puede reversar. */
  irreversible: boolean;
  /**
   * Opciones o combinaciones que el documento enumera dentro de un paso
   * (p. ej. "Tarifa Plena", "Tarifa Plena + Sobre tasa", …): cada una es una
   * partición de equivalencia que conviene probar.
   */
  configuraciones: string[];
  /** Texto completo de los pasos (para extraer notas, reglas y botones). */
  textoPasos: string;
}

export interface FlujoExcepcion {
  codigo: string;
  nombre: string;
  condicion: string;
  mensaje: string | null;
  acciones: string[];
}

export interface AnalisisFuncional {
  nombre: string | null;
  modulo: string | null;
  producto: string | null;
  contexto: string | null;
  alcance: string[];
  requisitos: string[];
  reglas: string[];
  casosUso: CasoUso[];
  excepciones: FlujoExcepcion[];
  actores: string[];
}

// ---------------------------------------------------------------------------
// Limpieza del texto extraído
// ---------------------------------------------------------------------------

/**
 * Quita el ruido típico de un PDF: marcadores de página, encabezados y pies
 * repetidos en cada hoja y líneas del índice ("Alcance ........ 4").
 */
export function limpiarTextoDocumento(texto: string): string {
  const lineas = (texto ?? '').replace(/\r/g, '').split('\n');

  const marcadores = lineas.filter((l) => /^--\s*\d+\s+of\s+\d+\s*--$/.test(l.trim())).length;
  const paginasDeclaradas = Math.max(
    0,
    ...lineas.map((l) => Number(l.match(/p[áa]gina\s+\d+\s+de\s+(\d+)/i)?.[1] ?? 0)),
  );
  const paginas = Math.max(marcadores, paginasDeclaradas);

  // Líneas que se repiten en la mitad o más de las páginas = encabezado/pie.
  const repetidas = new Set<string>();
  if (paginas >= 4) {
    const conteo = new Map<string, number>();
    for (const l of lineas) {
      const k = l.trim();
      if (k) conteo.set(k, (conteo.get(k) ?? 0) + 1);
    }
    const umbral = Math.max(3, Math.ceil(paginas * 0.5));
    for (const [k, n] of conteo) {
      if (n >= umbral && k.length <= 90 && !/\b(CU|FE|RN|RF)-\d+/.test(k)) repetidas.add(k);
    }
  }

  const limpias = lineas.filter((l) => {
    const k = l.trim();
    if (/^--\s*\d+\s+of\s+\d+\s*--$/.test(k)) return false;
    if (/^p[áa]gina\s+\d+\s+de\s+\d+$/i.test(k)) return false;
    if (/\.{4,}\s*\d+\s*$/.test(k)) return false; // índice
    if (repetidas.has(k)) return false;
    return true;
  });

  return limpias
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** ¿El texto tiene la forma de un documento de análisis funcional? */
export function esAnalisisFuncional(texto: string): boolean {
  const t = texto ?? '';
  const tieneCU = /\bCU-?\d{2,3}\b/.test(t) && /casos?\s+de\s+uso/i.test(t);
  const tieneRFyRN = /requisitos?\s+funcionales/i.test(t) && /reglas?\s+de\s+negocio/i.test(t);
  return tieneCU || tieneRFyRN;
}

// ---------------------------------------------------------------------------
// Utilidades de texto
// ---------------------------------------------------------------------------

const unir = (partes: string[]) =>
  partes
    .join(' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();

function capitalizarNombre(s: string): string {
  const t = s.trim();
  if (!t) return t;
  if (t === t.toUpperCase()) {
    return t
      .toLowerCase()
      .replace(/(^|\s|\/)([a-záéíóúñ])/g, (_m, a, b) => a + b.toUpperCase());
  }
  return t;
}

/** Agrega líneas a una lista de ítems: una línea que empieza ítem nuevo según `inicio`, o continúa el anterior. */
function agregarItem(lista: string[], linea: string, inicio: RegExp): void {
  const m = linea.match(inicio);
  if (m) {
    lista.push(linea.replace(inicio, '').trim());
  } else if (lista.length) {
    lista[lista.length - 1] = `${lista[lista.length - 1]} ${linea}`.trim();
  } else {
    lista.push(linea);
  }
}

/** Regex de un actor tolerante a saltos de línea; exige mayúscula inicial para no confundirlo con texto corrido. */
function regexActor(actor: string): string {
  const palabras = actor.trim().split(/\s+/);
  return palabras
    .map((p, i) =>
      [...p]
        .map((ch, j) => {
          if (i === 0 && j === 0) return ch.toUpperCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const lo = ch.toLowerCase();
          const up = ch.toUpperCase();
          return lo === up ? ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : `[${lo}${up}]`;
        })
        .join(''),
    )
    .join('\\s+');
}

/** Primera frase de una actividad: hasta el primer punto, dos puntos o mensaje. */
export function primeraFrase(texto: string, max = 170): string {
  let t = texto.trim();
  const corte = t.search(
    /(?<=[a-záéíóúñ)])\.\s|:\s|\s¡|\s(?:Confirmaci[óo]n|Precauci[óo]n|Antes de (?:continuar|proceder)|Acompañado|Mensaje de|Nota importante|Muestra (?:el )?mensaje|Sistema muestra mensaje)\b/,
  );
  if (corte > 15) t = t.slice(0, corte);
  t = t.replace(/[.:;,]\s*$/, '').trim();
  return t.length > max ? `${t.slice(0, max).replace(/\s+\S*$/, '')}…` : t;
}

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------

type SubCU = 'descripcion' | 'pre' | 'post' | 'actores' | 'alternos' | 'excep' | 'pasos' | 'valid' | null;

interface CUCrudo {
  codigo: string;
  nombre: string;
  descripcion: string[];
  pre: string[];
  post: string[];
  actores: string[];
  complejidad: string | null;
  excep: Set<string>;
  alternos: string[];
  pasos: string[];
  valid: string[];
  ultimaSub: SubCU;
}

export function parsearAnalisisFuncional(textoOriginal: string): AnalisisFuncional | null {
  const texto = limpiarTextoDocumento(textoOriginal);
  if (!esAnalisisFuncional(texto)) return null;

  const lineas = texto
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  let nombre: string | null = null;
  let modulo: string | null = null;
  let producto: string | null = null;
  const intro: string[] = [];
  const alcance: string[] = [];
  const requisitos: string[] = [];
  const reglas: string[] = [];
  const cus = new Map<string, CUCrudo>();
  const fes = new Map<string, { codigo: string; nombre: string; lineas: string[] }>();

  type Seccion = 'portada' | 'intro' | 'alcance' | 'definiciones' | 'rf' | 'rn' | 'cu' | 'otra';
  let seccion: Seccion = 'portada';
  let fase = false; // ya se llegó a la especificación de flujos de excepción
  let dueno: { tipo: 'cu'; cu: CUCrudo } | { tipo: 'fe'; codigo: string } | null = null;
  let sub: SubCU = null;

  const obtenerCU = (codigo: string, nombreCU = ''): CUCrudo => {
    const c = codigo.toUpperCase().replace(/^CU-?/, 'CU-');
    let cu = cus.get(c);
    if (!cu) {
      cu = {
        codigo: c,
        nombre: nombreCU,
        descripcion: [],
        pre: [],
        post: [],
        actores: [],
        complejidad: null,
        excep: new Set(),
        alternos: [],
        pasos: [],
        valid: [],
        ultimaSub: null,
      };
      cus.set(c, cu);
    }
    if (!cu.nombre && nombreCU) cu.nombre = nombreCU;
    return cu;
  };

  const cambiarSub = (nuevo: SubCU) => {
    sub = nuevo;
    if (dueno?.tipo === 'cu') dueno.cu.ultimaSub = nuevo;
  };

  for (const linea of lineas) {
    // --- Portada ---
    const mNombre = linea.match(/^nombre\s*:\s*(.+)$/i);
    if (seccion === 'portada' && mNombre && !nombre) {
      nombre = mNombre[1].trim();
      continue;
    }
    const mModulo = linea.match(/^m[óo]dulo\s*:\s*(.+)$/i);
    if (mModulo && !modulo) {
      modulo = mModulo[1].trim();
      continue;
    }
    const mProducto = linea.match(/^productos?\s+impactados?\s*:\s*(.+)$/i);
    if (mProducto && !producto) {
      producto = mProducto[1].trim();
      continue;
    }

    // --- Referencias a flujos de excepción dentro de un caso de uso (no son encabezados) ---
    if (dueno?.tipo === 'cu' && sub === 'excep' && /\bFE-?\d{2,3}\b/i.test(linea) && !/^\d+(\.\d+)*\s+especificaci/i.test(linea)) {
      for (const m of linea.matchAll(/\bFE-?(\d{2,3})\b/gi)) dueno.cu.excep.add(`FE-${m[1]}`);
      continue;
    }

    // --- Encabezados de primer nivel: "2. REQUISITOS FUNCIONALES" ---
    const h1 = linea.match(/^(\d{1,2})\.\s+([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ\s/,()-]{3,})\.?$/);
    if (h1) {
      const titulo = h1[2].toLowerCase();
      seccion = /introducci/.test(titulo)
        ? 'intro'
        : /requisitos?\s+funcional|requerimientos?\s+funcional/.test(titulo)
          ? 'rf'
          : /reglas?\s+de\s+negocio/.test(titulo)
            ? 'rn'
            : /casos?\s+de\s+uso/.test(titulo)
              ? 'cu'
              : 'otra';
      dueno = null;
      sub = null;
      continue;
    }

    // --- Subencabezados: "1.1 Alcance", "5.3.3 CU-003 – Crear Tarifas", "5.4.1 FE-001- …" ---
    const h2 = linea.match(/^(\d{1,2}(?:\.\d{1,2}){1,3})\.?\s+(.+)$/);
    if (h2) {
      const titulo = h2[2].trim();
      const cuH = titulo.match(/^CU-?(\d{2,3})\s*[–—:-]*\s*(.+)$/i);
      const feH = titulo.match(/^FE-?(\d{2,3})\s*[–—:-]*\s*(.+)$/i);
      if (cuH) {
        seccion = 'cu';
        dueno = { tipo: 'cu', cu: obtenerCU(`CU-${cuH[1]}`, cuH[2].trim()) };
        sub = null;
        continue;
      }
      if (feH && (fase || seccion === 'cu')) {
        fase = true;
        const codigo = `FE-${feH[1]}`;
        if (!fes.has(codigo)) fes.set(codigo, { codigo, nombre: feH[2].trim(), lineas: [] });
        dueno = { tipo: 'fe', codigo };
        sub = null;
        continue;
      }
      if (/flujos?\s+de\s+excepci/i.test(titulo)) {
        fase = true;
        dueno = null;
        sub = null;
        continue;
      }
      if (/^alcance/i.test(titulo)) {
        seccion = 'alcance';
        continue;
      }
      if (/definiciones|acr[óo]nimos|glosario/i.test(titulo)) {
        seccion = 'definiciones';
        continue;
      }
      if (seccion === 'alcance' || seccion === 'intro' || seccion === 'definiciones') {
        seccion = 'otra';
        continue;
      }
      if (seccion === 'cu' && /diagrama|actores|especificaci[óo]n\s+de\s+casos/i.test(titulo)) {
        dueno = null;
        sub = null;
        continue;
      }
    }

    // --- Contenido por sección ---
    if (seccion === 'intro') {
      intro.push(linea);
      continue;
    }
    if (seccion === 'alcance') {
      if (/^el sistema permitir[áa]\s*:?$/i.test(linea)) continue;
      agregarItem(alcance, linea, /^[•●▪◦o\-*]\s+/);
      // Línea suelta que empieza otra idea (sin viñeta) después de un ítem terminado.
      continue;
    }
    if (seccion === 'rf') {
      if (/^(id|n[°º]|no\.?)\s+(requisito|descripci)/i.test(linea)) continue;
      agregarItem(requisitos, linea, /^(?:RF-?\d+|\d{1,2})[.)]?\s+/i);
      continue;
    }
    if (seccion === 'rn') {
      if (/^id\s+regla/i.test(linea) || /^(id|c[óo]digo)$/i.test(linea)) continue;
      agregarItem(reglas, linea, /^(?:RN-?\d+|\d{1,2})[.)]?\s+/i);
      continue;
    }

    if (seccion !== 'cu') continue;

    // --- Dentro de casos de uso / flujos de excepción ---
    if (/^id\s*:?$/i.test(linea)) continue;
    const encabezadoCU = linea.match(/^(?:id\s*:?\s*)?CU-?(\d{2,3})\s+nombre\s*:\s*(.+)$/i);
    if (encabezadoCU) {
      const cu = obtenerCU(`CU-${encabezadoCU[1]}`, encabezadoCU[2].trim());
      dueno = { tipo: 'cu', cu };
      sub = cu.ultimaSub;
      continue;
    }

    if (!dueno) continue;

    if (dueno.tipo === 'fe') {
      fes.get(dueno.codigo)!.lineas.push(linea);
      continue;
    }

    const cu = dueno.cu;
    let m: RegExpMatchArray | null;
    if ((m = linea.match(/^descripci[óo]n\b\s*(.*)$/i))) {
      cambiarSub('descripcion');
      if (m[1]) cu.descripcion.push(m[1]);
      continue;
    }
    if ((m = linea.match(/^pre\s*-?\s*condici[óo]n(?:es)?\b\s*(.*)$/i))) {
      cambiarSub('pre');
      if (m[1]) cu.pre.push(m[1]);
      continue;
    }
    if ((m = linea.match(/^post\s*-?\s*condici[óo]n(?:es)?\b\s*(.*)$/i))) {
      cambiarSub('post');
      if (m[1]) cu.post.push(m[1]);
      continue;
    }
    if ((m = linea.match(/^actores?\b\s*(.*)$/i)) && sub !== 'pasos' && sub !== 'valid') {
      cambiarSub('actores');
      const resto = m[1];
      const comp = resto.match(/^(.*?)\s*complejidad\s*:?\s*(\w+)?\s*$/i);
      if (comp) {
        if (comp[1]) cu.actores.push(comp[1].trim());
        cu.complejidad = comp[2] ?? null;
        cambiarSub(null);
      } else if (resto) cu.actores.push(resto.trim());
      continue;
    }
    if (sub === 'actores') {
      const comp = linea.match(/^(.*?)\s*complejidad\s*:?\s*(\w+)?\s*$/i);
      if (comp) {
        if (comp[1]) cu.actores.push(comp[1].trim());
        cu.complejidad = comp[2] ?? null;
        cambiarSub(null);
      } else cu.actores.push(linea);
      continue;
    }
    if ((m = linea.match(/^flujos?\s+alternos?\b\s*(.*)$/i))) {
      cambiarSub('alternos');
      if (m[1]) cu.alternos.push(m[1]);
      continue;
    }
    if ((m = linea.match(/^flujos?\s+de\s+excepci[óo]n\b\s*(.*)$/i))) {
      cambiarSub('excep');
      for (const f of (m[1] ?? '').matchAll(/\bFE-?(\d{2,3})\b/gi)) cu.excep.add(`FE-${f[1]}`);
      continue;
    }
    if (/^pasos\b.*\bactividad\b/i.test(linea) || /^pasos\s+actor/i.test(linea)) {
      cambiarSub('pasos');
      continue;
    }
    if (/^validaciones(\s+y\s+condiciones(\s+adicionales)?)?$/i.test(linea)) {
      cambiarSub('valid');
      continue;
    }
    if (/^campo\s+validaci[óo]n(\s+observaci[óo]n)?$/i.test(linea)) continue;

    switch (sub) {
      case 'descripcion':
        cu.descripcion.push(linea);
        break;
      case 'pre':
        cu.pre.push(linea);
        break;
      case 'post':
        cu.post.push(linea);
        break;
      case 'alternos':
        cu.alternos.push(linea);
        break;
      case 'pasos':
        cu.pasos.push(linea);
        break;
      case 'valid':
        cu.valid.push(linea);
        break;
      default:
        break;
    }
  }

  // Actores conocidos en todo el documento.
  // Actores sin repetir (ignorando mayúsculas: "Usuario autorizado" = "Usuario Autorizado").
  const actoresPorClave = new Map<string, string>();
  const registrarActor = (a: string) => {
    const nombreActor = capitalizarNombre(a.replace(/\s+/g, ' ').trim());
    const clave = nombreActor.toLowerCase();
    if (nombreActor && !actoresPorClave.has(clave)) actoresPorClave.set(clave, nombreActor);
  };
  for (const cu of cus.values()) cu.actores.forEach(registrarActor);
  if (producto) registrarActor(producto);
  const actoresGlobales = new Set(actoresPorClave.values());

  const casosUso: CasoUso[] = [...cus.values()]
    .filter((c) => c.pasos.length || c.descripcion.length || c.pre.length)
    .sort((a, b) => a.codigo.localeCompare(b.codigo))
    .map((c) => construirCasoUso(c, [...actoresGlobales], producto));

  const excepciones: FlujoExcepcion[] = [...fes.values()]
    .sort((a, b) => a.codigo.localeCompare(b.codigo))
    .map((f) => construirExcepcion(f.codigo, f.nombre, f.lineas));

  return {
    nombre: nombre ? capitalizarNombre(nombre) : null,
    modulo: modulo ? capitalizarNombre(modulo) : null,
    producto: producto ? capitalizarNombre(producto) : null,
    contexto: intro.length ? unir(intro) : null,
    alcance: alcance.map((a) => a.trim()).filter((a) => a.length > 8),
    requisitos: requisitos.map((r) => r.trim()).filter((r) => r.length > 8),
    reglas: reglas.map((r) => r.trim()).filter((r) => r.length > 8),
    casosUso,
    excepciones,
    actores: [...actoresGlobales],
  };
}

// ---------------------------------------------------------------------------
// Construcción de cada caso de uso
// ---------------------------------------------------------------------------

function esActorSistema(actor: string, producto: string | null): boolean {
  if (producto && actor.toLowerCase().replace(/\s+/g, ' ') === producto.toLowerCase().replace(/\s+/g, ' ')) return true;
  if (/sistema|plataforma|aplicaci[óo]n|servicio|api|backend/i.test(actor)) return true;
  return !/(usuario|operador|administrador|analista|cliente|supervisor|cajero|auditor|rol|gerente|coordinador|agente|t[ée]cnico|jefe|director)/i.test(actor);
}

function construirCasoUso(c: CUCrudo, actoresGlobales: string[], producto: string | null): CasoUso {
  const actores = actoresGlobales.filter(Boolean);
  const pasos = separarPasos(c.pasos, actores, producto);
  const textoPasos = pasos.map((p) => p.texto).join(' ');

  // Mensajes "¡…!" del sistema (títulos y textos de confirmación).
  const mensajes = Array.from(new Set([...textoPasos.matchAll(/¡[^!¡]{3,220}!/g)].map((m) => m[0].replace(/\s+/g, ' ').trim())));

  // Errores dentro de los pasos: "Error al sincronizar No se pudo …".
  const errores: CasoUso['errores'] = [];
  for (const m of textoPasos.matchAll(/\bError\s+(al|en)\s+([a-záéíóúñ]+)\s+(.{10,220}?)(?:\.\s|(?=Continue|Acompañado|\d+\s+Web|$))/g)) {
    const titulo = `Error ${m[1]} ${m[2]}`;
    if (!errores.some((e) => e.titulo === titulo)) errores.push({ titulo, detalle: m[3].trim().replace(/[.\s]+$/, '') });
  }

  // Qué debe pasar al cancelar una confirmación.
  const cancelaciones: CasoUso['cancelaciones'] = [];
  for (const p of pasos) {
    for (const m of p.texto.matchAll(/<<\s*[Cc]ancelar\s*>>\s*(?:que\s+)?((?:no|retorna|regresa|vuelve|cierra|cancela)\b.{3,220}?)(?=\.?$|\s\d{1,2}\s|<<|\.\s)/g)) {
      const efecto = m[1].replace(/\s+/g, ' ').trim().replace(/[.,;]+$/, '');
      const botonPrincipal = p.texto.match(/<<\s*(?!cancelar)([^>]{2,30}?)\s*>>/i)?.[1] ?? 'confirmar';
      const contexto = `confirmación de «${capitalizarNombre(botonPrincipal)}»`;
      if (!cancelaciones.some((x) => x.contexto === contexto)) cancelaciones.push({ contexto, efecto });
    }
  }

  return {
    codigo: c.codigo,
    nombre: c.nombre ? capitalizarNombre(c.nombre) : c.codigo,
    descripcion: agruparOraciones(c.descripcion),
    precondiciones: agruparOraciones(c.pre),
    postcondiciones: agruparOraciones(c.post),
    actores,
    complejidad: c.complejidad,
    excepciones: [...c.excep],
    alternos: c.alternos.filter((a) => a.length > 8),
    pasos,
    validaciones: separarValidaciones(c.valid),
    mensajes,
    errores,
    cancelaciones,
    irreversible: /no\s+se\s+pueden?\s+reversar|irreversible|cambios\s+son\s+permanentes/i.test(textoPasos),
    configuraciones: detectarConfiguraciones(c.pasos, actores),
    textoPasos,
  };
}

/**
 * Busca listas de opciones dentro de los pasos: dos o más renglones cortos
 * seguidos que empiezan con la misma palabra (p. ej. "Tarifa Plena",
 * "Tarifa Plena + Sobre tasa"). Un renglón en minúscula continúa al anterior.
 */
function detectarConfiguraciones(lineas: string[], actores: string[]): string[] {
  const actoresBajos = actores.flatMap((a) => a.toLowerCase().split(/\s+/));
  const raiz = (l: string) => l.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 5);
  const candidata = (l: string) =>
    l.length >= 4 &&
    l.length <= 110 &&
    /^[A-ZÁÉÍÓÚÑ]/.test(l) &&
    !/[.:;?!]$/.test(l) &&
    !/^[¡¿•▪]/.test(l) &&
    !/^(sistema|usuario|muestra|acompañado|antes|tenga|si\b|por favor|confirmaci|nota|estableciendo|selecciona|registra|continua|al dar|de acuerdo|el sistema|mensaje|error|advertencia|precauci|fin)/i.test(l) &&
    !actoresBajos.includes(l.toLowerCase().split(/\s+/)[0]) &&
    l.split(/\s+/).length <= 16;

  const grupos: string[][] = [];
  let actual: string[] = [];
  const cerrar = () => {
    if (actual.length >= 2 && new Set(actual.map(raiz)).size === 1) grupos.push(actual);
    actual = [];
  };
  for (const l of lineas) {
    if (/^[a-záéíóúñ]/.test(l) && actual.length && l.length <= 60 && /(,|\+|tarifa|tipo)\s*\S*$/i.test(actual[actual.length - 1] + ' ')) {
      actual[actual.length - 1] = `${actual[actual.length - 1]} ${l}`;
      continue;
    }
    if (candidata(l)) {
      if (actual.length && raiz(l) !== raiz(actual[0])) cerrar();
      actual.push(l);
    } else {
      cerrar();
    }
  }
  cerrar();
  return Array.from(new Set(grupos.flat().map((g) => g.replace(/\s+/g, ' ').trim())));
}

/** Une renglones partidos por el ancho de la tabla en oraciones completas. */
function agruparOraciones(lineas: string[]): string[] {
  const out: string[] = [];
  for (const l of lineas) {
    const prev = out[out.length - 1];
    const continua = prev && !/[.!?:]$/.test(prev) && /^[a-záéíóúñ(]/.test(l);
    if (continua) out[out.length - 1] = `${prev} ${l}`;
    else if (prev && !/[.!?:]$/.test(prev) && /^[A-ZÁÉÍÓÚÑ]/.test(l) && prev.split(' ').length < 4) out[out.length - 1] = `${prev} ${l}`;
    else out.push(l);
  }
  return out.map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => s.length > 3);
}

function separarPasos(lineas: string[], actores: string[], producto: string | null): PasoCasoUso[] {
  const texto = unir(lineas);
  if (!texto) return [];
  const ordenados = [...actores].sort((a, b) => b.length - a.length);
  if (!ordenados.length) return [];
  const alternativa = ordenados.map(regexActor).join('|');
  const re = new RegExp(`(?:^|\\s)(?:(\\d{1,2})\\s+)?(${alternativa})(?=\\s|$)`, 'g');

  const cortes: { idx: number; fin: number; numero: number | null; actor: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) {
    cortes.push({ idx: m.index, fin: m.index + m[0].length, numero: m[1] ? Number(m[1]) : null, actor: m[2] });
  }
  const pasos: PasoCasoUso[] = [];
  cortes.forEach((c, i) => {
    const fin = i + 1 < cortes.length ? cortes[i + 1].idx : texto.length;
    let cuerpo = texto.slice(c.fin, fin).trim();
    // Un número suelto al final pertenece al paso siguiente ("… tarifas. 3").
    cuerpo = cuerpo.replace(/\s\d{1,2}$/, '').trim();
    if (!cuerpo) return;
    const actor = capitalizarNombre(c.actor.replace(/\s+/g, ' '));
    cuerpo = cuerpo.replace(/\s*\d{0,2}\s*fin\s+(del\s+)?caso\s+de\s+uso\.?\s*$/i, '').trim();
    if (!cuerpo) return;
    pasos.push({
      numero: c.numero,
      actor,
      esSistema: esActorSistema(actor, producto),
      texto: cuerpo,
      accion: accionDelPaso(cuerpo),
    });
  });
  return pasos;
}

/**
 * Resumen de lo que ocurre en un paso. Cuando el paso solo dice "Muestra
 * mensaje de alerta o notificación", se completa con el mensaje concreto.
 */
function accionDelPaso(cuerpo: string): string {
  const base = primeraFrase(cuerpo);
  if (!/^(sistema\s+)?muestra\s+(el\s+)?mensaje|^muestra\s+(una\s+)?alerta/i.test(base)) return base;
  const error = cuerpo.match(/\bError\s+(?:al|en)\s+[a-záéíóúñ]+/);
  const exclamacion = cuerpo.match(/¡[^!¡]{3,120}!/);
  const pregunta = cuerpo.match(/¿[^?¿]{5,160}\?/);
  if (error && (!exclamacion || cuerpo.indexOf(error[0]) < cuerpo.indexOf(exclamacion[0]))) return `Muestra el mensaje «${error[0]}»`;
  if (exclamacion) return `Muestra el mensaje «${exclamacion[0]}»`;
  if (pregunta) return `Muestra la confirmación «${pregunta[0]}»`;
  return base;
}

/**
 * Tabla "Campo | Validación | Observación" aplanada. Un campo es una línea
 * corta con mayúscula inicial (a veces partida en dos: "Fecha inicio" /
 * "vigencia") seguida de una línea que empieza con mayúscula.
 */
function separarValidaciones(lineas: string[]): Validacion[] {
  const filas: { campo: string[]; cuerpo: string[] }[] = [];
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    const siguiente = lineas[i + 1] ?? '';
    const esCampo =
      l.length <= 24 &&
      /^[A-ZÁÉÍÓÚÑ]/.test(l) &&
      !/[.:;]$/.test(l) &&
      (/^[A-ZÁÉÍÓÚÑ]/.test(siguiente) || (siguiente.length <= 24 && /^[a-záéíóúñ]/.test(siguiente) && /^[A-ZÁÉÍÓÚÑ]/.test(lineas[i + 2] ?? '')));
    if (esCampo) {
      const campo = [l];
      if (siguiente.length <= 24 && /^[a-záéíóúñ]/.test(siguiente) && /^[A-ZÁÉÍÓÚÑ]/.test(lineas[i + 2] ?? '')) {
        campo.push(siguiente);
        i++;
      }
      filas.push({ campo, cuerpo: [] });
    } else if (filas.length) {
      filas[filas.length - 1].cuerpo.push(l);
    }
  }
  return filas
    .map((f) => {
      const cuerpo = unir(f.cuerpo);
      const corte = cuerpo.search(/\bEl\s+sistema\s+debe\b/);
      return {
        campo: unir(f.campo),
        validacion: (corte > 0 ? cuerpo.slice(0, corte) : cuerpo).trim().replace(/[.]+$/, ''),
        observacion: corte > 0 ? cuerpo.slice(corte).trim().replace(/[.]+$/, '') : '',
      };
    })
    .filter((v) => v.validacion.length > 8);
}

function construirExcepcion(codigo: string, nombre: string, lineas: string[]): FlujoExcepcion {
  const texto = unir(lineas.map((l) => l.replace(/^[•●▪◦o]\s+/, '')));
  const condicion =
    texto.match(/\bsi\s+(.+?)(?:,\s*el\s+sistema\s+deber[áa]|:\s|,\s*se\s+muestra)/i)?.[1]?.trim() ??
    primeraFrase(texto, 200);
  const mensaje = texto.match(/[“"]([^”"]{5,600})[”"]/)?.[1]?.replace(/\s+/g, ' ').trim() ?? null;
  const acciones = lineas
    .filter((l) => /^▪/.test(l) && !/[“"]/.test(l))
    .map((l) => l.replace(/^▪\s*/, '').trim())
    .filter((l) => l.length > 8);
  return { codigo, nombre: capitalizarNombre(nombre), condicion, mensaje, acciones };
}
