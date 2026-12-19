# Copias de referencias conservadas aparte — r304

18-dic-2026 Colombia. Solo Personal. Entrada5e200d0c2c0a9c79faedde7c11903355600ce0e7/árbol5ed58fc004b0b592b86f7f52dd14e406300dcbab; basefeature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e. PR389 abierto/sin fusionar, CI50435717361 success4/4 verificado. #407 issue abierto/cuatro comentarios históricos, sin actualización ni evidencia independiente nueva. Instrucciones suministradas, continuidad/matriz/pendientes/CI revisados, sin AGENTS.md físico en proyecto. Gasto inteligente ya exige ingreso futuro verificable, importe, conciliación y obligaciones confirmadas: no repetir ese trabajo.

## Selección y diagnóstico

El diagnóstico versionado r303 muestra6488solicitudes/120077ms en ensayo cancelado:3934GET estáticos,182GET HOME/RESUMEN/PATRIMONIO y79LOGIN. Sus sumas de duración se superponen; no identifican CPU, causa exclusiva ni una optimización segura. No se modifican tiempos180000/120000ms, concurrencia2, cuotas, casos ni gates para ocultar el presupuesto. Perfilado global continúa pendiente. Se completa un bloque independiente de protección de información: conservar/retomar/reexportar la copia importada de referencias en ámbito separado.

## Comportamiento y aceptación

`conservarCopiaReferencias(token,abierta,true)` valida dueño, paquete canónico/huella y confirmación estricta. Namespace gruk.fp.cierreBase.copiasReferencias.v1 por dueño: índice de hasta20copias/8MiB de originales (y4096bytes de índice), cada paquete máximo1MiB/100referencias/302pares del contrato r302. No enumera storage ni lee catálogo activo, control financiero, contexto de cotejo o MongoDB. Conserva únicamente metadatos y comprobantes de intentos incluidos, no preparación ni diario financiero integral.

Orden recuperable: puntero pendiente con paquete literal → original separado por huella, si falta → índice. Cada escritura verifica lectura exacta y estado estable; no borra ni hace rollback destructivo. Un puntero durable se lista incluso sin índice/original separado. Otro pendiente incompleto bloquea copias diferentes; misma copia confirmada completa lo ausente. El puntero no se borra; solo se sustituye cuando la copia anterior está indexada coherente. Originales ya conservados nunca se reescriben. Cuota antes/después/escritura ignorada conserva los parciales existentes. Mutex cooperativo del adaptador; no CAS contra otro escritor no cooperativo ni transacción MongoDB.

`retomarCopiasReferencias` valida índice/puntero/todos los paquetes y devuelve revisión propia. Rechaza datos ajenos, huellas/bytes/campos/literales/ausencias contradictorios sin reparar ni truncar. Repetición de conservación indexada no escribe. `exportarCopiaReferenciasConservada` cifra el paquete separado exacto, aunque fuentes activas difieran o no estén: nunca toma cambios activos ni reinstala fuentes. Reutiliza AES-256-GCM/PBKDF2-SHA256/600000 del adaptador establecido, sin criptografía nueva ni dependencias.

UI: abrir copia cifrada → confirmar Conservar copia abierta aparte; cancelar no escribe y exige abrir nuevamente. Retomar tras recarga muestra versiones y pendientes; seleccionar solo abre evidencia, confirmar completa el mismo pendiente. Reexportación confirmada con frase nueva opcional, frase retirada al iniciar. Doble clic, logout, limpieza, otra revisión/archivo/sesión descartan acciones/resultados antiguos. Limpiar/logout retiran solo vista y selección, no fuentes ni copias persistidas. Textos originales con textContent/pre y wrap; no HTML ejecutable. No activa C2/C3 ni registra dinero.

| Criterio | Evidencia requerida |
| --- | --- |
| Confirmación/propietario | false/null/1/string rechazan, dueño/huella/paquete/sesión inválidos sin writes |
| Preservación/idempotencia | Solo tres claves de namespace separado al primer guardado; replay sin writes; originales activos literales |
| Interrupción | Tres escrituras por antes/después/ignorada: nueve puntos de fallo incluidos en tres tests; recarga/retoma misma copia |
| Contradicciones | Índice malformado/no canónico, original ausente/adulterado, pendiente inválido: fallar cerrado sin reparar |
| Capacidad/concurrencia |20versiones Map,21rechazada sin truncar; dos conservaciones cooperativas preservadas; no cuota nativa certificada |
| Aislamiento de fuentes | Adaptador que prohíbe lecturas activas; conserva/retoma; reexporta aun con catálogo activo distinto, sin reemplazarlo |
| UI | Conservar/cancelar/replay/recarga/reexportar, pendiente explícito, callbacks viejos/logout y doble clic |
| Integración | HTTP/JWT/Mongo con datos sintéticos, BSON intacto y0HTTP financiero añadido; Chromium390/768/1440 y capturas |

21tests nuevos (16API+5UI). Dirigidos128/128 (11352.888103ms); API+UI previos51/51 antes de los dos últimos casos API, luego conjunto final completo128/128. Nueve puntos de fallo internos no cuentan como nueve casos TAP adicionales. Suite local completa3966:3957aprobadas/9omitidas/0fallos/0cancelaciones (146908.895095ms). ci:personal349aprobadas/4omitidas/0fallos (3320.988819ms). Se esperó aprobación completa antes de publicar. CI de SHA exacto se documenta en checkpoint; no afirmar aprobación pendiente. --enforce1 sigue por evidencia independiente faltante.

## Límites y siguiente

Los paquetes conservados son texto plano en sessionStorage, como las revisiones locales previas; contienen metadatos de intentos (dueño/UUID/fecha/huellas/acuse), no importes ni fuentes financieras originales completas. No se certifica cifrado en reposo del navegador ni defensa contra XSS/admin con acceso al origen. La reexportación/archivo externo sí usa cifrado autenticado; guardar archivo/frase aparte sigue siendo imprescindible. La pestaña, cuota nativa o manipulación pueden perder o impedir acceso a copias locales. No se presenta este ámbito como respaldo independiente ni recuperación garantizada.

No instala catálogo ni fuentes activas, no continúa recuperación de preparación/importes ni activa pendientes financieros. Revisión aislada conserva el pendiente de referencia como evidencia, no lo ejecuta en el catálogo actual. No se elimina ni sustituye producción con una copia; sin fuente recuperable no se inventa historial. #407/custodio real/anclas/backups independientes-retención-acceso-claves-restauración aislada-RPO/RTO/roles-índices-validadores/migración/compatibilidad/dispositivos productivos pendientes. npm último0producción/2moderadas desarrollo; confirmar en CI nueva. Metadatos dirty de GitHub sin causa demostrada: no forzar merge/rebase.

Siguiente: perfilar causalmente presupuesto global backend con evidencia por caso/HTTP; ensayar cuota nativa100 sin subir límites; definir recuperación explícita de referencias elegidas hacia ámbito activo únicamente con fuentes/estado cotejados y protección de conflictos. No está implementada ni autorizada una restauración productiva. Sin merge/Render/main/Empresarial/Blushéa, datos reales, borrados/restauraciones productivas ni costos/servicios nuevos. Tarea activa.
