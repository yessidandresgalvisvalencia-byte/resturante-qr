# Recuperación de cuotas y recurrencias — r232

10 de diciembre de 2026, Colombia. Un bloque seleccionado: ampliar la muestra completa de respaldo aislado con cuotas con caja, pagos históricos y pagos parciales recurrentes. Solo ensayos sintéticos de Finanzas Personales; aplicación, workflows, gates y otros productos intactos.

## Resultado verificado

Fuente `cd648fd28a97a6dcf99dfd005b5c6c43461d6aba`, árbol `cf8537092458686a98e7f7700767d12e1be339cd`. CI48596807243 y48596807262:12/12 jobs aprobados en primer intento. Mongo111/111 y navegador/backend33/33,0 omisiones/fallos (navegador93773ms). Módulo remoto2430/9 omitidas, núcleo85 y contratos61 aprobados.

Muestra:68 colecciones,77 documentos,5 propietarios,6 cuentas,9 compensaciones. BSON completo y proyecciones de cuotas/recurrencia coinciden en archivo y copia restaurada; suma36866minor. Captura83ms, restauración1008ms, edad1079ms, archivo129962bytes. Son métricas sintéticas de CI; custodiaIndependiente=false y rpoProduccion=false. Un bloque completo en este alcance, aceptación global=false. Detalle trazable en [evidencia r232](evidencias/RECUPERACION_CUOTAS_R232.json).

## Entrada y plan

PR #389 abierto/no fusionado, HEAD real 7d14a4c7743fced783360a0c8bd48bb8c270465f, árbol e24561b43f9a08e705474f9d11dab1491dea2a4a. Base feature/finanzas-personales en 652126a03f19fbec3c529cad1e84bff11cd3699e; integración integration/fp-hormiga-clasificacion-credito-v81. #407 es issue abierto: cuerpo y cuatro comentarios revisados, sin nueva evidencia independiente. CI de entrada48587057909 aprobado. Instrucciones, README raíz/módulo, matriz y checkpoint r231 revisados; sin AGENTS.md local.

Plan: sembrar mediante servicios reales en la base efímera autorizada existente; verificar originales, cadenas y proyecciones tanto en archivo descifrado como en destino restaurado. Publicar con lease sobre HEAD observado y comprobar CI por SHA. El índice local representa el árbol remoto; no se usa su HEAD antiguo para publicar.

## Criterios del bloque

| Caso | Aceptación exigida |
| --- | --- |
| Cuota con caja | Compra1001minor en3 cuotas; pagar334, anular y restaurar deja saldo de cuenta9666, compromiso667 y una cuota pagada vinculada al original. |
| Cuota histórica | Mismo ciclo con HISTORICO deja cuenta10000 y delta de restauración0; no inventa salida de caja. |
| Recurrencia | Ingreso1000, origen legado sin impacto de caja100, pagos60+40; anular60 baja reserva a40 y restaurar vuelve a100 con saldo900. |
| Fuentes e idempotencia | Original de cuota BSON idéntico; restauración ajena rechazada404; reintentos no duplican caja, pagos, eventos ni Outbox. El cerrojo de cuota solo incrementa revisionCompatibilidad exactamente1; resto íntegro. |
| Respaldo completo | Todo el catálogo y BSON se comparan antes/después; cinco propietarios, seis cuentas, nueve compensaciones, suma exacta BigInt36866minor. Cadena de cada nuevo propietario y cursor coinciden. |
| Fallos y cuarentena | Mantener rechazos de archivo incompleto/corrupto, capacidad y destino ocupado; sin poda, aumento de límites, activación de identidad/Outbox ni operaciones sobre datos reales. |

## Evidencia y límites

Sintaxis y seis pruebas dirigidas aprobadas; módulo2430 aprobadas/9 omitidas/0 fallos (26661ms), ci:personal349 aprobadas/4 omitidas/0 fallos (1788ms). CI exacta se consigna en evidencia versionada al terminar. Mongo físico se ejecuta únicamente en el job efímero autenticado existente, no se inicia localmente. No se reduce cobertura ni se cambian tiempos/gates.

Esta muestra no acredita todos los históricos, inversiones/activos, migraciones completas, dispositivos/carga o compatibilidad productiva. Continúan pendientes #407/custodio independiente real, roles e índices productivos, respaldo externo durable con retención/acceso/llaves independientes y RPO/RTO medidos, y dos moderadas dev. No hay certificación externa ni recuperación garantizada. Sin merge ni Render.

Siguiente: confirmar CI exacta y métricas; ampliar flujos/históricos aún ausentes, resolver moderadas dev y completar evidencia externa de #407. Mantener tarea activa y gates. Integración/despliegue final solo con todos los criterios aprobados.
