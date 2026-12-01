import { revisarRequisito } from './requisito-review';

describe('revisarRequisito', () => {
  it('detecta términos ambiguos con su fragmento y pregunta', () => {
    const r = revisarRequisito(
      'Como cliente quiero un reporte rápido e intuitivo.\nCriterios de aceptación:\n- El reporte se muestra con los datos del mes.',
    );
    const rapido = r.hallazgos.find((h) => h.termino?.toLowerCase() === 'rápido');
    expect(rapido).toBeDefined();
    expect(rapido!.fragmento).toContain('reporte rápido e intuitivo');
    expect(rapido!.pregunta).toMatch(/tiempo de respuesta/i);
    expect(r.hallazgos.some((h) => h.termino?.toLowerCase() === 'intuitivo')).toBe(true);
  });

  it('tolera tildes omitidas y respeta límites de palabra', () => {
    const r = revisarRequisito('El sistema debe ser rapido y facil de usar. El usuario puede facilitar datos. Criterios de aceptación: ok.');
    const terminos = r.hallazgos.filter((h) => h.categoria === 'Ambigüedad').map((h) => h.termino?.toLowerCase());
    expect(terminos).toEqual(expect.arrayContaining(['rapido', 'facil']));
    expect(terminos).not.toContain('facilitar');
  });

  it('marca como ALTA la falta de criterios de aceptación y de escenarios negativos', () => {
    const r = revisarRequisito('Como usuario quiero ver mis pedidos.');
    const titulos = r.hallazgos.filter((h) => h.severidad === 'ALTA').map((h) => h.titulo);
    expect(titulos).toEqual(expect.arrayContaining(['No hay criterios de aceptación', 'Solo se describe el camino feliz']));
    expect(r.puntaje).toBeLessThan(80);
  });

  it('detecta escenarios Gherkin sin "Entonces"', () => {
    const r = revisarRequisito(
      'Criterios de aceptación\nDado que el usuario está autenticado\nCuando consulta el historial\nDado que no hay datos\nCuando consulta\nEntonces ve un mensaje "Sin resultados"',
    );
    expect(r.hallazgos.some((h) => h.titulo === 'Escenario Gherkin sin resultado esperado')).toBe(true);
  });

  it('pregunta si el límite está incluido, salvo que el texto ya lo aclare', () => {
    const sinAclarar = revisarRequisito('Criterios de aceptación: se permiten hasta 5 intentos. Si falla se bloquea.');
    expect(sinAclarar.hallazgos.some((h) => h.categoria === 'Valores límite')).toBe(true);

    const aclarado = revisarRequisito('Criterios de aceptación: se permiten hasta 5 intentos (inclusive). Si falla se bloquea.');
    expect(aclarado.hallazgos.some((h) => h.categoria === 'Valores límite')).toBe(false);
  });

  it('detecta valores contradictorios para el mismo concepto', () => {
    const r = revisarRequisito(
      'Criterios de aceptación:\n- La contraseña tiene 8 caracteres como mínimo.\n- Validar que la contraseña tenga 10 caracteres. Si es inválida se muestra error.',
    );
    const h = r.hallazgos.find((x) => x.categoria === 'Consistencia');
    expect(h).toBeDefined();
    expect(h!.pregunta).toContain('contraseña');
  });

  it('un requisito completo obtiene nivel Bueno', () => {
    const r = revisarRequisito(
      [
        'Como analista quiero registrar una transferencia.',
        'Criterios de aceptación:',
        'Dado que el analista está autenticado',
        'Cuando registra una transferencia de 100.000 COP',
        'Entonces el sistema muestra el mensaje "Transferencia registrada"',
        'Dado un monto inválido',
        'Cuando intenta registrar',
        'Entonces se muestra el error "Monto no permitido" y no se guarda.',
        'Solo el analista puede registrar transferencias.',
        'Por ejemplo: monto 0 → rechazado.',
      ].join('\n'),
    );
    expect(r.nivel).toBe('Bueno');
    expect(r.resumen.alta).toBe(0);
    expect(r.cumple.length).toBeGreaterThan(2);
  });

  it('devuelve hallazgos ordenados por severidad e ids consecutivos', () => {
    const r = revisarRequisito('Debe ser rápido, etc. Generalmente funciona.');
    const sev = r.hallazgos.map((h) => h.severidad);
    const orden = { ALTA: 0, MEDIA: 1, BAJA: 2 } as const;
    for (let i = 1; i < sev.length; i++) expect(orden[sev[i]]).toBeGreaterThanOrEqual(orden[sev[i - 1]]);
    expect(r.hallazgos.map((h) => h.id)).toEqual(r.hallazgos.map((_, i) => `R-${String(i + 1).padStart(2, '0')}`));
  });
});
