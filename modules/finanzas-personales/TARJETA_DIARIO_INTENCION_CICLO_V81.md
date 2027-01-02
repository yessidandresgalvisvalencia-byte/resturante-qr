# Diario de intención de ciclos de tarjeta — r195

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional de preparación local y recuperación del recibo, integrado con el control financiero de la aplicación. No se cuenta como anulación/restauración pública completa: conserva intención y consulta, sin enviar aplicación financiera.

## Estado inicial y decisión

PR #389 abierto/no fusionado, rama `integration/fp-hormiga-clasificacion-credito-v81`, base `feature/finanzas-personales`. HEAD real `96df20250af756d64729722739534a180743b1ad`; árbol `7c3fb6758245d0e9471889e353b76e6da37fd042`; base `652126a03f19fbec3c529cad1e84bff11cd3699e`. Índice local idéntico al árbol remoto inicial. GitHub informa mergeable:false; comprobar ambas ramas antes de una integración futura. No se presupone vigente 649ccda.

Instrucciones raíz/módulo, matriz y checkpoint r194 revisados; sin AGENTS.md encontrados en checkout/ancestros. #407 es issue abierto con cuatro comentarios consultados: no aportan cierre de permisos/persistencia/custodia reales. Actions REST del HEAD sin filtro de evento devuelve cero ejecuciones, causa no demostrada. La revisión de fechas/condiciones estrictas de gastoInteligentePersonal ya consta en antecedentes; no se repite.

Prioridad escogida: r194 descubre recibos de ciclos por original, pero faltaba conservar la intención exacta en cliente. Se implementa diario acotado, revisión de plan, consentimiento local, clave/cuerpo estable y consulta GET explícita. Sigue pendiente admisión pública junto con sus controles completos y prueba Mongo autorizada; no se abre POST financiero ni se debilita un gate.

## Criterios de aceptación del bloque

| Criterio | Resultado y evidencia |
| --- | --- |
| Intención propia explícita | Desde cada recibo original se consulta estado por GET; plan/deltas deuda/cupo/caja se verifican con BigInt y contra el original, identidad, versión y anulación vigente. Solo CALCULADO/aplicación pública deshabilitada permite conservar. Motivo8–240 y confirmación explican que no aplica cambios financieros. |
| Clave y originales conservados | Nuevo diario FP_DIARIO_CICLO_TARJETA_V1 mantiene solicitudOriginal/referenciaOriginal como textos canónicos, fecha y huellas. El cuerpo coincide con el coordinador interno y su solicitudHuella. Misma clave/cuerpo devuelve la misma entrada; otros datos con esa clave se rechazan. No reescribe originales al anexar recibo. |
| No duplicar ni descartar pendientes | Una intención sin recibo impide otra; doble clic no genera otra clave. No hay envío/reenvío ni nueva operación automática.404 no libera la intención, ni autoriza asesoría/gasto. No hay poda, TTL ni removeItem; capacidad100/1MiB falla sin limpiar. |
| Recarga y fallos seguros | Lectura vuelve a verificar originales/huellas/recibos antes de confiar en raíz cargada. Cambios externos, raíz malformada y desaparición observada bloquean; no se reparan. Fallo antes/después de escribir intención o recibo se resuelve leyendo el mismo diario. Nunca declara conservación sin releer exactamente lo escrito. |
| Recibo vinculado, recuperación idempotente | GET explícito original/tipo/clave; valida propietario, referencia/hash original, intención/motivo, tipo/fecha y deltas exactos antes de conservar. Un recibo distinto/ajeno no libera pendiente. Reconsultar el mismo no cambia root ni reaplica efectos; fuentes financieras intactas. |
| Separación de sesión y asesoría | Copia de entradas antes de await, rechazo de accesores/ciclos/fracciones, revisión de sesión/selección/destino antes de escribir/pintar. Diario pendiente/no verificable bloquea api.estadoFinanciero y asesoría; invalidación incrementa revisión existente y retira autorizaciones anteriores. GET de recuperación sigue disponible. |
| Integración visible | Controles únicos, recursos versionados y dependencia cargada antes del módulo de tarjetas. Lista de intención y recibo histórico; textContent para contenido del usuario. Limpieza de vista al cerrar/cambiar sesión conserva almacenamiento del usuario. |

Implementación: public/finanzas-personales-diario-ciclo-tarjeta.js; integración en tarjetas, HTML y aplicación personal. No se modifica modelo, colección, índice, rol, workflow ni servicio empresarial.

## Evidencia reproducible

Desde raíz del repositorio, sin datos reales:

- node --test test/finanzas-personales/tarjetaDiarioCiclo.test.js test/finanzas-personales/tarjetaHistorialCiclo.test.js test/finanzas-personales/tarjetaPrevisualizacionAnulacion.test.js test/finanzas-personales/tarjetaRecuperableFrontend.test.js test/finanzas-personales/tarjetaCopiaRecuperable.test.js —72/72 aprobadas,0 omisiones/fallos/cancelaciones;2800.2823ms.16 pruebas nuevas del diario.
- node --test test/finanzas-personales/*.test.js —2146 aprobadas,9 omitidas,0 fallos/cancelaciones;24929.107967ms.
- npm run ci:personal —349 aprobadas,4 omitidas,0 fallos/cancelaciones;3268.294097ms.
- node --check de diario/tarjetas/app/helper y git diff --check aprobados.

Incluye compra/pago, restauración con hash vigente, concordancia de huella con backend real en persistencia simulada, recibo tras aplicación interna, recarga, identidad/plan/deltas corruptos, cambios de clave/cuerpo, límite100, antes/después de escrituras, carreras de conservación y cambios de destino/sesión, GET404, rechazo de asesoría por API real extraída, sin POST desde UI y markup. El fixture de cancelación verifica consentimiento rechazado y ninguna clave generada.

Helper tarjetaControlAutorizado prepara FP_DIARIO_CICLO_TARJETA: conserva intención antes del coordinador en fixture sintético y contrasta GET de recibo Mongo con preservación de originales y cero efectos extra. Está preparado, NO ejecutado aquí. Simulador de persistencia/DOM no sustituye Mongo autorizado, dispositivos ni concurrencia física. No se alteran conteos de gates para aparentar conformidad.

## Límites y bloqueos reales

El diario usa sessionStorage por usuario en esta pestaña. Resiste recarga mientras permanezca su almacenamiento, no el cierre/pérdida de pestaña o del navegador. No se afirma durabilidad independiente ni recuperación garantizada. Una desaparición se detecta durante la instancia que ya observó esa raíz; una instancia nueva sin originales no puede demostrar su pérdida. Las huellas locales detectan contradicciones, no impiden que alguien con control de todo el navegador reescriba datos y hashes. No son cifrado, custodia independiente ni certificación externa.

La copia cifrada anterior de tarjetas NO incluye este diario: el texto de la interfaz lo distingue. Archivo/copia portable de ciclos y recuperación de intenciones no aplicadas/obsoletas siguen pendientes. No se inventa una ausencia de aplicación a partir de404 ni se borra una intención para desbloquear. Consultar un recibo histórico no acredita estado actual; el servidor vuelve a exigir contexto vigente al aplicar. Intenciones conservadas no se aplican mediante la UI de este lote.

Continúan: CI exacta sin ejecuciones; Mongo autorizado (evidencias/MONGO_ARRANQUE_LOCAL_R172.json documenta Operation not permitted, sin repetir ni eludir), concurrencia/atomicidad físicas, índices/validadores/roles que nieguen UPDATE/DELETE del historial y credenciales separadas; #407, custodio/anclas/auditoría independientes; copias independientes/retención/accesos y restauración aislada con RPO/RTO; migración histórica, seguridad/carga/dispositivos y compatibilidad operativa Node20/Render. Local aprobado no equivale a CI verde ni cierre de esos bloqueos.

## Siguiente paso recuperable

Completar archivo/copia portable del diario sin pérdida y resolución explícita/auditable de solicitudes no aplicadas u obsoletas (sin borrar originales ni convertir404 en certeza). Preparar admisión pública de aplicación/reintento con misma intención/clave, validación de recibos e integración completa; verificar además consumidores de Outbox para evitar efectos duplicados. Ejecutar fixture en Mongo autorizado y pruebas de interfaz/dispositivos, obtener CI del SHA exacto y evidencia independiente de #407 antes de aceptación final.

Sin merge a feature ni cambios en main, Empresarial, Blushéa, Render, datos reales o costos. Tarea activa; continuidad sujeta a disponibilidad de las próximas ejecuciones y servicios.

## Publicación y continuidad

Código publicado `c902fb916f0435735835835db70476413df1c6ea`, árbol `0f17765444005bcb5051ee23d4f3d86c3d444557`, hijo de `96df20250af756d64729722739534a180743b1ad`. Nueve archivos exclusivamente personales; árbol remoto idéntico al índice validado. Actualización con expected_sha y force:false, sin reescritura de historia. A las02:57:01 Colombia del4 de diciembre de2026, Actions REST del SHA publicado, sin filtro de evento, respondió total_count=0, workflow_runs=[]. No se declara CI verde ni se alteran gates. Sin merge ni Render.

Este checkpoint documental se publica como commit hijo del código anterior. Su SHA definitivo se obtiene del HEAD/historial del PR #389, evitando autorreferencia. Reanudar desde ese HEAD verificando base, #407, CI y matriz; seguir copia portable/resolución explícita de solicitudes y admisión pública completa, conservando claves/cuerpos originales. No se desactiva la tarea por estos bloqueos mientras existan bloques independientes.
