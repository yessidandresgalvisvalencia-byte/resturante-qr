# R477 — presupuesto de lectura y fallo seguro de historial

2026-12-31. Fuente8e306dd99d6b1219af186e8a192566b5b499f8bd, base feature/finanzas-personales1bc33d8518ef7f3d319f98126cbc87540a47fba4 verificadas. PR389 abierto/sin merge; #407 abierto actualizado2026-10-21 sin evidencia externa nueva. Instrucciones/checkpoint R476 leídos; sin AGENTS.md adicional. Cinco CI fuente success:53057466143,53057466722,53057474111,53057474139,53057474130; HTTP PR aprobado tras único reintento por cancelación sin causa determinada, no ocultada.

## Selección y bloque

R476 dejó medición/indexación aislada pendiente. En este entorno command -v mongod y command -v docker no encontraron ejecutables; no se abrió base ni se usaron credenciales productivas. El esquema de préstamos contiene índices de usuario/dirección/estado y legacyCreditoId, pero no se ejecutó explain ni benchmark; no se afirma plan, latencia ni mejora medida. Ese trabajo sigue pendiente.

Revisión independiente encontró dos condiciones verificables de fallo: consulta de préstamos del historial sin maxTimeMS y catch de ruta registrando error completo del driver. Se agrega maxTimeMS(5000) sólo a esa consulta y log fijo [HISTORIAL_PERSONAL_BUSCAR]/LECTURA_NO_CONFIRMADA. Respuesta500 genérica existente se conserva; no se devuelve página parcial ni se reconsulta cuando falla una fuente. Sin cambio a orden, prefijos, autorización, saldos, fuente original, índices o formato API.

maxTimeMS es opción de ejecución del servidor enviada por Mongoose: no se declara deadline total de5s de HTTP/red ni cancelación cooperativa global de ambas fuentes. Tests prueban transmisión de opción y manejo de rechazo simulado, no un timeout físico MongoDB ni tiempos reales del proveedor. No modificar gates de120/180s de CI para atribuir preparación.

## Aceptación y evidencia

Dos pruebas de ruta real con Joi/modelo controlado: consulta normal envía5000 y mantiene página; driver code50 con marcador sensible en mensaje/causa produce500 sin ítems parciales, un solo intento y un único log fijo sin error original. Fuente0/2 aprobadas,2 fallos esperados,126.972292ms. Corregidas y suites historial/UI22/22,0 fallos/cancelaciones/omisiones,390.036403ms,Node20.20.2. Los adaptadores de pruebas anteriores añaden maxTimeMS y exigen exactamente5000; no se retira aserción. Delta completo routes cotejado contra SHA remoto: sólo opción de consulta y log seguro. git diff --check aprobado. Suite completa iniciada; resultados/CI posteriores en PR389 sin heredar verde. Publicar cinco archivos por lease y cotejar blobs.

## Continuidad y límites

Próximo: ejecutar explain/mediciones en MongoDB aislado cuando exista entorno autorizado y verificar timeout real conservando fuente, sin contratar servicios. No crear índice ni asumir rendimiento de producción sin evidencia. Revisar también timeout global como contrato separado antes de afirmarlo. Cota por fuente y prefijos de R476 permanecen.

Seis bloqueos reales #407: custodio independiente/recibos, roles/índices/validadores y credenciales productivos separados, copia independiente completa con retención/acceso/restauración aislada autorizada RPO/RTO, interfaz/dispositivos, compatibilidad y operación Render. Workspace confirmado sigue requerido. Sin merge a feature, Render, main/Empresarial/Blushéa, datos reales, restauraciones destructivas, gastos o gates relajados. Reanudar desde este checkpoint versionado.
