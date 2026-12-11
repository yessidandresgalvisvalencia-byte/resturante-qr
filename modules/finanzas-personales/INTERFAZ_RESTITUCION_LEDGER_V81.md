# Interfaz recuperable de restitución V81 — r247

11 de diciembre de 2026, Colombia. Un bloque integrado de interfaz, diario de intención y control general. No habilita producción.

## Entrada y plan

HEAD d25fe7b44eeeaabad953f6185686c472c2c9eb04, árbol c024b0a9c499699a78c552ce8d283af2dbf4b83b igual al índice. PR #389 abierto/no fusionado; base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e intacta. CI48724640364 success. #407 abierto/cuerpo y cuatro comentarios revisados sin evidencia independiente nueva. README raíz/módulo, matriz/checkpoint r246 leídos; sin AGENTS.md local. gastoInteligentePersonal.service.js mantiene autorización de Home/horizonte futuro de ingreso ya resueltos; no se repite ese trabajo.

Se conecta el selector/POST/recibo r245/r246 a una sección de Patrimonio. El objetivo es recuperar una anulación propia sin perder su intención ante doble clic, respuesta perdida, recarga o cambio de sesión. El libro V81 sigue separado de caja/Disponible Hoy y no registra otro pago.

## Comportamiento y aceptación

- Consulta manual de anulaciones propias; valida forma, orden, hashes, tipo e importe corregidos exactos. Motivos/referencias se representan con textContent. COP se formatea desde BigInt centavos, incluso sobre Number.MAX_SAFE_INTEGER, sin redondear a pesos.
- Selección visible con importe/tipo/anulación exactos; motivo de8 a240 caracteres y confirmación explícita. No confunde selección observada con autorización del servidor; POST vuelve a validar ciclo/hash/propietario transaccionalmente.
- Antes del primer POST conserva cuerpo completo e ID estable por dueño en localStorage, y cuerpo/huella en el control general de sessionStorage. El encabezado Idempotency-Key coincide con body.id; el servidor usa body.id. No genera una clave nueva en un reintento.
- Exige Web Locks en el navegador para preparar/enviar/verificar bajo exclusión por propietario. Si falta o está ocupado, no envía ni crea otra intención. Cambios de diario observados entre pestañas invalidan selección y autorización de gasto sin borrar el motivo.
- Pendientes V81 bloquean otras intenciones en la API y recomendaciones/Disponible Hoy. El control conserva la referencia aun ante respuesta de POST exitosa o4xx: solo un recibo propio vinculante, recuperado por GET y guardado localmente, permite liberar esa referencia. Si falla guardar recibo o cerrar el control, puede consultarse otra vez sin borrar originales.
- Validación del recibo por lista explícita, dueño, cuerpo exacto, tipo RESTAURACION, importe0, versión, referencia y hash de anulación, hash previo/actual y compromiso contextual cuando existe. Recalcula la tupla canónica r243/r246 con el dueño actual. No expone IP/token de red ni certifica el estado actual. Una copia local no sustituye confirmación fresca por GET.
- Respuesta perdida o recibo404/ajeno/incompleto conserva la solicitud y el bloqueo. GET no reenvía POST. Reintento solo mediante botón/confirmación con el cuerpo e ID ya conservados; no hay auto-reenvío al entrar/recargar. Respuestas tardías no dibujan ni confirman otra sesión.
- Conserva solicitudes y recibos cerrados hasta100 entradas, sin limpieza/expiración automáticas. Capacidad completa, corrupción o fallo de almacenamiento cierran nuevas escrituras, sin reemplazar originales. Si el nuevo módulo no carga y existe su diario, la aplicación bloquea otras intenciones hasta verificarlo.

| Caso | Evidencia |
| --- | --- |
| Normal/fallos |12 pruebas nuevas de recibo/dueño/hash/dinero exacto, corrupción/capacidad, doble clic, intención antes de POST, respuesta perdida/recarga/GET, recibo ajeno, cambio de sesión, fallo al guardar recibo y exclusión no disponible. |
| Control | Solicitud completa recargable; bloquea otra intención o cambio de cuerpo/clave; recibo guardado con control pendiente puede verificarse otra vez. |
| Mongo autorizado | Extiende muestra existente: controlador real prepara intención/control y recupera recibo contextual HTTP/Mongo con un único GET y cero POST nuevos, liberando solo su referencia; foto de DB intacta. |
| Chromium | Añade escenarios de nueva sección en HTML real a390/768/1440 px: selección/confirmación/doble clic/respuesta perdida/recarga/GET/aislamiento/texto inerte y ausencia de overflow del panel. Red sintética explícita; no certifica dispositivos físicos. Cuatro casos anteriores conservados. |
| Regresión | Dictado al cambiar sesión y resto del módulo conservados. Sin cambiar gates/timeouts ni recortar casos anteriores. |

21 dirigidas locales (12 nuevas y9 de dictado) aprobadas. Suite local final2513 aprobadas/9 omitidas/0 fallos (26923ms), ci:personal349/4/0 (1664ms). Fuente final2dff2608324c4229c2bd1ecee78f745af56d1c5f/árbol37f99131a1fe2102ad9a47c159626c65ffa63ec4: CI48733861000 y48733861012 success12/12. Módulo CI2513/9/0, núcleo85 y contratos61. Mongo autorizado111/111 y navegador/backend33/33 (111274ms/120000ms); Chromium aislado9/9 (7867ms), incluidos390/768/1440 con un POST, recarga/GET/aislamiento y panel sin desborde. Sin fallos/omisiones/cancelaciones en estas integraciones. Chromium local no se ejecutó: ejecutable ausente; el intento falló al lanzar y no se cuenta como prueba funcional. Los escenarios nuevos aprobaron en CI; no es aceptación manual visual o de dispositivos físicos.

## Fallo inicial de CI y corrección

Fuente inicial20e5b4027928e85f7ab154089c45699a809edd22/árbole0deca241eeecc300b8ff63305064c9fdd5cd2dc: browser-recuperacion-personal-v81, run48732964032/job149806437955, aprobó los cinco casos anteriores pero fallaron los cuatro nuevos (padre y390/768/1440). La preparación addInitScript reponía incondicionalmente el tokenA al recargar, invalidando el escenario que exigía tokenB. Se conserva el token ya presente, como en los casos anteriores, y se añade aserción explícita de subB antes de exigir diarioA ausente. No se relajan aserciones ni se modifica el comportamiento del producto para simular aislamiento. Requiere nueva fuente/CI completa. En la misma fuente inicial, Mongo autorizado aprobó111/111 y el controlador nuevo recuperó el recibo HTTP/Mongo con un GET sin POST, pero el navegador contra backend llegó al límite120s:28 aprobadas/5 canceladas/0 fallos de aserción (120669ms). No completó33/33; no es aceptación aprobada ni demuestra causa de la demora. Se conserva límite/casos/concurrencia; la fuente corregida debe completar la suite exacta y la estabilidad de rendimiento sigue pendiente.

## Evidencia física y checkpoint

[evidencias/INTERFAZ_RESTITUCION_LEDGER_R247.json](evidencias/INTERFAZ_RESTITUCION_LEDGER_R247.json) conserva fuentes/árboles/CI/jobs/resultados/métricas/límites, incluido el fallo inicial. Log FP_RESTITUCION_INTERFAZ_GET_V81 verifica controlador real recuperando recibo HTTP/Mongo contextual con un GET, solicitud intacta y liberación exclusiva de su referencia sin POST. Copia68 colecciones/189 documentos/18 propietarios,11 cuentas total41566 minor/15 compensaciones; muestra V81 sigue9 eventos/cabezas8 y1/saldos95 y99 centavos sin caja. Captura136ms/restauración1317ms/edad1446ms/245150 bytes; custodiaIndependiente=false/rpoProduccion=false. No se agregaron documentos financieros por probar la interfaz de recuperación.

Capturas sintéticas restitucion-v81-390/768/1440.png en artefacto fp-recuperacion-browser de la fuente final, retención7 días del workflow. Su disponibilidad es temporal y no constituye aprobación externa. Evidencia versionada conserva reproducción/resultados. La corrida final111274ms no elimina el timeout inicial ni prueba estabilidad; la aceptación de rendimiento/carga sigue pendiente.

El checkpoint documental desciende de la fuente verificada; su SHA se obtiene del historial Git y CI propia se verifica en #389, sin autorreferencia.

## Límites de conservación y liberación

El diario de navegador contiene referencias, motivo, fechas, propietario y recibos, no saldos bancarios. localStorage conserva entre sesiones normales; no es copia de seguridad independiente ni almacén cifrado. No garantiza conservar datos frente a borrado manual del navegador, perfil perdido, XSS o equipo comprometido. No se exporta ni importa una copia independiente en este bloque; diseñar copia cifrada/retención/archivo explícito antes de aprobar recuperación operativa. No añadir limpiezas para superar100 entradas.

Web Locks serializa este diario de restituciones entre pestañas compatibles; no certifica serialización global de todas las operaciones ni aislamiento del servidor por sí solo. Los permisos/JWT/transacciones/idempotencia del backend siguen siendo obligatorios. Los hashes locales detectan discrepancias pero no convierten almacenamiento controlado por el cliente en evidencia externa confiable.

Falta cierre explícito con evidencia de no aplicación para una intención incierta que no tenga recibo.404 no permite asegurar que nunca se confirmará; no se ofrece reset/borrado para eludirlo. Falta archivo/exportación/recuperación independiente del nuevo diario, validación manual visual/dispositivos físicos, cobertura contextual restante de INGRESO/GASTO/CORRECCION/ANULACION V81 y compatibilidad de lectores/configuración de producción.

#407/custodio y anclas independientes reales, copias externas/retención/accesos/llaves/RPO-RTO, roles/índices productivos, migración/carga/compatibilidad/auditoría independiente y dos moderadas dev siguen pendientes. No hay certificación externa ni garantía de pérdida imposible. --enforce conserva exit1. Sin merge a feature, Render/main/Empresarial/Blushéa, datos reales ni costos.

Siguiente: confirmar CI propia del checkpoint; cierre no aplicado auditable y archivo/copia cifrada recuperable del diario nuevo, cobertura contextual V81 restante y aceptación visual/dispositivos. Luego ciclos de cuentas/recibos/migración/carga/matriz. Tarea activa.
