# Compras: contrato estricto y corte estable — r154

Corte: 2 de diciembre de 2026, Colombia. Trabajo exclusivamente personal. Padre comprobado: `497a738af8465ddbaba0a2070d9bbf0219a11a60`, árbol `03f59fd761528b14bd18a2ded655f4c1f30f13bb`. Base `feature/finanzas-personales`: `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR [389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto y sin integrar. [407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) es issue, abierto con cuatro comentarios; no es un PR. No se presupuso el antiguo HEAD 649ccda.

## Alcance y aceptación

Un bloque candidato, implementado y validado localmente; pendiente de CI propia para considerarlo completo en GitHub.

- Capturar precio, obligatoriedad, intereses, cargos y cuotas antes de esperar fuentes. Cambiar el objeto del llamador durante la lectura no cambia la compra evaluada.
- Conservar corte original, entregar otra copia de Date al proveedor y validar evidencia contra el corte inicial. Cambios del llamador/proveedor no desplazan el día colombiano autorizado.
- Rechazar coerciones, campos adicionales, crédito incompleto, cuotas fuera de 1–600 y desbordamientos antes de leer fuentes. La ruta ya no convierte strings ni elimina campos desconocidos para aceptar una compra distinta.
- Corte inválido devuelve solo FALTAN_DATOS sin leer fuentes ni divulgar una simulación alternativa. Fallo de proveedor no produce evaluación; HTTP redacta el error interno.
- Preservar guardas de ingreso futuro, importe, saldo conciliado, obligaciones y coherencia C2; simulación GMF exacta, sin exención ni ingreso garantizados. Esta consulta no registra gasto, pago, crédito ni reserva.

Archivos: `services/gastoInteligentePersonal.service.js`, `routes.js`; pruebas `test/finanzas-personales/compraEntradaEstable.test.js`. Las opciones de validación estricta se aplican solo a `/gastos/evaluar`; las demás rutas conservan sus opciones existentes.

## Evidencia reproducible

Reproducción previa de los primeros ocho casos sobre código padre: 6 fallos y 2 aprobados. Detectó referencias de crédito/fecha compartidas, consulta con corte inválido y contratos ambiguos. Dos casos adicionales ejecutan el fragmento real de ruta y middleware con Joi/servicio reales: coerción/campos ajenos, identidad JWT, resultado de solo lectura y error redactado. No simulan autenticación completa ni MongoDB/HTTP real.

| Verificación final | Resultado |
| --- | --- |
| Compra nueva + GMF + horizonte + contrato ruta/UI | 29/29 aprobados; 10 casos nuevos |
| `node --test test/finanzas-personales/*.test.js` | 1601 total; 1592 aprobados; 9 omitidos por integración local no configurada; 0 fallos/cancelaciones |
| `npm run ci:personal` | 353 total; 349 aprobados; 4 omitidos; 0 fallos/cancelaciones |
| HTML/cache/aislamiento/reintento Render de lectura | 11/11 aprobados |
| `node --check` rutas/servicio y `git diff --check` | Aprobados |

La interfaz existente de compra se ejercita por sus pruebas VM con el servicio real; no hubo cambio de JavaScript/HTML ni se invalida caché sin motivo. No se ejecutó Chromium nuevo ni réplica Mongo local. No se atribuyen resultados de CI de antepasados a este lote.

## Publicación y bloqueos

Antes de publicar, REST Actions sin filtro de evento para el HEAD padre devuelve `total_count: 0`. Causa desconocida; no hay resultado verde ni permiso/capacidad de dispatch autenticado disponible. No se modifica evento, gates, timeout, base ni estado del PR para provocar una ejecución.

Git confirma base ancestro y `merge-tree --write-tree` produce el árbol del HEAD sin conflicto de contenido; GitHub sigue informando `mergeable: false`. Esta discrepancia no justifica reescribir historia. Publicar solo con HEAD fresco y actualización de referencia con lease explícito.

Pendientes de liberación reales: CI del SHA exacto (tres workflows/13 jobs, Mongo autorizado110/110 y Chromium33/33 sin fallos/omisiones/cancelaciones); revisión/custodio/anclas independientes reales de #407; copia durable independiente/retención/acceso/credenciales separadas; restauración operacional aislada con RPO/RTO reales; roles insert-only/índices/migración/configuración operativos; dispositivos/Safari/carga/auditoría y compatibilidad/informe final. Ensayos sintéticos y cadena hash no acreditan esas condiciones.

Sin integración a feature, sin despliegue Render, sin main/Empresarial/Blushéa, sin datos reales, dependencias nuevas ni costos. Tarea activa.

## Siguiente paso recuperable

1. Releer instrucciones, HEAD/base/389/407, este informe y matriz; verificar Actions sin filtro para ambos SHA del lote. No repetir el bloque de compras salvo nueva reproducción.
2. Revisar brecha de ahorro en la matriz contra `creacionMetaRecuperablePersonal.service.js`, `cicloMetaPersonal.service.js`, `revisionFuentesMetaPersonal.service.js` y pruebas de metas/ahorro: meta declarada no equivale a dinero reservado. Priorizar flujo explícito recuperable de aportes/retiros, si falta, con cuenta propia, evidencia, atomicidad/idempotencia, original append-only y sin duplicar Disponible Hoy. No inferir fondos a partir de la meta ni reparar legados automáticamente.
3. Continuar los bloques independientes mientras CI/operación independiente sigan pendientes. No declarar preparación ni desplegar una versión parcial.

## Checkpoint de publicación r154

Código publicado: `34b81e6f52c51fd1467e46ceac2fe0a8ca8450aa`; árbol remoto/local coincidente `783f338202e32bf66d398f4ba0a969a398c45289`; padre `497a738af8465ddbaba0a2070d9bbf0219a11a60`. Actualización de integration con expected_sha exacto y force=false; lectura posterior confirma HEAD/base/PR abierto. REST `actions/runs?head_sha=34b81e6f52c51fd1467e46ceac2fe0a8ca8450aa&per_page=100`: total_count0 tras publicar. **CI pendiente**, bloque sin aceptación remota completa. Este checkpoint documental descendiente también exige CI propia; no hereda aprobación de los ensayos locales ni de ancestros. No se alteraron gates ni se desplegó Render. Siguiente paso: revisión de ahorro/aportes/retiros y consulta CI exacta descritas arriba.
