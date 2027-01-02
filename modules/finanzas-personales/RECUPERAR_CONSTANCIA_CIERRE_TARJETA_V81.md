# Recuperación explícita de constancias de cierre de tarjeta — r222

Corte: 5 de diciembre de2026 (Colombia). Un bloque funcional: conservar en el diario de esta pestaña una constancia de cierre verificada nuevamente con el servidor, con origen explícito y sin fabricar la fecha de una intención local perdida.

## Estado revisado y plan

HEAD real de #389 al entrar: 8f850bd747d47934cf7f71cc5181a5da6ec54e2c; árbol430dde08e54e089019c5482da129f8b87ac47c91, igual al índice local. PR abierto/no fusionado; integration/fp-hormiga-clasificacion-credito-v81 → feature/finanzas-personales; base652126a03f19fbec3c529cad1e84bff11cd3699e. #407 es issue abierto, cuerpo y cuatro comentarios revisados sin nueva evidencia independiente. Actions REST del HEAD exacto sin filtro de evento: total_count:0/workflow_runs:[]. No acredita CI verde; causa no demostrada.

Revisados README raíz/módulo, matriz vigente/r221, diario, interfaz, transporte, servicio de ciclos/cierres y fixtures. No AGENTS.md en checkout; aplican instrucciones del usuario. Fechas de próximo ingreso y condiciones estrictas de gastoInteligentePersonal ya constan implementadas en antecedentes; no se cuentan otra vez.

Plan del lote: añadir recuperación terminal con procedencia sellada; integrar acción desde historial de cierres con GET fresco y confirmación; preservar conflictos, pendientes y originales; verificar copia/importación, capacidad y fallos; documentar resultados y publicar con lease. No se necesita cambiar backend, modelos, índices, roles ni respaldoV38.

## Aceptación y evidencia

| Criterio | Resultado |
| --- | --- |
| Recuperación consentida | Desde Consultar cierres sin aplicar, Conservar constancia en esta pestaña consulta por GET la misma clave. Valida el recibo contra original y contra la constancia anunciada; luego pide confirmación. Cancelación, error,404, respuesta no ok o constancia distinta no escriben. No envía POST. |
| Procedencia y fechas | Nueva entrada terminal lleva origenRecuperacion:CIERRE_SERVIDOR incluido en sello, solicitud/referencia/acuse serializados canónicamente y huellas. creadaEn es la fecha de conservación de esta copia; fechaISO del recibo permanece intacta. UI dice Constancia de cierre recuperada del servidor y advierte que no reconstruye la fecha local perdida. |
| Vínculo estricto | validarCierre también exige que usuario/original/tipo de solicitud coincidan con el recibo financiero original. Mantiene validación exacta de cuerpo/decisión, hash de original, flags noAplicada/afectaCaja/autorizaGasto/certificaEstadoActual, secuencia, fecha y forma del cierre. |
| Idempotencia y fuentes | Repetir recuperación no duplica ni cambia fecha/literales. Si ya existe intención coincidente, confirmar conserva solicitudOriginal, referenciaOriginal, creadaEn y decisión previa; no le inventa procedencia nueva. Misma clave con fuentes/cuerpo/acuse/decisión contradictorios falla sin reemplazar. |
| Fallos seguros | Escritura rechazada, ignorada o almacenada seguida de error conserva originales y permite releer/reintentar misma clave. CAS/readback existentes comprueban raíz, instalación y sesión. Otro pendiente conserva su bloqueo; no limpia entradas para hacer espacio.100 entradas impiden agregar otra. |
| Copia recuperable | Exportación/importación cifrada existente conserva procedencia y literales. Recibo importado sigue porVerificar y bloqueado hasta GET fresco; recuperar de nuevo la misma copia no reinicia verificaciones. Forma inválida, marca/fecha alterada o marca sin recibo rechaza lectura sin reparación. |
| Sesión e interfaz | Doble clic no duplica GET activo; cambio de sesión/revisión descarta respuesta tardía antes de confirmar o escribir. Texto mediante nodos/textContent, sin interpretar motivos como HTML. Recursos HTML/diario/tarjetas/entrada coordinados20261205-recuperar-constancia-cierre-v81. |
| Conservación financiera | Ensayos comparan foto completa antes/después: cuentas, deuda, fuentes, recibos, eventos, outbox y cierres/control intactos. La recuperación no aplica/anula/restaura dinero, no habilita aplicación pública financiera ni autoriza gasto. |

## Pruebas y límites

Once pruebas nuevas en test/finanzas-personales/tarjetaRecuperarConstanciaCierre.test.js. Incluyen navegación real de componente con DOM simulado y servicios reales con transacciones Mongo simuladas, GET fresco, conservación/idempotencia, coincidencia/conflicto local, cancelación/fallo/cambio de recibo, dueño/original/tipo/flags, almacenamiento fallido/ignorado/ambiguo, otro pendiente, AES WebCrypto con importación y GET, marca alterada, sesión/doble clic y100 cierres generados por el servicio real para probar capacidad sin poda.

Dirigidas (nuevo archivo + tarjetaCierreDiarioInterfaz, tarjetaHistorialCierres, tarjetaCopiaDiarioCiclo y tarjetaDiarioCiclo):65 aprobadas,0 fallos/omitidas/cancelaciones;3399.465443ms. El primer fixture de capacidad intentó crear múltiples pendientes y fue rechazado por la guarda existente; se corrigió para poblar cierres confirmados, sin debilitar el bloqueo.

Módulo completo:2380 casos,2371 aprobados,9 omitidos,0 fallos/cancelaciones;24590.401068ms.

npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;3125.011117ms. Sintaxis de los JS modificados y git diff --check aprobados. Ejecución local Node24.22.3; compatibilidad real Node20/Render aún pendiente.

La referencia canónica procede del DTO que conserva el servidor; no afirma recuperar bytes ni fecha de un diario local desaparecido. El código del diario recibe acuses del transporte; quien lo llama fuera del flujo UI debe asegurar GET autenticado fresco. Las huellas locales son verificaciones de consistencia, no firmas contra un adversario que controle el navegador.

Clientes anteriores deben actualizar recursos juntos: pueden rechazar la forma nueva marcada; nunca retirar el campo ni recalcular originales para hacerla pasar. Diario y copia portátil siguen V1 con extensión estricta de entrada y compatibilidad de lectura con entradas anteriores sin marca. No hay migración ni reemplazo automático de originales. Máximo100 entradas/1MiB, sin poda. Esta copia de pestaña no sustituye backup independiente.

No se ejecutó navegador físico, JWT real end-to-end, Mongo autenticado ni Render. Se conserva evidencia previa de Mongo: evidencias/MONGO_ARRANQUE_LOCAL_R172.json, Operation not permitted; no se repite ni elude. Chromium/Playwright disponibles no prueban que haya cambiado el bloqueo de sockets documentado en ACEPTACION_RECUPERACION_BROWSER_V81.md; no se intenta evadirlo.

## Bloqueos de liberación y siguiente paso

Persisten #407 y evidencia independiente real de custodio/anclas/auditoría; backup independiente durable, retención, permisos/llaves y restauración aislada con RPO/RTO medidos; roles que nieguen UPDATE/DELETE del historial e índices/validadores físicos; migración histórica auditable, concurrencia/carga/seguridad/dispositivos reales y compatibilidad operativa. CI exacta no tiene ejecuciones observables. Gates intactos, sin certificación externa ni garantías absolutas.

Siguiente: releer HEAD/base/instrucciones/CI. Completar ensayo autenticado y de navegador de recuperación de constancias cuando el entorno lo permita; revisar recuperación posterior a cuarentena y compatibilidad de escritores. Resolver evidencias externas e informe final antes de aceptar globalmente, integrar a feature y desplegar. Tarea activa, continuidad sujeta a próximas ejecuciones y servicios; no se promete ejecución ininterrumpida.

## Publicación y checkpoint

Código publicado 63ef42d601181ee983c9bdb2eb9d4f065bfb0b79, árbol4c3ac97b67d80b614ba9bf3b01fc39a78cedfbff, padre8f850bd747d47934cf7f71cc5181a5da6ec54e2c. Diez rutas personales; árbol remoto igual a git write-tree local. Publicación expected_sha/force:false. Actions REST del SHA de código sin filtro de evento, 5 de diciembre de2026 a las06:00:05 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable; causa no demostrada. El checkpoint documental hijo conservará esa evidencia sin insertar su propio SHA; su identificador se obtiene del HEAD de #389. Alcance exclusivamente personal; sin merge feature/main, Empresarial/Blushéa, Render, datos reales ni costos nuevos.
