# Copia portable de preparación y cuarentena — r297

## Verificación del lote publicado — r297

**CI12/12 verde al primer intento** para fuente a72cf2b8439743b57f13557d3cd20f33969bc0f9/árbol91e8024dea5aa5b3421eba630c2531dee44cab61/padre3a02eb6ea46e2374b89c40a200093d8598a4f558: [V81 50320613010](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50320613010) y [Seguridad 50320612937](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50320612937). Ambos success. Publicación con expected_sha/force=false y árbol local/remoto idéntico. PR389 OPEN/unmerged, base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e. No merge ni Render.

Fuente inicial3a02eb6 también obtuvo12/12 (50319843709/50319843930); a72cf2b solo evita que el conteo interno de claves del paquete se confunda con contraseñas en la interfaz y vuelve a pasar la CI completa. Un bloque funcional; no se cuentan commits como bloques. Las capturas aquí corresponden únicamente a la fuente final. La suite local completa precede la aclaración de texto; la fuente final se verifica íntegra en CI.

Módulo CI3821 aprobadas/9 omitidas/0 fallos (144322.764092ms), núcleo85/85 (443.563306ms), contratos61/61 (538.095531ms), ci:personal349/4/0 (2362.990085ms).32 nuevos casos32/32 (1936.267303ms),152/152 dirigidos combinados y módulo local3821/9/0. Omisiones no son aprobaciones. npm producción0 alertas conocidas/desarrollo2 moderadas pendientes.

Mongo autorizado117/117 (157298.702308ms), backend33/33 (102672.333897ms), cero fallos/omisiones/cancelaciones. Marcador FP_RESCATE_PREPARACION_V81_HTTP_MONGO confirma JWT/recibo fuente HTTP real, AES real, una preparación, abrir0writes, otro dueño rechazado, conservar solo prefijo aislado, retoma idempotente, fuentes literales y BSON tras cierre intacto;0 GET/POST agregados por copia, adopcionActiva=false/custodiaIndependiente=false. Este es fixture sintético, no producción revalidada.

Diagnóstico Mongo218eventos/105TERMINADO/max1/sin pendientes-error-cancelados/aborto/emisión fallida; FIN157024.470048ms frente a180000 intacto. Backend70eventos/32TERMINADO/max2/sin aborto/emisión fallida, FIN102128.63306ms frente a120000 intacto. Se conserva la espera real de cuota y todos los gates. No prueba estabilidad ni mejora causal.

Chromium18/18 (106943.077533ms), anchos390/768/1440: descarga cifrada real, apertura sin escribir, cancelación sin cambios, conservación aislada, repetición idempotente, recarga y retoma, originales de2referencias/1preparación intactos,0GET/POST añadidos y sin overflow. Red interceptada separada del HTTP/JWT/Mongo; no dispositivo físico/Safari/aceptación manual.

Tres capturas finales descargadas, hashes cotejados y revisadas visualmente: muestran copia separada/no activa/no reanuda y descarga posterior. ZIP17238345152:8868728bytes/79archivos, SHA25605c93bc832374371a7e2c4e0461e84a436c37699fe04097be55a332c4c1b7921; vence2026-12-25T14:58:28Z. Copias versionadas/hashes en evidencia; retención7d/misma cuenta no son custodia independiente.

- [390px](evidencias/capturas/r297-rescate-preparacion-v81-390.png)
- [768px](evidencias/capturas/r297-rescate-preparacion-v81-768.png)
- [1440px](evidencias/capturas/r297-rescate-preparacion-v81-1440.png)

**Siguiente recuperable:** adopción explícita desde rescate aislado con dueño, confirmación, destino coherente, idempotencia y originales/readbacks; bloqueo previo y nuevos GET propios en la sesión. No sobrescribir datos nuevos ni activar por abrir/descargar. La adopción activa, otros diarios/huérfanos/MongoDB y evidencia productiva independiente siguen fuera de este bloque. #407/--enforce1/custodio/anclas/backup-retención-accesos-llaves-restauración aislada-RPO/RTO/permisos-índices-validadores/admin-app/migración/carga/compatibilidad/dispositivos/auditoría independiente pendientes. Sin merge/Render/main/Empresarial/Blushéa/datos reales/borrados/restauración productiva/costos nuevos. Tarea activa.

18 de diciembre de2026, Colombia. Solo Personal. Entrada cf239a431bf7b14194b65efe04e3b62dc61fe33d/árboldd6c1348cca996c9b39fe7454f5e9f090b338db7; PR389 OPEN/unmerged/basefeature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e. CI50310062637 success4/4. #407 sigue issue abierto/cuatro comentarios sin nueva evidencia independiente. Instrucciones suministradas/continuidad/matriz/CI revisadas; no AGENTS.md físico. Fechas/compra estricta ya cubiertas.

## Alcance implementado

Un bloque de copia y conservación aislada: exportar preparación existente con originales indexados de base, cierres, cuarentena, recibos, instalación/acuse, revisiones y constancias conocidas. La huella de lecturas C1 determina exactamente las claves incluidas, conservando strings/null originales y propietario; no enumera almacenamiento ni captura secretos, otras cuentas, otros diarios, rescates previos o registros huérfanos no indexados. V1 sin cuarentena de cierres/preparación no es una fuente válida. Tampoco exporta con pendientes activos de base o evidencia contradictoria. La variación temporal CI continúa en seguimiento; se prioriza este riesgo de pérdida porque la entrada está verde y el mayor intervalo observado incluye espera de cuota deliberada.

C1 valida cuarentena/original/recibos, planificación/instalación V2, conservación de cierres, preparaciones y revisión, más catálogo/sobres físicos aplicados. Repite la captura sobre un mapa de solo lectura y exige el mismo conjunto ordenado, sin claves adicionales/faltantes/duplicadas. Verifica fuentes y sesión antes/después de awaits. Cambios detectados fallan sin reparar ni reescribir el origen; snapshots no son CAS/ACID contra escritores no cooperativos ni defensa frente a XSS/administrador.

Cifrado existente AES-256-GCM, PBKDF2-SHA256/600000 iteraciones, sal16bytes/IV12bytes aleatorios/AAD y frase16..256caracteres; límites8MiBplano/12MiBarchivo intactos. Paquete tipado FP_PREPARACION_RESCATE_V1, máximo2000 claves de lectura y20 rescates/8MiBtotal por índice separado. No se elevan cuotas para aceptar copias grandes. No es backup completo de aplicación ni MongoDB, ni custodia independiente.

Abrir es de solo lectura. Con confirmación del propietario se conserva el paquete literal en `gruk.fp.cierreBase.rescates.v1`, separado de controles/índices activos. Retomar y reexportar tras recarga verifican de nuevo; repetición no duplica. Cuota entre original/índice conserva parcial para retomar; conflicto no se sobrescribe. No instala preparación activa, no activa cuarentena, no resuelve pendientes, no reanuda archivo ni registra dinero. **La adopción controlada de esta evidencia al estado activo queda pendiente.** El archivo cifrado/frase aparte siguen necesarios: el almacén separado también vive en sessionStorage.

La interfaz agrega Descargar preparación y cuarentena cifradas y Retomar rescates conservados aparte. Abrir/confirmar existentes reconocen el nuevo tipo y muestran su alcance. Borrado visual por logout descarta plan/frase, conservando evidencia local. La versión del script de cierres se actualiza; no cambian fórmulas, saldos ni capas de asesoría.

## Criterios y validación

| Criterio | Evidencia | Límite |
| --- | --- | --- |
| Originales y alcance | Copia exacta de huella C1; fuente/destino separados; mezcla de aplicados y cierres y archivo completo | No incluye huérfanos/otros diarios/MongoDB |
| Fallos seguros | Alteración/owner/duplicación/orden/campos faltantes, cuota/ignoradas, conflicto y cambios de fuente/sesión | No garantiza recuperación ante toda corrupción o pérdida de frase |
| Recuperación aislada | Abrir0writes, confirmar solo prefijo nuevo, recarga/retoma/reexportación/idempotencia | Adopción al estado activo pendiente |
| No duplicación financiera | Sin GET/POST añadidos por copia; no activa ni modifica caja | Recibos históricos no acreditan saldo actual |
| Integración | Chromium390/768/1440 y HTTP/JWT/Mongo amplían recorridos existentes | CI exacta aprobada; resultado y límites arriba |

32 casos nuevos; dirigidos combinados152/152 (5644.089419ms). Módulo local3830:3821 aprobadas/9 omitidas/0 fallos/0 canceladas (41457.975626ms). ci:personal353:349 aprobadas/4 omitidas/0 fallos (3316.590078ms). Omisiones no son aprobaciones. No instalaciones/inicios Mongo/Chromium locales; solo fixtures ya autorizados de CI. --enforce1 confirmado, sin reducir gates/timeouts/cuotas/esperas ni añadir servicios/dependencias/costos.

## Siguiente y bloqueos

Confirmar CI/SHA/capturas de exportación/apertura/cancelación/conservación/recarga y propietario; documentar límites. Después diseñar adopción explícita desde rescate aislado: destino coherente aislado, confirmación, dueño, originales/readbacks, bloqueo previo, revalidación/GET propios nuevos, idempotencia y preservación de cualquier dato nuevo; nunca sobrescribir o reactivar por descargar/abrir. Mantener seguimiento de márgenes CI y de espera HTTP real.

#407/custodio/anclas/backup independiente-retención-acceso-llaves-restauración aislada-RPO/RTO productivos, roles/índices/validadores/admin-app separados, migración/carga/compatibilidad/dispositivos/Safari/manual/auditoría independiente e informe final pendientes. Contexto Render previo sin workspace confirmado; salud/live/configuración actuales no revalidados. Sin merge/Render/main/Empresarial/Blushéa/datos reales/borrados/restauración productiva/costos nuevos. Tarea activa. Plan/SHA/evidencias/siguiente en evidencias/RESCATE_PREPARACION_PORTABLE_R297.json.
