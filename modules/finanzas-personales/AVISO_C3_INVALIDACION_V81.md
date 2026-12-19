# Aviso de bloqueo C3 ante invalidación del panel — r303

18-dic-2026 Colombia. Solo Finanzas Personales. Entrada74514e831847dd036886fc9f01b79ca7d89bc206/árbolec8940352012abd39863b2f14b569b07e419e1e9, basefeature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e, PR389 abierto/sin fusionar. CI de entrada50429366186 success4/4. #407 issue abierto/cuatro comentarios, sin nueva evidencia independiente. Instrucciones suministradas, continuidad, matriz y pendientes revisados; sin AGENTS.md físico encontrado en proyecto. Gasto inteligente ya exige ingreso futuro verificable, conciliación y obligaciones confirmadas: no repetir cambios.

## Problema reproducido y alcance

r302 registró timeout esperando el aviso C3 de operaciones pendientes, seguido por presupuesto global. Se encontró una carrera concreta en código real: `ask.onsubmit` muestra el bloqueo y no consulta asesoría; una finalización posterior de `load`, aviso remoto o invalidación explícita llama `invalidarAutorizacionDisponible` y reemplazaba ese aviso por No actualizado, aunque el control seguía bloqueado. Esto no autorizaba gasto ni cambiaba caja, pero ocultaba el motivo de bloqueo y podía hacer que la espera del ensayo agotara30s.

Dos regresiones determinísticas fallaron antes del cambio: carga real iniciada antes de preguntar y finalizada después, e invalidación repetida tras pregunta bloqueada. Antes33tests:31aprobadas/2fallos/0omitidas (526.531327ms), con mensaje observado No actualizado en ambos fallos. Esta reproducción identifica una causa posible concreta; no demuestra que explique exclusivamente cada timeout histórico ni la variación del presupuesto global.

Corrección: invalidar siempre cancela respuestas anteriores mediante la revisión y retira recomendaciones/importes previos. El texto C3 se deriva del control actual: si hay sesión visible y operaciones pendientes/sin verificar, mantiene el aviso genérico de bloqueo. Sin bloqueo vigente muestra No actualizado; no conserva consejos antiguos ni mensajes de otra cuenta. Fallo al leer el control con sesión visible conserva advertencia, sin autorizar consulta. No escribe almacenamiento, consulta red, resuelve pendientes ni cambia dinero. Caché del JavaScript principal actualizada, componentes r302 compatibles sin cambio.

## Criterios de aceptación

| Criterio | Evidencia requerida |
| --- | --- |
| Carrera reproducida antes | Dos pruebas fallan en versión de entrada con código real extraído |
| Carga tardía bloqueada | `load` real después de pregunta conserva aviso, Disponible Hoy retirado, cero consultas C3 y storage literal |
| Invalidación repetida | Tres invalidaciones mantienen bloqueo y no recrean asesoría |
| Estado actual | Cambio de propietario y confirmación posterior propia retiran aviso viejo; no alteran historial |
| Asesoría normal/obsoleta | Regresiones previas de consulta normal, sesión, revisión y respuesta tardía siguen pasando |
| Integración | Chromium contra HTTP/JWT/Mongo pulsa Actualizar y espera aria-busy=false después del bloqueo: aviso visible,0POST/consulta y solicitud original literal |
| Gates | CI de SHA exacto, sin cambios de timeout/concurrencia/cuotas ni omitir casos; --enforce sigue cerrado por #407 |

Bloque único: cuatro casos nuevos en archivo existente; ampliación del escenario backend existente, sin contarlo como otro caso TAP. Dirigido inicial59/59 (475.590517ms), dirigido final y CI exacta se completan en checkpoint. Suite amplia local iniciada antes del cuarto caso nuevo; no confundir su conteo con CI final. Sin nuevas dependencias ni cambios de workflow/backend financiero.

## Límites y siguiente paso

No se declara curada toda intermitencia ni reducción causal de tiempos/SLO. Presupuestos de Mongo180000ms y backend120000ms, concurrencia2, cuotas y gates permanecen. Capturar evidencia específica de respuesta/vigencia si reaparece otro fallo, sin registrar tokens, IP ni datos reales. Continuar con conservación/reanudación explícita del catálogo importado en ámbito separado, sin sobrescribir fuentes activas; cuota nativa100 pendiente.

#407 sigue pendiente: custodio real/anclas/backups independientes-retención-acceso-claves separados/restauración aislada/RPO-RTO y roles/índices/validadores de producción, migración, compatibilidad y dispositivos reales. Último npm0alertas producción/2moderadas desarrollo pendientes de nueva CI. Sin auditoría externa inventada, garantías absolutas ni métricas productivas. Metadatos dirty de GitHub sin causa demostrada: no forzar merge/rebase. Sin merge/Render/main/Empresarial/Blushéa, datos reales, borrados/restauraciones productivas ni costos nuevos. Tarea activa.

Suite local inicial3943:3932aprobadas/9omitidas/2fallos (137116.068194ms): dos contratos de huella histórica del ensayo browser señalaban la adición de la regresión. Se actualizan longitud/SHA256/Git-blob al escenario ampliado y se añade comprobación inversa exacta: quitar únicamente el bloque nuevo debe reproducir los273505bytes/SHA256 anteriores. No se cambió normalizador ni se retiró aserción previa, timeout o gate. Nuevo test de preservación hace cinco casos nuevos totales (cuatro comportamiento y uno evidencia).

CI de4aae762 aprobó suite3936/9omitidas y siete jobs V81, pero backend falló31/33 (dos fallos,0cancelaciones,105365.614793ms): el nuevo ensayo llamó función privada no exportada (ReferenceError) y el gate de cobertura rechazó el caso incompleto. Se corrige el fixture usando botón Actualizar real y espera de fin de carga, sin exponer API interna ni modificar código de producto/gates/tiempos. Contratos de huella e inversa exacta se actualizan al mismo bloque corregido.
