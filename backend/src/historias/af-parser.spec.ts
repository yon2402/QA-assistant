import { esAnalisisFuncional, limpiarTextoDocumento, parsearAnalisisFuncional } from './af-parser';
import { casosDesdeAnalisisFuncional, imperativo, enPresente } from '../llm-gateway/af-casos';
import { MockLlmProvider } from '../llm-gateway/mock-llm.provider';

// Documento sintético con la forma de un análisis funcional extraído de PDF:
// encabezado repetido en cada página, índice, tablas aplanadas y el
// encabezado del caso de uso repetido al cambiar de página.
const ENCABEZADO = ['EMPRESA DEMO', 'DOCUMENTO DE ANALISIS', 'FUNCIONAL', 'USO INTERNO'];
const pagina = (n: number, ...lineas: string[]) => [...ENCABEZADO, `Página ${n} de 5`, ...lineas, '', `-- ${n} of 5 --`, ''].join('\n');

const DOCUMENTO = [
  pagina(1, 'Nombre: GESTION DE PRECIOS', 'Productos Impactados: PORTAL DEMO', 'Módulo: PRECIOS', 'Versión 1.0'),
  pagina(
    2,
    'Contenido',
    '1. INTRODUCCIÓN ........................ 3',
    '5.3.1 CU-001- Crear precio ............ 4',
    '1. INTRODUCCIÓN',
    'El documento detalla la administración de precios del portal.',
    '1.1 Alcance',
    'El sistema permitirá:',
    '• Crear precios por categoría.',
    '• Sincronizar los precios con las sucursales.',
    '2. REQUISITOS FUNCIONALES',
    '1. Permitir crear precios por categoría.',
    '2. Registrar el histórico de precios en la tabla HISTO_PRECIO.',
    '3. REGLAS DE NEGOCIO.',
    'Id Regla de negocio',
    '1 Los precios no deben solaparse en el mismo rango de fechas.',
    '2 Solo el administrador puede realizar cambios de precios.',
    '3 El sistema debe registrar la fecha y usuario que realiza cada',
    'modificación.',
  ),
  pagina(
    3,
    '5. CASOS DE USO',
    '5.3 Especificación de casos de uso',
    '5.3.1 CU-001- Crear precio',
    'Id:',
    'CU-001 Nombre: Crear precio',
    'Descripción Permite registrar los precios nuevos de la sucursal.',
    'Precondición',
    'El usuario debe estar autenticado y contar con los privilegios para',
    'ingresar al módulo del sistema',
    'La fecha de inicio debe ser superior a la fecha actual del sistema',
    'Post condición Los precios quedan registrados en el sistema.',
    'Actores Usuario Autorizado',
    'Portal Demo Complejidad Alta',
    'Flujos alternos',
    'Flujos de Excepción 5.4.1 FE-001- Error en los datos ingresados',
    'Pasos Actor Actividad',
    '1 Usuario',
    'Autorizado',
    'Usuario ingresa al módulo de administración y selecciona la opción de',
    'precios.',
    '2 Portal Demo Sistema despliega las sucursales disponibles',
    '3 Usuario',
    'autorizado Registra los valores y da clic en el botón <<Guardar>>',
  ),
  pagina(
    4,
    'Id:',
    'CU-001 Nombre: Crear precio',
    '4 Portal Demo',
    'Sistema valida los datos ingresados',
    'Confirmación',
    '¿Está seguro de continuar?',
    'Si continua con el proceso estos no se pueden reversar',
    'Acompañado del botón <<Guardar>> que registra la información y el botón',
    '<<Cancelar>> que no efectúa ningún cambio y retorna a la opción crear',
    '5 Portal Demo',
    'Sistema registra los precios y muestra mensaje de alerta o notificación',
    '¡Los precios se han registrado correctamente!',
    '6 Portal Demo Fin caso de uso',
    'VALIDACIONES Y CONDICIONES ADICIONALES',
    'Campo Validación Observación',
    'Fecha inicio',
    'vigencia',
    'Fechas no deben solaparse con',
    'precios vigentes',
    'El sistema debe mostrar una alerta',
    'indicando el cruce de fechas',
  ),
  pagina(
    5,
    '5.4 Especificación de flujos de excepción',
    '5.4.1 FE-001- Error en los datos ingresados',
    '• Si el sistema detecta que la fecha de inicio es inferior a la fecha actual:',
    'o Se muestra un mensaje claro al usuario:',
    '“Error en la fecha ingresada: la fecha de inicio debe ser superior a la actual”',
  ),
].join('\n');

describe('Lectura de documentos de análisis funcional', () => {
  it('limpia encabezados repetidos, marcadores de página e índice', () => {
    const limpio = limpiarTextoDocumento(DOCUMENTO);
    expect(limpio).not.toMatch(/EMPRESA DEMO/);
    expect(limpio).not.toMatch(/-- \d of 5 --/);
    expect(limpio).not.toMatch(/\.{5,}/);
    expect(limpio).toMatch(/CU-001 Nombre: Crear precio/);
  });

  it('reconoce la estructura del documento', () => {
    expect(esAnalisisFuncional(DOCUMENTO)).toBe(true);
    const af = parsearAnalisisFuncional(DOCUMENTO)!;
    expect(af.nombre).toBe('Gestion De Precios');
    expect(af.modulo).toBe('Precios');
    expect(af.alcance).toHaveLength(2);
    expect(af.requisitos).toHaveLength(2);
    expect(af.reglas).toHaveLength(3);
    expect(af.reglas[2]).toBe('El sistema debe registrar la fecha y usuario que realiza cada modificación.');

    const cu = af.casosUso[0];
    expect(cu.codigo).toBe('CU-001');
    expect(cu.complejidad).toBe('Alta');
    expect(cu.excepciones).toEqual(['FE-001']);
    expect(cu.precondiciones).toHaveLength(2);
    expect(cu.pasos.map((p) => p.numero)).toEqual([1, 2, 3, 4, 5]);
    expect(cu.pasos[0].esSistema).toBe(false);
    expect(cu.pasos[1].esSistema).toBe(true);
    expect(cu.irreversible).toBe(true);
    expect(cu.mensajes).toContain('¡Los precios se han registrado correctamente!');
    expect(cu.cancelaciones[0].efecto).toMatch(/no efectúa ningún cambio y retorna a la opción crear/);
    expect(cu.validaciones[0].campo).toBe('Fecha inicio vigencia');
    expect(cu.validaciones[0].observacion).toMatch(/^El sistema debe mostrar una alerta/);

    expect(af.excepciones[0].mensaje).toMatch(/^Error en la fecha ingresada/);
  });

  it('genera casos específicos por caso de uso, excepción, requisito y regla', () => {
    const af = parsearAnalisisFuncional(DOCUMENTO)!;
    const nombres = casosDesdeAnalisisFuncional(af).map((c) => c.nombre);
    expect(nombres).toEqual(
      expect.arrayContaining([
        'CU-001 Crear precio – flujo principal',
        'CU-001 Crear precio – usuario sin privilegios',
        'CU-001 Crear precio – cancelar en la confirmación de «Guardar»',
        'CU-001 Crear precio – advertencia de operación irreversible',
        'CU-001 Crear precio – FE-001 Error en los datos ingresados',
      ]),
    );
    expect(nombres.some((n) => n.startsWith('CU-001 Crear precio – precondición incumplida'))).toBe(true);
    expect(nombres.some((n) => n.startsWith('CU-001 Crear precio – validación de «Fecha inicio vigencia»'))).toBe(true);
    expect(nombres.filter((n) => /^RF-\d+/.test(n))).toHaveLength(2);
    expect(nombres.filter((n) => /^RN-\d+ – [A-Z]/.test(n))).toHaveLength(3);
  });

  it('el análisis profundo agrega solapamientos, valores inválidos, concurrencia y auditoría', () => {
    const af = parsearAnalisisFuncional(DOCUMENTO)!;
    const nombres = casosDesdeAnalisisFuncional(af).map((c) => c.nombre);
    expect(nombres.filter((n) => /^RN-01 – solapamiento:/.test(n))).toHaveLength(6);
    expect(nombres).toEqual(
      expect.arrayContaining([
        'CU-001 Crear precio – valor cero o negativo',
        'CU-001 Crear precio – dos usuarios a la vez sobre el mismo registro',
        'CU-001 Crear precio – registro de auditoría de la operación',
        'CU-001 Crear precio – mensaje ¡Los precios se han registrado correctamente!',
      ]),
    );
    expect(new Set(nombres).size).toBe(nombres.length);
  });

  it('cada paso del flujo lleva su resultado esperado y no hay pasos abreviados', () => {
    const af = parsearAnalisisFuncional(DOCUMENTO)!;
    const casos = casosDesdeAnalisisFuncional(af);
    const flujo = casos.find((c) => c.nombre === 'CU-001 Crear precio – flujo principal')!;
    expect(flujo.pasos[0]).toBe('Ingresar al módulo de administración y seleccionar la opción de precios → El sistema despliega las sucursales disponibles');
    expect(flujo.pasos.some((p) => p.includes('→ El sistema valida los datos ingresados y solicita confirmación: «¿Está seguro de continuar?»'))).toBe(true);
    expect(flujo.pasos.join(' ')).not.toMatch(/Avanzar en el|Completar los pasos restantes/);
  });

  it('redacta los pasos del documento como acciones de prueba', () => {
    expect(imperativo('Usuario ingresa al módulo de administración y selecciona la opción de precios')).toBe(
      'Ingresar al módulo de administración y seleccionar la opción de precios',
    );
    expect(enPresente('El sistema debe mostrar una alerta')).toBe('el sistema muestra una alerta');
  });

  it('el proveedor usa la ruta de análisis funcional cuando recibe el documento', async () => {
    const r = await new MockLlmProvider().analyzeHistoriaUsuario({
      titulo: 'Precios',
      descripcion: '',
      modulo: 'General',
      criteriosAceptacion: '',
      documento: DOCUMENTO,
    });
    expect(r.casos.length).toBeGreaterThan(8);
    expect(r.casos[0].nombre).toBe('CU-001 Crear precio – flujo principal');
    expect(r.casos[0].pasos).toMatch(/1\. Ingresar al módulo de administración/);
    expect(r.resumen).toMatch(/Casos de uso: CU-001 Crear precio/);
  });
});
