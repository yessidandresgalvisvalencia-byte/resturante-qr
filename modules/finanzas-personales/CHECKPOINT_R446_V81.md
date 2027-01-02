# R446 — selección explícita de recuperación de pagos
30 de diciembre de 2026, Colombia.

## Fuente y revisión
PR389 abierto, sin fusionar, integración integration/fp-hormiga-clasificacion-credito-v81 hacia feature/finanzas-personales. HEAD remoto verificado 33b075aebeb7fe74e9d576ea7eb326086a96e61c; base 1bc33d8518ef7f3d319f98126cbc87540a47fba4. Instrucciones del usuario, checkpoint R445, aceptación R443, servicios de restauración, handlers, rutas y regresiones revisados. No AGENTS.md en árbol local.
CI fuente exacta: push V81 52794911538 y PR52794928289 success,8/8; Seguridad52794911542/52794928323 y Gate52794928340 success. Principal5144 aprobadas/0fallos/9omitidas. R445 recuperó cancelación de instalación WebKit reintentando sólo el job; reintento163425401414 Chromium18/WebKit13 aprobado. No extrapolar esta CI al nuevo commit.
#407 continúa abierto, sin evidencia externa nueva.

## Bloque completo
El factory crearHandler trataba cualquier modo no reconocido como RESTAURAR. Una configuración interna equivocada podía seleccionar la rama de escritura. Las rutas actuales ya usan RECIBO, CONSULTAR y RESTAURAR: no se afirma un ataque remoto demostrado ni una restauración indebida observada.

Ahora sólo se admiten esos tres valores exactos. El resto produce TypeError al construir el handler, antes de recibir solicitudes o invocar servicios. No convertir una lectura mal configurada en una restauración. La configuración errónea provoca fallo de arranque y exige corregirla; es un comportamiento intencional de rechazo seguro.

## Aceptación y validación
- Modos nulos, ausentes, vacíos, con errores de nombre/case y de tipos booleano/objeto/array: rechazados; cero llamadas a lectores o escritores.
- Tres modos válidos: siguen construyendo handlers.
- Regresiones de JWT propietario, consulta separada, recibo sólo lectura, confirmación de cierre y clave idempotente: aprobadas.
- Contexto de auditoría de restauración y cierre, replay, manipulación y rechazo sin escrituras: aprobados con fixtures existentes.
- Node20.20.2:16/16,0fallos/omitidas/canceladas,466.954334ms.
Comando: npm exec --yes --package=node@20 -- node --test test/finanzas-personales/restauracionCicloPago.handler.test.js test/finanzas-personales/contextoRestauracionCuotaPersonal.test.js test/finanzas-personales/contextoCierreRestauracionPersonal.test.js
Una prueba nueva con matriz de valores inválidos,15regresiones. No contar cada valor como una prueba. Diff correcto. Servicio remoto fuente cotejado con archivo original.

## Publicación, límites y continuidad
Publicar únicamente handler, su prueba y este checkpoint sobre árbol/padre remoto con expected_sha y force:false. Registrar SHA publicado, cotejo y resultados CI en pie R446 del PR389; incorporarlos al próximo checkpoint. El commit contiene esta documentación y el plan, sin depender de archivos temporales. No inventar SHA definitivo antes de crearlo.

Este bloque protege configuración del handler, no certifica toda recuperación. No cambia datos financieros, algoritmos, claves, índices ni políticas Mongo. Pruebas locales no conectan producción ni acreditan permisos reales.

Pendientes globales conservados: custodio independiente real, roles app/admin efectivos, índices/validadores, copia completa independiente durable/retención/accesos/claves separados, restauración aislada autorizada y RPO/RTO medidos, aceptación de dispositivos e interfaz, compatibilidad compartida completa y operación Render. ESTADO_ACEPTACION_R443.json sigue siendo referencia de criterios pendientes; #407 no se cierra con CI o mocks.

Siguiente: revisar otras selecciones de operaciones en flujos de recuperación y su autorización, priorizando defectos demostrables; no repetir compras ya validadas ni inventar avance. Comprobar CI del SHA exacto antes de integrar nada. Sin merge a feature/main, Empresarial/Blushéa, Render, datos reales, borrados/restauraciones destructivas ni costos nuevos. Tarea activa.

## Corrección derivada de CI
Primer SHA e3dc13a2c8dacbb14071a59e4f2dec85d2e1d5de: jobs autenticados fallaron en caso37, envíos0 en lugar de1. Logs PR163455308709/163455307913 ubican restauracionCicloPagoAutorizada.js:19. Fixture usaba modo APLICAR, mientras ruta productiva usa RESTAURAR. Se corrigen sólo selector POST y comparación del modo; tratamiento financiero APLICAR permanece intacto. Todas las aserciones financieras y respuesta perdida se conservan.
El commit intermedio4aa50801cd843be1738483907ac1b73ed76a7928 no incluyó la corrección: una comprobación local falló y la publicación no se detuvo como debía. No representa avance; se corrige en el siguiente commit, sin forzar historia ni modificar gates. Comprobar CI del SHA corregido; no declarar verde el primero.
