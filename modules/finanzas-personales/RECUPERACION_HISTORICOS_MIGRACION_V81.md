# Migración y recuperación de históricos — r234

10 de diciembre de 2026, Colombia. Un bloque funcional: rechazar fechas futuras en migración de movimientos y ampliar recuperación aislada a históricos aceptados/rechazados preservando originales. Solo Finanzas Personales; no migración productiva, borrados, cambios de gates, merge o Render.

## Resultado verificado

Fuente `d4530c63cf25f0795a2bbd55244e744935edac33`, árbol `e59cf3c60c5a44658f975f270041d02bfee6cbc8`. CI48620023913 y48620023833:12/12 jobs aprobados en primer intento. Mongo111/111, navegador/backend33/33 y aislado5/5, sin omisiones/fallos; módulo remoto2431/9 omitidas, núcleo85 y contratos61 aprobados.

Respaldo68 colecciones/99 documentos/8 propietarios, BSON completo intacto. Dos históricos válidos importados y conciliados; segundo lote (una fuente válida y otra futura) rechazado entero, ambas fuentes conservadas sin importación parcial. Caja previa36866minor intacta; neto importado150minor NO acredita caja. Captura90ms, restauración1019ms, edad1093ms, archivo156550bytes; solo ensayo sintético, custodiaIndependiente=false/rpoProduccion=false. Navegador/backend94461ms. Un bloque completo en su alcance; aceptación global=false. [Evidencia estructurada](evidencias/RECUPERACION_HISTORICOS_R234.json).

## Entrada y plan

HEAD real #389:7dfd7e329d3607b593b1161d05e035c0e66bd699; árbol d4e0a1f1b4eab46e63b93d689f189b60e6ab56be coincide con índice local. Base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e; integración integration/fp-hormiga-clasificacion-credito-v81. PR abierto/no fusionado; #407 issue abierto/cuerpo y cuatro comentarios revisados, sin evidencia independiente nueva. CI entrada48609093952 success. Releídos instrucciones, README raíz/módulo, matriz/checkpoint, migradores y ensayos. Sin AGENTS.md local; HEAD antiguo local no se usa para publicar.

Hallazgo: preparar() de migracionLedgerPersonal validaba tipo Date y finitud, pero aceptaba futuro. Se añade rechazo422 antes de insertar asientos; no se cambia fecha, importe, HMAC, versión de migración ni asientos previos. preparar se exporta como cálculo puro auditable. Un histórico futuro ya importado no se reescribe: requiere revisión explícita, fuera de este cambio.

Plan: pruebas normales/fallos; semilla en base efímera autorizada existente con dos propietarios adicionales, uno migrable y otro con fecha futura. Verificar transacción fallida sin efectos, reintento sin duplicados, BSON completo de archivo y copia restaurada y conciliación C2 real. Publicación con lease y CI por SHA; conservar evidencia y siguiente paso.

## Aceptación

| Caso | Criterio |
| --- | --- |
| Fecha | Histórica válida conserva fecha/importe/HMAC. Futura, inválida o no Date rechaza422 sin mutar fuente. |
| Importación positiva | Originales ingreso250/gasto100minor; reconciliar antes informa ERROR sin asientos. Migrar crea exactamente dos asientos y un reporte RECONCILIADA/diferencia0. No acredita caja ni completitud histórica. |
| Fallo atómico | Otro propietario con fuente válida20 y gasto futuro10 conserva ambas fuentes y no crea asientos, reporte ni cursor tras rechazo. No se borra el futuro para aparentar éxito. |
| Reintento | Repetir migración mantiene BSON de fuentes/asientos idéntico. Solo cerrojo mutable incrementa revisión exactamente1 y reporte de conciliación puede renovar metadatos; no es evento financiero. |
| Recuperación | Verificar TODO el BSON/catálogo, originales de ambos propietarios, reporte contra C2 y ausencia de efectos fallidos en archivo y copia. Ocho identidades; seis cuentas siguen sumando36866minor. Sin cuenta/Outbox/compensaciones de estos dos propietarios. |
| Seguridad | Misma base efímera autenticada y roles existentes; cuarentena, negativos de corrupción/capacidad/destino ocupado intactos. No se ejecutan operaciones sobre producción. |

## Pruebas, límites y siguiente paso

Once dirigidas, sintaxis y diff-check aprobados. Suite local2431 aprobadas/9 omitidas/0 fallos (26741ms); ci:personal349 aprobadas/4 omitidas/0 fallos (1771ms). CI física y métricas se consignan al finalizar. Mongo local no se inicia; prueba física solo en job efímero autenticado existente. No cambia workflows, dependencias ni gates.

No cubre todos los históricos ni corrige importaciones antiguas discrepantes; tampoco prueba custodia externa, retención/acceso/llaves independientes, RPO/RTO productivos, roles/índices productivos o dispositivos/carga/compatibilidad. #407 y dos moderadas dev pendientes. Una conciliación de campos importados no convierte neto histórico en saldo disponible. Sin garantías absolutas ni certificación externa.

Siguiente: verificar SHA y métricas; revisar migración patrimonial y escenarios históricos no representados, resolver moderadas dev y completar evidencia externa de #407. Mantener tarea activa y gates; integración/despliegue final solo con aceptación global.
