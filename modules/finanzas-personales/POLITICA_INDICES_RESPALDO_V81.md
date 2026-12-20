# Política explícita de índices de respaldo — r320

## Plan y aceptación

Un bloque transversal: impedir pérdida silenciosa de opciones al normalizar índices y corregir la definición no serializable que impedía verificar el inventario del módulo. Entrada verificada el20 de diciembre de2026, Colombia: `ca8e1487e49d40b1c1c16d060f4f153f7be92e2d`, árbol `53eccc7389c967fa5a4f31b11b0a8fd69aa45f3e`; PR389 abierto hacia feature/finanzas-personales/base `652126a03f19fbec3c529cad1e84bff11cd3699e`. CI entrada50622042343 aprobado. #407 abierto/cuatro comentarios históricos, actualizado2026-10-21T00:54:19Z, sin evidencia independiente nueva. No hay AGENTS.md adicionales.

Criterios del bloque:

- Antes de normalizar los índices leídos, admitir sólo key/name/unique/sparse/partialFilterExpression/collation/hidden, más v:2 exclusivamente como metadato nativo reconocido. Opciones desconocidas, TTL (incluso cero), versiones nativas distintas, campos no enumerables, símbolos o accesores rechazan el inventario completo; nunca se descartan para aparentar equivalencia.
- Aplicar la misma política al manifiesto antes de cifrar y al leer paquetes autenticados de todas las versiones admitidas. El manifiesto canónico no incorpora v. Un paquete con opción ahora excluida se conserva y rechaza antes de conectar; no se reescribe ni se intenta corregir.
- Exigir nombre/claves válidos y booleanos reales para unique/sparse/hidden. partialFilterExpression/collation deben ser objetos JSON de datos, no vacíos en la raíz; máximo32 niveles/4096 nodos por opción. Rechazar Date/Regex/tipos BSON especializados/undefined/no finitos/-0/funciones/BigInt/ciclos/arrays con huecos o propiedades extras, cuya conversión a JSON perdería representación. Los documentos financieros originales mantienen su ruta BSON, incluyendo fechas/enteros/decimales.
- Mantener cotas/cierres de cursor y comparaciones completas de r319. Fallos genéricos sin datos privados. El error TTL previo sigue reconocible por su regresión existente. Sin recortar, borrar, reconstruir índices ni reparar fuentes.
- ActivoPatrimonial: el índice compuesto único usuarioId/legacyId contenía accidentalmente definiciones de campos Mongoose dentro de partialFilterExpression, incluidas funciones y Regex. La declaración pasa a `{legacyId:{$type:"objectId"}}`; validadores de creacionSolicitudId/creacionReciboHash y fechaValorDeclarado permanecen en el esquema del documento. No se ejecuta migración ni DDL contra una base existente.

## Evidencia

30 pruebas nuevas de política y flujos: campos admitidos/v2, ocho opciones no admitidas aun con valores inocuos, TTL, versión/booleanos inválidos, conversiones JSON, estructuras/cotas/accesores/símbolos, claves/tipos, captura/restauración/verificación, paquete previo autenticado excluido sin conexión, definición del índice legado y validadores conservados. Dirigida final102/102, cero fallos/omisiones,6109.562446ms; ci:personal349 aprobadas/4 omitidas/0 fallos,5805.550559ms. El paquete previo de prueba se genera sintéticamente con una llave conocida y la biblioteca estándar, para verificar compatibilidad de validación; no es un ensayo contra la protección criptográfica.

Primer ensayo de la implementación:100 casos/51 aprobados/49 fallos (1032.853642ms). Muchos fallaban al preparar la misma captura debido a una única definición de índice de ActivoPatrimonial con valores no serializables; no son49 defectos independientes. Se corrigió el esquema y se agregaron regresiones sin relajar la política. Tras esa corrección102/102 (2639.795977ms), y tras el caso adicional de propiedades no canónicas de array se validó el código final con el resultado6109.562446ms. Los35 casos de r319 se conservan; se extrajo su escenario compartido a un helper para reutilizarlo sin alterar las aserciones. Regresión TTL/gruk intacta; ensayos protegidos, golden, presupuestos/autenticación/concurrencia y dependencias sin cambios. [Evidencia estructurada](evidencias/POLITICA_INDICES_R320.json).

## Migración pendiente y límites

Esta declaración de esquema no demuestra la forma del índice instalado. Antes de liberar: inventariar el índice efectivo usuarioId_1_legacyId_1, su predicado y privilegios; comparar con esquema/paquetes, comprobar duplicados por usuario/legacyId en copia aislada y definir/verificar una migración no destructiva. Un índice existente distinto debe bloquear el despliegue/provisión hasta contar con plan y evidencia; no ejecutar dropIndex/reindex/createIndex sobre producción para resolver el conflicto automáticamente. La creación de una base nueva de ensayo no prueba migración de históricos.

Paquetes antiguos con opciones excluidas o tipos no representables quedan fuera de esta política y se conservan intactos para revisión operativa. La política no recupera metadatos que una captura antigua ya hubiera perdido al convertirlos a JSON. Paquetes antiguos ya convertidos a JSON pueden conservar un predicado incorrecto: no se reescribe el historial para hacerlo coincidir con el modelo nuevo ni se afirma su fidelidad original sin evidencia independiente.

La política preserva la representación del subconjunto admitido; no valida toda la gramática/semántica de filtros MongoDB, todas las versiones de servidor ni la equivalencia física de índices. Sólo v2 nativo se reconoce; ns/background y futuras opciones no admitidas requieren revisión, incluso si alguna es informativa en un servidor concreto. Se conservan límites de lectura posteriores a decodificación/serialización del driver, no una cota de RAM física o RTO. Catálogo fuera del snapshot financiero exige escritores detenidos. CI global y simulaciones no acreditan custodia, roles ni restauración productiva.

Gasto inteligente revisado: fecha futura/horizonte, importes exactos, conciliación y obligaciones confirmadas se mantienen. Gate --enforce conserva exit1 por evidencia insuficiente de roles efectivos Mongo/anclajes independientes/cobertura de escrituras; #407 sigue abierto. Dos vulnerabilidades moderadas de desarrollo pendientes, sin actualización de dependencias.

## Siguiente paso recuperable

Confirmar suite/CI del SHA publicado y checkpoint con lease/force:false y árboles iguales. Preparar preflight de divergencia de índices históricos y plan de migración explícito, sin DDL ni reparaciones; demostrar en entorno aislado antes de solicitar cualquier operación productiva. Mantener pendientes evidencia real independiente #407, custodia/retención/llaves/restauración/métricas, roles/índices efectivos y aceptación de dispositivos/operación. Sin merge a feature, main/Empresarial/Blushéa, Render, datos reales, costos o servicios nuevos.

Validación local r320: módulo4317 totales/4308 aprobadas/9 omitidas/0 fallos-cancelaciones (231655.119709ms); ci:personal349/4 omitidas/0 fallos (5805.550559ms); dirigida102/102 (6109.562446ms). CI del SHA publicado pendiente de registro. Gate --enforce1, ensayos protegidos y bloqueo de migración efectiva intactos.
