# Metas: solicitud aislada y confirmación de persistencia — r166

2 de diciembre de2026, Colombia. Reloj observado3 de diciembre02:51:35UTC =2 de diciembre21:51:35Bogotá. Solo Finanzas Personales. HEAD remoto/fetch `c7cd66611db9666a9e97524cc042474681d4cfcd`, árbol `389b7a9a3f9549246db3cd9f1f71a854d50930e2`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. [PR389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin merge; [407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) issue abierto/cuatro comentarios. Instrucciones, matriz e informe r165 revisados; sin AGENTS.md encontrado en checkout ni ancestros consultados. Fetch y merge-tree con la base confirman mismo árbol sin conflicto de contenido; no se cambia base/rebase por mergeable:false del conector.

## Hallazgo y bloque funcional

Las metas actuales son declaraciones de objetivo/acumulado, con fuentes protegidas y eventos de corrección/retiro/restauración/adopción. No son un bolsillo financiero ni acreditan saldo separado. La revisión detectó dos brechas relacionadas: cuerpos del llamador usados después de esperas y validación final del evento construido en memoria sin releer siempre lo realmente persistido. Una inserción distinta a la solicitada podía dejar un historial que las consultas posteriores rechazaran, aunque la operación devolviera confirmación.

Un bloque funcional de integridad transaccional de metas implementado y verificado localmente: captura estable antes de esperar y confirmación únicamente tras releer originales/recibos/eventos/cursor de la misma transacción. Incluye flujo normal y fallos, replay, aislamiento, preservación de fuente, API compatible y ensayos de integración preparados. No cuenta los pequeños cambios de líneas como bloques separados.

| Criterio | Comportamiento implementado y evidencia |
| --- | --- |
| Solicitud estable | Alta valida, copia JSON completa y vuelve a validar antes del primer await; identidad se captura como string. Ciclo hace lo mismo con cuerpo y datos anidados y captura ID de meta. Cambios posteriores del objeto externo no cambian nombre, importe declarado, motivo, huella ni recibo. |
| Alta persistida | Después de insertar recibo/fuente y cerrar cursor, relee las metas y su contexto completo con la misma sesión. Verifica cadena de creación, fuentes, ciclo y cursor reales. Exige cardinalidad anterior+1, clave y hash esperados; devuelve original/recibo leídos de persistencia. |
| Ciclo persistido | Mantiene verificación determinista del evento propuesto y añade lectura del contexto realmente persistido después del cierre de cursor. Exige evento por clave, número anterior+1 y hash esperado. Incluye corrección, retiro, restauración y adopción de legado. |
| Fallos | Recibo/evento ausente o distinto, original alterado o cursor discrepante abortan la transacción. No se confirma una copia en memoria ante almacenamiento contradictorio. En ensayo local se restaura estado anterior completo; no se usa esto como evidencia de Mongo operativo. |
| Originales | Las fuentes y recibos de creación no se actualizan al corregir/retirar/restaurar/adoptar. Solo se anexan eventos y se actualiza cursor mutable separado; se comparan literalmente las fuentes anteriores. No se borran documentos ni se ejecutan reparaciones. |
| Replay y propietario | Misma clave/cuerpo recupera recibo solo tras verificar contexto vigente, sin reescribir cursor/fuente. Mismo key con otro cuerpo409; dueño ajeno404; versión obsoleta409, sin evento ni revisión confirmada. |
| Caja/asesoría | Contratos conservan afectaCaja:false/autorizaGasto:false/saldoVerificado:false. No se crea dinero, no se descuentan acumulados declarados como reservas ni se duplican ingresos, pagos o Disponible Hoy. |

## Integración y límites

Se mantienen rutas, modelos, hashes históricos, colecciones/índices/roles y formato de recibos. No hay migración ni reescritura histórica. Política29colecciones y backup financieroV35/48, compatibilidadV34/47, intactos. Sin cambio de frontend/caché porque no cambia su contrato ni recursos.

Las lecturas nuevas usan session snapshot, writeConcern majority y primary de la transacción existente. Conservan límites500 metas/500 recibos y5000 eventos, maxTimeMS5000 por consulta; añaden lectura de verificación, no un plazo global. No acreditan escala/rendimiento bajo carga. Sigue pendiente un presupuesto total de bytes/tiempo y capacidad de recuperación operativa para históricos voluminosos; no se recortan datos para aparentar éxito. La validación no sustituye privilegios Mongo ni custodia/anclas independientes contra administradores que reescriban todo de forma coherente.

No se implementa todavía dinero realmente reservado/aportado/retirado para metas. Crear o corregir acumulado es declaración, no prueba de una cuenta ni transferencia. No se autoriza inferir reservas desde esos valores ni presentar este bloque como flujo financiero de ahorro terminado.

## Pruebas y evidencia

`node --test test/finanzas-personales/metasPersistidas.test.js test/finanzas-personales/creacionMetaRecuperable.test.js test/finanzas-personales/cicloMetaPersonal.test.js test/finanzas-personales/adopcionMetaPersonal.test.js`:31/31, cero fallos/omisiones/cancelaciones,747.418333ms.

Catorce pruebas nuevas con servicios/modelos reales y adaptador de persistencia simulado que conserva ObjectId/Date y rollback: alta con relecturas después de cerrar cursor; replay sin escrituras; captura de cuerpo antes de índices; recibo/original/cursor/ausencia de recibo corruptos en creación; corrección/retiro/restauración normales y replay; captura de datos anidados; evento/cursor/ausencia de evento/original corruptos durante ciclo; propietario/versión; adopción de legado preservando fuente. Se verifica que no se actualiza ninguna fuente original.

Suite completa `node --test test/finanzas-personales/*.test.js`:1773 casos,1764 aprobados,9 omitidos,0 fallos/cancelaciones,29255.635785ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,4374.569198ms. Sintaxis de ambos servicios y helpers de integración, y diff --check correctos. Las omisiones externas se registran como pendientes. No se modifican gates ni se quitan aserciones.

Los helpers Mongo autorizados de creación/ciclo ahora preparan INSERT real con hash distinto del objeto construido, mediante wrapper de create que conserva el esquema y sesión, sin UPDATE del historial. Exigen409 y rollback de fuente/recibo/cursor en creación, o evento/cursor con fuente intacta en ciclo. Marcadores `FP_META_PERSISTIDA_CREACION` y `FP_META_PERSISTIDA_CICLO`. Son casos adicionales dentro de la suite existente, no un aumento artificial del número de tests. **Preparados, no ejecutados aquí**: no hay mongod ni Docker local encontrados; CI remota ausente. No se alteran bases reales ni se atribuye autorización/certificación de producción.

## CI, bloqueos y siguiente paso

Actions REST del padre exacto sin filtro de evento devuelve total_count0/workflow_runs vacío. Causa desconocida; no se infiere CI verde de pruebas locales/ancestros. Cada SHA publicado requiere CI propia3workflows/13jobs, Mongo110/Chromium33 sin fallos/omisiones/cancelaciones y marcadores nuevos. No hay dispatch autenticado disponible; requisito externo: obtener ejecución de esos workflows sobre el HEAD personal exacto con evidencia de resultados. No cambiar base/estado/gates ni aumentar costos para simular preparación.

1. Revisar este informe/matriz, instrucciones, HEAD/base,389/407 y CI exacta al retomar; continuar con lease y alcance personal.
2. Rastrear consumidores de objetivo/acumulado declarado hasta asesoría/resumen/UI para impedir que se interprete como dinero separado. Definir y luego implementar reservas/aportes/retiros financieros explícitos con dueño, cuenta, importe exacto, evento idempotente, transacción y recibo recuperable, sin doble descuento ni reescritura. No marcarlos listos hasta completar integración/fallos/recuperación.
3. Obtener CI/Mongo con marcadores nuevos y validación de interfaz real380/1280/Safari/dispositivos para los flujos de conservación/archivo/copia r163–165. Añadir presupuesto verificable de bytes/tiempo para historiales de metas sin perder originales.
4. Completar #407/custodio/anclas/auditoría independientes reales; backups Mongo completos y durables, retención, accesos/credenciales administrativas separadas, restore aislado con métricas; roles/índices/validadores/migración/configuración reales, seguridad/concurrencia/carga/compatibilidad e informe final. No afirmar recuperación garantizada o protección absoluta sin evidencia.

Tarea activa con trabajo independiente. Sin merge a feature/main, cambios Empresarial/Blushéa, despliegue parcial Render, datos reales, operaciones destructivas ni costos nuevos. La aceptación global y liberación siguen pendientes.


## Publicación y checkpoint r166

Código `a05eee8cc84cbec98b4c3ae4d1d9adec27ffe1f5`; padre `c7cd66611db9666a9e97524cc042474681d4cfcd`; árbol `bb962af1cc4d006ae683fd827f6dffc2925ba5af`, idéntico al índice local probado. Ocho archivos personales explícitos; publicación fast-forward con lease sobre integration/fp-hormiga-clasificacion-credito-v81. PR389 abierto/base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`, sin merge.

Consulta del3 de diciembre02:54:19UTC (2 de diciembre21:54:19Bogotá), Actions REST por SHA de código sin filtro de evento: `total_count:0,workflow_runs:[]`. CI remota pendiente, no verde. El checkpoint documental descendiente conserva este resultado y el plan; su SHA se obtiene del HEAD remoto/mensaje, sin autorreferencia circular. Requerir CI propia del checkpoint al retomar. #407/custodia/operación siguen pendientes; sin Render/datos reales. Siguiente: rastrear acumulado declarado hasta asesoría/UI y completar contrato de reserva/aporte/retiro real con cuenta y recibo, sin inferir dinero reservado de esta declaración.
