# R447 — autorización explícita de imputaciones
30-dic-2026 Colombia. Fuente remota verificada4727909fa6bdd1908cbaf13a9524352fd1fc6524;PR389abierto,sin fusionar,integration/fp-hormiga-clasificacion-credito-v81→feature/finanzas-personales;base1bc33d8518ef7f3d319f98126cbc87540a47fba4.#407abierto.
Revisadas instrucciones del usuario,checkpointR446,criterios ESTADO_ACEPTACION_R443.json,rutas,handlers yfixtures de auditoría. No AGENTS.md en árbol. CI fuente verde:V81push52807742805/PR52807752753,Seguridad52807742763/52807752756,Gate52807752792;8jobsV81 por evento,5145pass/0fail/9skip. Caso37autenticado restauración aprobado tras corregir fixture de R446. No extrapolar a nuevoSHA.

## Un bloque completo
imputacionPagoPersonal.handler usaba APLICAR como fallback para cualquier modo desconocido. Ahora sólo CONSULTAR,RECIBO,APLICAR exactos; otros valores producen TypeError al construir el handler. Rutas productivas ya usan esos valores; no se afirma ataque remoto ni escritura indebida observada.

En APLICAR, X-GRUK-Resolver-Imputacion sólo admite ausencia o string1. Antes valores inválidos se ignoraban y continuaba la aplicación ordinaria; ahora422antes de llamar al servicio. Ausencia conserva operación ordinaria,1solicita cierre explícito. Consultas y recibos no leen esa cabecera ni escriben. Configuración inválida impide montar el handler deliberadamente; cabecera inválida impide aplicar la solicitud.

## Aceptación y evidencia
- Matriz de modos ausentes,nulos,mal escritos ytipos ajenos rechazada sin llamadas.
- CONSULTAR y RECIBO invocan lectores respectivos, sin pedir cabecera ni llamar al escritor.
- Cabeceras undefined/1 conservan operación/cierre;0,true,vacía,numérica,array devuelven422sin aplicar.
- JWT propietario,clave,cache privado,contexto servidor,confirmaciones yreplay preservados por regresiones.
- Node20.20.2:10/10,0fallos/omitidas/canceladas,473.595446ms;2nuevas y8previas. Valores de matrices son aserciones internas,no tests adicionales.
Comando:npm exec --yes --package=node@20 -- node --test test/finanzas-personales/imputacionPago.handler.test.js test/finanzas-personales/contextoImputacionPersonal.test.js
Diff correcto. Fixtures autenticados existentes envían sólo cabecera1/ausencia y usan rutas reales; no repetir error de modo del fixtureR446. No cambios al tratamiento financiero APLICAR.

## Publicación y límites
Publicar sólo handler,test,checkpoint sobre árbol/padre remoto,expected_sha yforce:false;comprobar resultados ydetener publicación si un paso falla. SHA definitivo/cotejo/CI en pieR447delPR;conservarlos en próximo checkpoint. No inventar SHA antes de crearlo. Plan ycriterios permanecen versionados.

Pruebas locales usan fixtures,no acreditan Mongo productivo. Siguen pendientes custodio independiente real,roles app/admin efectivos,índices/validadores,backup completo durable independiente/retención/accesos/llaves/restauración aislada autorizada/RPO-RTO,aceptación interfaz/dispositivos,compatibilidad compartida completa yoperación Render. No certificación externa ni recuperación garantizada.#407sigue abierto.

Siguiente:revisar capturaCopilotPersonal.handler yotros selectores/confirmaciones de operaciones con criterio cerrado ypruebas de rutas reales,priorizando defectos demostrables. No repetir compras ni cambios ya cerrados. Sin merge feature/main,Empresarial/Blushéa,Render,datos reales,borrados/restauraciones destructivas,costos nuevos. Tarea activa.
