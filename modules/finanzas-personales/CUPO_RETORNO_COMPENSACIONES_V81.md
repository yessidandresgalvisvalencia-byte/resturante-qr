# Cupo de retorno de anulaciones compensatorias — r173

3 de diciembre de 2026 (Colombia), reloj09:49:01UTC /04:49:01Bogotá. Solo Finanzas Personales. HEAD remoto/FETCH_HEAD `2076589624aad54a060319c95ed0e22abb68e56e`, árbol `154628f22c4622cf6ea1cb9d46c1e20b152921b7`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. Merge-tree de base/padre devuelve el árbol del padre sin conflicto de contenido. [PR389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin merge; [#407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) issue abierto/cuatro comentarios. Instrucciones, matriz e informe r172 revisados. Sin AGENTS.md en checkout ni ancestros consultados.

## Un bloque funcional de conservación y recuperación

El ledger compensatorio admite10000 eventos por usuario para poder verificar su cadena completa. Admitir una anulación como evento10000 podía dejar al mismo movimiento sin espacio para su restauración append-only. Una corrección posterior de otro movimiento también podía consumir el último cupo necesario. No se constató pérdida ni explotación en datos reales.

Nuevo `capacidadRetornoCompensacionPersonal.service.js`. Sobre la cadena completa ya verificada en el snapshot del registrador, agrupa por movimiento y reconstruye estado con `vigente`. Cada anulación vigente reserva un evento de restauración. No mantiene un contador persistido independiente que pueda divergir del historial, no es reserva de dinero y no altera Disponible Hoy.

| Criterio | Condición implementada |
| --- | --- |
| Nueva anulación | El evento más todos los retornos pendientes, incluido el nuevo, deben caber en10000. No acepta la anulación si solo cabe ella. |
| Corrección | Debe caber sin consumir el retorno de ninguna anulación vigente, aunque corresponda a otro movimiento. |
| Restauración | Exige anulación exacta vigente y consume únicamente su cupo. Se añade un evento, nunca se elimina la anulación. |
| Históricos con déficit de cupo | Puede restaurarse lo que físicamente cabe si no empeora ocupados+reservados. No habilita nuevas anulaciones/correcciones sobre el déficit ni permite superar10000 filas. |
| Históricos físicamente llenos | Siguen siendo legibles hasta10000; no se puede anexar un retorno10001. Conservar originales y tramitar ampliación auditada, nunca podar ni reescribir historia. |
| Integridad | Ciclo contradictorio de cualquier movimiento impide admitir otro evento; propiedad/cadena/cursor/índices siguen verificados. Anulación doble o hash ajeno no libera cupo. |
| Persistencia | Tras INSERT, releer cadena y cursor en la misma sesión; verificar conteo, retornos y último hash contra lo admitido. Discrepancia aborta evento/CAS y la transacción financiera del llamador. |

El máximo10000 se comparte con el lector, sin elevarlo ni desactivar gates. El CAS existente por usuario coordina escritores; una carrera debe abortar/reintentar contra el estado actualizado. No se atribuye una prueba distribuida a las simulaciones locales.

## Integración y compatibilidad

La admisión y relectura se integran en `crearRegistrador`, utilizado por caja, pagos/cuotas/préstamos y sus compensaciones. Se mantienen validaciones específicas de fuente, saldo, reserva recurrente, capital, anulación exacta e idempotencia; no se sustituye la autorización del propietario. El replay del aplicador conserva su ruta de lectura sin anexar un evento/cupo nuevo. Solicitudes siguen capturadas por r172 antes de esperas.

Sin nuevas colecciones/campos/índices, cambios de hash, esquema, rutas, contrato3 de resumen, política29 o backupV35/48 y lecturaV34/47. No requiere migración ni modificaciones de originales. Los rechazos de capacidad son409; el máximo físico sigue422. La relectura transaccional añade trabajo por evento y falla cerrado ante una persistencia distinta o incompleta. Dos fixtures de auditoría de cuota ahora modelan lectura de sus propias inserciones, avance del cursor y rollback entre reintentos; se conservan todas sus aserciones originales, sin relajar la comprobación productiva.

Este control reserva filas. No mide bytes BSON/transporte de toda la cadena, no limita el tiempo total de red/CPU ni garantiza recuperación si faltan saldo, índices/permisos, integridad, anulación vigente o capacidad histórica. Ampliar esquema/auditoría/volumen requiere revisar capacidad y compatibilidad antes de liberar. No implementa reservas/aportes/liberaciones financieras de metas.

## Evidencia local

Doce pruebas nuevas en `capacidadRetornoCompensacion.test.js`, con eventos/hash/registrador reales y persistencia/CAS/transacción simulados. Se construye una cadena válida de9999 correcciones y se usan fronteras reales de10000, sin reducir el límite para aparentar cobertura:

- Anulación en9999 y restauración en10000, con cadena intacta y deltas+100/-100.
- Anulación rechazada antes de CAS/INSERT cuando solo cabe ella.
- Corrección de otro movimiento sin consumir un retorno; dos anulaciones necesitan dos cupos.
- Corrección final sin retornos pendientes puede llenar el ledger, que permanece legible.
- Déficit histórico permite retorno que cabe; el siguiente físicamente fuera de capacidad se rechaza sin podar.
- Ciclo anular/restaurar/anular consume/reserva una vez; hash ajeno/doble anulación/otro propietario rechazan.
- Fallo CAS conserva cupo; persistencia con hash alterado revierte.
- Persistencia con hash/cursor coherentes pero distinto estado de retorno también revierte.
- Ciclo contradictorio con hashes válidos en otro movimiento bloquea admisión antes de CAS.

Grupo dirigido de capacidad, intención estable, registrador y auditoría de anulación/restauración de cuota:49/49 aprobadas,0 fallos/omisiones/cancelaciones,7288.053763ms.

Suite completa `node --test test/finanzas-personales/*.test.js`:1853 casos,1844 aprobados,9 omitidos,0 fallos/cancelaciones,16798.590873ms tras el último cambio. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,3239.614299ms. Sintaxis/helper y diff --check correctos. Omisiones externas no son aprobaciones. Estos tiempos son resultados locales del ensayo, no una garantía de latencia o escala.

El helper Mongo `restauracionCajaAutorizada.js` conserva casos de replay/rollback/saldo/originales, exige un cupo pendiente tras anular y cero tras restaurar y verifica que ocupado+reservado no exceda el límite. Marcador `FP_COMPENSACION_CUPO_RETORNO`. **Preparado, no ejecutado en Mongo aquí**. La frontera10000 queda acreditada únicamente en la simulación del registrador hasta obtener ejecución real.

## Bloqueos reales y plan recuperable

Actions REST del padre exacto sin filtro de evento devuelve `total_count:0,workflow_runs:[]`, causa desconocida. CI remota pendiente; no hay dispatch nuevo disponible ni run exacto fallido para reintentar. Exigir tres workflows/13jobs y Mongo110/Chromium33 del SHA publicado sin fallos/omisiones/cancelaciones, con marcadores recientes. No cambiar base/estado/gates para simular aprobación.

Se mantiene el bloqueo Mongo observado en r172: paquete oficial comprobado, pero arranque local con auth/loopback terminó exit100 y `open: Operation not permitted` antes de conexión. [Evidencia conservada](evidencias/MONGO_ARRANQUE_LOCAL_R172.json). No se repitió el mismo intento sin cambio del entorno ni se alteraron permisos/aislamiento. Se necesita entorno autorizado donde mongod pueda arrancar o diagnóstico del operador; el log no identifica el archivo concreto de EPERM. No se da por acreditada una auditoría, backup/restauración o verificación de roles productivos.

1. Retomar informe/matriz, instrucciones, HEAD/base,389/407 y CI exacta; lease y alcance personal. Ejecutar Mongo con los casos r170–173 y confirmar compatibilidad/costo de la relectura y capacidad real de históricos sin podas.
2. Completar reservas/aportes/liberaciones financieras con cuenta propia, consentimiento/importes exactos, eventos append-only/recibos GET/idempotencia/transacción y serialización coordinada de todos los escritores de caja. Descontar disponible una sola vez sin reducir patrimonio por una reserva ni inferir fondos de acumulados declarados.
3. Obtener ensayos reales de UI380/1280/Safari/dispositivos, copia/archivo/recuperación; verificar presupuesto de bytes/transporte/CPU/red del ledger y capacidad de retorno de históricos. Históricos llenos requieren un plan auditable de ampliación, no truncamiento.
4. Resolver #407 con custodio/anclas/auditoría independientes reales; backups durables completos/retención/accesos/credenciales separados, restore aislado con métricas/RPO-RTO. Comprobar roles Mongo sin UPDATE/DELETE histórico, índices/validadores/migración/configuración, seguridad/concurrencia/carga/compatibilidad e informe final trazable.

Aceptación global pendiente. Tarea activa con bloques independientes, sin merge a feature/main, cambios Empresarial/Blushéa, Render parcial, datos reales, operaciones destructivas o costos nuevos. No se prometen seguridad absoluta, pérdida imposible ni recuperación garantizada.

## Publicación y checkpoint r173

Código `bfa24d0304ccfcdc0b75911c9b82638351cd3947`; padre `2076589624aad54a060319c95ed0e22abb68e56e`; árbol `77abf56bd78e187fe467a64c5029d565e799d8de`, idéntico al índice local probado. Ocho archivos personales explícitos, fast-forward con lease en integration/fp-hormiga-clasificacion-credito-v81. PR389 abierto/base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`, sin merge.

Consulta del3 de diciembre de2026 a09:51:50UTC /04:51:50Bogotá: Actions REST del SHA de código sin filtro de evento devuelve `total_count:0,workflow_runs:[]`. CI remota pendiente, no verde. El checkpoint documental descendiente conserva resultados/criterios/plan; su SHA se obtiene de HEAD remoto/mensaje de commit, sin autorreferencia circular. Exigir CI propia del checkpoint. Mongo EPERM/#407/custodia/operación siguen pendientes, sin Render ni datos reales. Siguiente: Mongo autorizado/compatibilidad y capacidad histórica; reservas/aportes/liberaciones financieras coordinadas con caja. Este lote reserva filas para retorno, no dinero.
