# Medición del ensayo de navegador — r236

10 de diciembre de 2026, Colombia. Un bloque: observación HTTP agregada del ensayo real, con SHA del checkout y conservación de cierres/fallos, para investigar el margen de120s sin reducir cobertura ni seguridad. Solo Finanzas Personales; no cambios de aplicación, autenticación, escenarios, dependencias, workflows o gates. Sin datos reales, merge o Render.

## Entrada y diagnóstico

HEAD real de #389:92d68dde332e0b0f81b7a5d3add4559263a7ceac; árbol d9d940a167f5a8143bc2814e9c6cd7cdb0a82a81 coincide con índice local. Base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e; integración integration/fp-hormiga-clasificacion-credito-v81. PR abierto/no fusionado; #407 abierto/cuerpo y cuatro comentarios revisados sin evidencia independiente nueva. CI entrada48635709390 success. Instrucciones, README raíz/módulo, matriz/checkpoint y código/logs del ensayo revisados; sin AGENTS.md local. HEAD antiguo local no se usa para publicar.

Base comparativa: fuente421774b, run48634469173/job149466967974, navegador/backend117572.965441ms. TAP: CONTEXTO_RETIRO_DEUDA11818ms, RESTAURACION9469ms, CIERRE7467ms, CUENTA_POR_COBRAR14854ms y ARCHIVO_DIARIO_MANUAL_CAPACIDAD11709ms. Los últimos escenarios usan concurrencia2; no se cambia. No hay imágenes base64 en este job, por tanto quitarlas no resolvería su duración. Muchas autenticaciones bcrypt12 y cargas completas son candidatas a medir; no se atribuye causalidad o costo CPU sin evidencia.

## Plan y aceptación

| Criterio | Evidencia requerida |
| --- | --- |
| Observación pasiva | Listener HTTP previo al handler observa finish/close; no consume cuerpo, modifica petición/respuesta ni crea nuevas consultas. Código exclusivo de ensayo. |
| Privacidad | Solo grupos fijos de método/ruta lógica y familias de estado. No guardar URL, query, ID, cuerpos, cabeceras, contraseña, token o usuario. Rutas dinámicas agregadas. |
| Exactitud de medición | Contar inicio/fin una sola vez aunque finish y close ocurran juntos; solicitudes interrumpidas registradas como CERRADA, no éxito. Concurrencia máxima y pendientes al corte explícitos. |
| Informe | Duración monotónica, suma/max/p50/p95 por grupo, SHA real de git rev-parse HEAD, corte abortado y límites. Emitir en finally tras cierre incluso si falla el ensayo; no declara pruebas aprobadas ni producción autorizada. |
| Integración | Conservar33 casos, todas sus aserciones y autenticación real, timeout120000 y job8min. CI por SHA exacto, reporte correlacionado, métricas y resultados versionados. |
| Fallos | Rechazar capacidad/reloj/SHA inválidos; snapshots previos estables. Servidor HTTP real prueba finish/close sin alterar204; cierre sin finish no inventa200. |

Cinco dirigidas aprobadas, sintaxis/diff-check aprobados. Suite local2437 aprobadas/9 omitidas/0 fallos (25051ms); ci:personal349 aprobadas/4 omitidas/0 fallos (1576ms). CI física se consigna al finalizar. No se inicia Mongo local; se usa CI efímero autenticado existente. No se debilita bcrypt ni se reutilizan identidades para aparentar velocidad.

## Límites y siguiente paso

La suma de duraciones concurrentes no equivale al tiempo de CPU ni prueba causa; el tiempo incluye esperas del servidor. El informe no mide Mongo directamente ni atribuye rendimiento productivo. Este bloque aporta medición, no afirma que el margen haya quedado resuelto o que un CI aprobado garantice estabilidad futura.

#407/custodio y anclas independientes reales, respaldo externo durable/retención/acceso/llaves/RPO-RTO, roles/índices productivos, históricos completos/dispositivos/carga/compatibilidad y dos moderadas dev pendientes. Se mantiene --enforce. No certificación externa ni garantía absoluta.

Siguiente: usar medición real para elegir optimización demostrable sin ampliar gates; ampliar recuperación de pagos/conciliación histórica y resolver moderadas dev. Mantener tarea activa; integrar/desplegar solo con aceptación global.
