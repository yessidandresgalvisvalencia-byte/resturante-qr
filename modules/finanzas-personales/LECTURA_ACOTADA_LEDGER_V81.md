# Lectura completa y acotada de saldo e integridad V81

## Plan r261 y alcance

Entrada verificada `fa2e862091174ec701c5bf3a180f75fae74616c9`, árbol `9ae956d37a39f92d9d642eb85b3ab858640a1848`, CI48934327970 success. PR389 abierto/no fusionado hacia feature/finanzas-personales, base `652126a03f19fbec3c529cad1e84bff11cd3699e`; #407/cuerpo/cuatro comentarios sin evidencia nueva. Se revisaron instrucciones, README, continuidad y matriz. El horizonte futuro y la compra estricta en gastoInteligentePersonal.service.js ya estaban resueltos.

Un bloque: consultas de saldo e integridad con capacidad explícita. Antes se descargaba toda la cadena sin cota previa. Las dos consultas usan ahora un lector común en la misma sesión y transacción snapshot/primary existente. No se modifica el escritor, las fuentes, la proyección ni los hashes. No se suman cadenas truncadas.

## Criterios de aceptación

| Control | Comportamiento |
| --- | --- |
| Cantidad | Agregación por propietario JWT y limit2001 antes de group; hasta2000 eventos, inclusive |
| Volumen | Suma BSON en Mongo antes de descargar; eventos y cabeza juntos hasta8MiB, inclusive |
| Cabeza | Medición de hasta2; más de una rechaza409, sin elegir silenciosamente una |
| Tiempo | maxTimeMS5000 por agregación y consulta; no equivale a SLA total ni carga certificada |
| Descarga | Consulta de eventos limitada2001, orden versión, misma sesión; conteo descargado debe coincidir con medición |
| Fallo | Capacidad422, medición/driver503 y discordancia409; HTTP no-store sin saldo parcial ni detalles de DB |
| Vacío | Conserva SIN_INICIALIZAR en integridad; no inventa saldo disponible |
| Concurrencia | Lectura completa consistente aunque una escritura externa confirme después de fijado su snapshot |

La cota es de capacidad de este lector, no de validez financiera del historial. Superarla no significa corrupción ni pérdida ni autoriza borrar, compactar, reparar, migrar o partir fuentes. Los originales permanecen guardados. El usuario debe conservar sus originales; la ampliación del lector requiere un diseño y evidencia propios. El escritor mantiene su comportamiento actual y aún puede superar la capacidad de estas consultas. La cota no cubre toda lectura/escritura del producto y no acredita escalamiento a un millón de usuarios. La protección de recursos en servidor depende también de roles/índices y operación reales. Estas rutas siguen requiriendo JWT personal verificado y sesión vigente; query/body no eligen otro propietario.

## Validación

38 pruebas nuevas: resúmenes vacíos/fronteras/malformados, capacidad de eventos/bytes/cabezas, volumen combinado, errores de las cuatro operaciones de DB, límites/sesión/orden de llamadas, discordancia, resultado exacto, reintento de transacción que vuelve a medir, cierre de sesión, vacío y HTTP sanitizado. Dirigidas43/43. Módulo local2751:2742 aprobadas/9 omitidas; ci:personal353:349 aprobadas/4 omitidas,0 fallos/canceladas. --enforce exit1 conservado por evidencias pendientes.

El nuevo helper se integra exclusivamente en el fixture efímero autorizado existente de CI, con DB/URI exactas y credenciales ya separadas; no inicia Mongo local ni usa producción. El administrador crea una cadena sintética válida de2000 eventos para verificar ambas rutas y aritmética exacta, añade el2001 durante un snapshot lector y comprueba el rechazo posterior. Otros propietarios prueban evento/cabeza mayor a8MiB y aislamiento. Compara literalmente los2000 originales y huellas BSON financieras de todas las colecciones examinadas antes/después de lecturas; no borra ni restaura documentos. Las fuentes demasiado grandes contienen un campo sintético adicional, introducido solo en el fixture para probar defensa antes de materializarlo.

Pendiente al publicar fuente: CI del SHA exacto, marcador FP_LECTURA_ACOTADA_LEDGER_V81_MONGO, regresiones Mongo/HTTP/navegador/copia; registrar resultados reales en evidencias/LECTURA_ACOTADA_LEDGER_R261.json y actualizar continuidad/matriz.

## Límites de liberación y siguiente paso

#407 sigue abierto. Faltan custodio/anclas independientes reales, copias independientes completas/retención/acceso/llaves/RPO-RTO productivos, roles e índices productivos, cobertura completa de escritores/migración/compatibilidad operativa, rendimiento causal/carga y auditoría independiente/aceptación manual/dispositivos/Safari. No certifica recuperación productiva ni estabilidad. Sin merge, Render, main, Empresarial, Blushéa, datos reales, nuevos servicios o costos. No se debilitan gates.

Siguiente: verificar CI y checkpoint; continuar límites y cobertura restante del escritor/cabezas/otros lectores y recuperación de intención histórica, manteniendo originales. Publicado en GitHub no equivale a desplegado y verificado en Render.
