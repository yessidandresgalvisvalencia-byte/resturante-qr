# R482 — ensayo real de lectura de préstamos preparado para CI

2027-01-01, Colombia. Fuente 46114fd81de1fe4624429a0931e26bd8e3c7f12d; base feature/finanzas-personales 1bc33d8518ef7f3d319f98126cbc87540a47fba4. PR389 abierto/sin merge, #407 abierto actualizado2026-10-21. Revisados checkpoint R477 y plan R481 del PR; no AGENTS.md adicional encontrado. No modificar main, Empresarial o Blushéa.

## Alcance y aceptación

Agregar un ensayo en persistenciaLedgerV81.integration.test.js, ya ejecutado por mongo-integration-v81. Usa las mismas guardas de URI/host/base/confirmación existentes. Extrae exactamente una expresión Prestamo.find(loanFilter)...lean() de routes.js y la ejecuta contra el modelo real: no sustituye la consulta por otra copia. Inserta60 fuentes propias y4 ajenas con identidades nuevas, fechas económicas y de creación distintas y empates. Compara prefijos21/41/60 contra oráculo, verifica maxTimeMS5000, ausencia de fuentes ajenas, explain executionStats exitoso con41 retornos y estadísticas enteras no negativas. Foto antes/después exige conservar las64 fuentes.

Registra índices actuales y métricas sintéticas sin crear índice candidato ni imponer umbral artificial de velocidad. No hay limpieza añadida: fuentes sintéticas permanecen en la base local efímera del job. Sin escritura a producción. MongoDB local/Docker ausentes; la CI ya prepara MongoDB7 aislado, Node20 y adaptación Mongoose existente. No cambiar workflow, dependencias, presupuestos o gates.

## Validación y límites

Sintaxis y diff deben verificarse antes de publicación. Pruebas sin URI se omiten explícitamente: no acreditan ejecución MongoDB. CI del SHA publicado y resultado FP_HISTORIAL_PRESTAMOS_EXPLAIN deben observarse después y registrarse en PR389. Este checkpoint deja el ensayo preparado, no certifica bloque completo hasta ejecución real aprobada. No demuestra timeout físico, deadline HTTP total, snapshot global entre fuentes, latencia productiva o necesidad de índice.

## Continuidad

Siguiente: leer CI exacta y métricas del ensayo, corregir fallos sin relajar aserciones. Sólo después comparar índice candidato dentro de ensayo aislado si los datos lo justifican. Timeout físico sigue pendiente con caso reproducible específico. Conservar checkpoint R477 como aceptación del comportamiento de lectura existente.

Persisten #407: custodio independiente real y recibos; roles/índices/validadores y separación de credenciales productivos; respaldo independiente completo con retención/acceso/restauración aislada autorizada y RPO/RTO; dispositivos/interfaz; compatibilidad; Render/workspace confirmado. Sin integración a feature ni Render hasta completar todos los criterios. Sin gasto ni manipulación de datos reales.
