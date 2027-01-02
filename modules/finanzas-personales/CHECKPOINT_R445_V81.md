# Checkpoint R445 — cobertura de escritores protegidos
Fecha: 30 de diciembre de 2026 (Colombia).

## Estado verificado antes de editar
- PR #389 abierto, sin fusionar: `integration/fp-hormiga-clasificacion-credito-v81` hacia `feature/finanzas-personales`.
- HEAD fuente: `0d45299c9b35f1188fd376dbfcb063a6be9b8c69`; base: `1bc33d8518ef7f3d319f98126cbc87540a47fba4`.
- CI fuente: V81 push 52783400271 y PR 52783410124 aprobados (8 jobs cada uno); Seguridad 52783399849/52783410186 y Gate 52783410097 aprobados. Suite fuente: 5142 aprobadas, cero fallos, nueve omitidas.
- #407 permanece abierto, sin nueva evidencia externa. Revisados instrucciones del usuario, checkpoint R444, aceptación R443, modelos, política de privilegios, respaldo y auditor. El árbol clonado no contiene AGENTS.md.
- Esta ejecución completa un bloque; no cuenta cada archivo o commit como bloque.

## Problema y resultado
La política de privilegios protege 31 colecciones, pero el auditor sólo incluía 26. Quedaban fuera recibos de revisión de trabajo, resoluciones de retiro de deuda, transferencias directas, cierres de transferencia y cierres de ciclo de tarjeta. Los cinco modelos ya tienen controles append-only y uso real en servicios; no se añade una política de base de datos nueva.

El catálogo estático ahora incluye los 31 pares modelo/colección. Una prueba contrasta el conjunto completo con la política de privilegios y comprueba su inclusión en el respaldo. Una incorporación futura a privilegios sin cobertura del auditor hará fallar esa prueba. También se verifica la metadata real de los 31 modelos, sin conexión MongoDB.

Sonda de regresión sobre código sintético, sin ejecutar sus escrituras: con catálogo del HEAD fuente, cada uno de los cinco modelos devuelve cero candidatos; con el nuevo devuelve dos (alias deleteMany y colección nativa updateOne en líneas distintas). El árbol real devuelve cero patrones detectados. Esto no prueba ausencia de otras escrituras ni permisos efectivos en producción.

## Criterios y evidencia
| Criterio del bloque | Resultado |
| --- | --- |
| Cinco omisiones identificadas contra política existente | Confirmadas; cinco sondas antes 0 / después 2 |
| Conservar los 26 pares previos | Cumplido; catálogo ampliado a 31 |
| Correspondencia exacta auditor/política | Aprobada, con unicidad |
| Colecciones protegidas incluidas en respaldo | Aprobada; no se crea ni restaura una copia |
| Metadata Mongoose coincide con catálogo | 31 pares; conexiones permanecen desconectadas |
| Mutaciones vía alias CJS, ESM y colección nativa | Detectadas; lecturas y prefijos ajenos conservan cero candidatos |
| Regresiones, recorrido CJS y bloqueo de liberación | 21 pruebas aprobadas; cero fallos u omisiones |
| --enforce sigue bloqueando | Exit 1, sin cambios del gate |

Comando local: `npm exec --yes --package=node@20 -- node --test test/finanzas-personales/auditoriaColeccionesNativasPersonal.test.js test/finanzas-personales/auditoriaFormatosLedgerPersonal.test.js test/gruk/ledger-personal-mutabilidad-auditoria.test.js`.
Node 20.20.2; 21/21, duración 504.261638 ms. La matriz 31 × 11 métodos contiene 341 aserciones internas dentro de una prueba, no 341 tests independientes. Dos pruebas nuevas, las 19 previas conservadas con el tamaño del catálogo actualizado. Instalación aislada de 242 paquetes con scripts deshabilitados, terminada antes de las pruebas. El primer intento de instalación falló por ruta local npm inexistente; corregida la ruta, instalación final exitosa. Diff y auditor sin errores; no cambian lock ni dependencias.

## Límites y bloqueos globales
El auditor sigue siendo una búsqueda de patrones, no un análisis completo de flujo. No cubre todas las variables, accesos calculados, alias indirectos o drivers. Los 31 modelos corresponden a la política existente; no representan todas las colecciones mutables de la aplicación. La prueba de correspondencia no conecta con MongoDB ni acredita sus roles.

Siguen pendientes los criterios globales de ESTADO_ACEPTACION_R443.json: custodio independiente real y recibos externos verificables; roles efectivos app/admin e índices/validadores; copia completa independiente durable con retención, accesos y claves separados; restauración aislada autorizada con RPO/RTO; aceptación de dispositivos/interfaz; compatibilidad compartida completa; avisos de desarrollo pendientes; operación Render. CI sintético no sustituye esas pruebas. No se declara certificación externa, inmutabilidad total ni recuperación garantizada.

## Publicación y reanudación
Publicar únicamente catálogo, prueba, este checkpoint e informe JSON sobre el padre fuente remoto, con expected_sha y force:false. Cotejar archivos y verificar CI del SHA publicado. El SHA definitivo y enlaces de CI quedan en el pie R445 del PR #389 y deberán conservarse en el próximo checkpoint; no se inventa aquí un SHA que aún no existe.

Siguiente: revisar los flujos financieros pendientes y su aceptación en la aplicación, priorizando recuperación accesible al propietario y condiciones de compra ante datos incompletos. Consultar primero lo ya implementado para no repetir trabajo. Mantener #407 abierto hasta obtener evidencia operativa real.

Sin merge a feature/main, cambios de Empresarial o Blushéa, despliegue Render, escritura sobre datos reales, migraciones, borrados, restauraciones destructivas o costos nuevos. La tarea permanece activa; la continuidad depende de las ejecuciones disponibles.
