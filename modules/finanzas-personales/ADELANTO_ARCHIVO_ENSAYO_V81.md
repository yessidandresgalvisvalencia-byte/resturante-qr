# Solapamiento acotado del fixture de archivo — r277

## Entrada y criterio de cambio

Entrada de9ddecad04a0f4b6d6e505d8f09a18355b78dc9/árbol 7c453ab40df052cc6e19be4fb5ca82b0ac26ba3b, CI49043703309 success4/4. PR389 abierto hacia feature/finanzas-personales, base652126a03f19fbec3c529cad1e84bff11cd3699e intacta; #407/cuerpo/cuatro comentarios revisados, sin evidencia independiente nueva. Instrucciones, README, continuidad, matriz y gastoInteligentePersonal revisados; próximo ingreso y compra estricta ya cubiertos.

El diagnóstico r276 observó116516.188414ms cerca del límite120000; archivo/capacidad13409.484013ms, cuenta por cobrar13117.84912ms y retiro12896.546605ms fueron los callbacks más largos. Esto no atribuye causa del timeout previo a CPU, MongoDB o infraestructura. La revisión encontró modificaciones temporales de PERSONAL_AUDIT_CONTEXT_KEY dentro de casos largos: no es correcto paralelizarlos indiscriminadamente.

Un bloque de preparación/orden del ensayo: iniciar ARCHIVO_DIARIO_MANUAL_CAPACIDAD después de la zona con modificaciones explícitas de entorno y antes de los casos privados de metas/manuales. Conserva usuarios/contextos propios,48 altas HTTP reales y bcrypt12. Su promesa se incluye en pruebasFinales y se espera antes de verificar cobertura/cerrar recursos. El padre sigue timeout120000/concurrency2; no añade workers, presupuesto o reintentos.

## Criterios de aceptación

- Solo se adelanta el registro del fixture de archivo, sin cambiar su cuerpo ni aserciones. Los casos con cambios explícitos de entorno permanecen seriales y terminan antes de lanzarlo. Zona posterior sin escrituras explícitas de process.env; lectura JWT de socket conservada.
-32 callbacks originales deben terminar; TAP conserva autoridad. Si falla el archivo, el runner sigue fallando. No dejar su promesa sin esperar ni permitir cierre exitoso con trabajo pendiente. Abort y limpieza conservan diagnóstico y comportamiento previo.
- Medir máximo real de callbacks activos y rechazar diagnóstico completo si supera2. No confundir solicitudes HTTP simultáneas con escenarios del runner.
- Revertir únicamente diagnóstico y este adelanto reproduce exactamente la fuente previa273505bytes/blob3529f1af4f1d6bdaf28e34413c27d55da188d0b4/SHA2567e38b22547a20edb294ee8da574edd4edf1fd6542d6f36253855090a0132481e. El normalizador solo coteja bytes; no ejecuta fuente anterior. El cambio de orden es explícito, no se afirma orden idéntico.
- Sin modificación de aplicación financiera, Mongo productivo, roles/índices, gates, cotas o timeouts. Fixture privado de ensayo existente; no iniciar MongoDB/navegador local ni alterar información real.

## Validación

6 casos nuevos,20 dirigidos con diagnóstico previo: ubicación posterior a cambios de entorno, promesa drenada, baseline literal, normalización inválida, runner real con solapamiento máximo2 y32 callbacks, error deliberado de archivo conserva salida1, máximo3 detectado/rechazado. Fixture corto2000ms separado del gate120000, sin MongoDB/Browser ni servicios externos.

CI previsto:117 pruebas Mongo y33 de backend autorizado, diagnóstico70 eventos/32 inicios/fines, máximo2 y solapamiento observado del archivo con casos privados. Comparar datos observados con r276 sin afirmar mejora causal o estabilidad a partir de una única ejecución. Conservar aborto/timeout si ocurre; no aumentar presupuesto para conseguir verde. SHA y resultados efectivos se incorporan al checkpoint después del CI exacto.

## Límites y siguiente paso

La revisión estática de escrituras explícitas no certifica aislamiento de todas las dependencias. Usuarios únicos y fotos financieras por dueño se verifican en el ensayo real; no son prueba de capacidad para un millón ni de operación productiva. Medición temporal sintética, no profiler CPU, benchmark controlado o SLO. Cambio acota serialización de fixtures; no acelera por sí mismo el producto financiero ni acredita causa del timeout r275.

Siguiente: HEAD/#389/#407/CI, verificar métricas/margen y continuar incorporación de revisiones de cierre recuperadas con GET propio fresco, destino/idempotencia/originales preservados; cuarentenas con cierre siguen bloqueadas. Si persiste variabilidad, investigar con diagnóstico, sin reducir cobertura o ampliar límites.

#407/custodio/anclas reales, roles/índices/validadores Mongo productivos, backup completo independiente/retención/accesos/llaves/restauración aislada/RPO-RTO reales, cobertura/migración/compatibilidad/carga/auditoría independiente/manual/dispositivos/Safari y estabilidad temporal pendientes. --enforce conserva exit1. Sin merge/Render/main/Empresarial/Blushéa/datos reales/costos. GitHub publicado no equivale a Render desplegado/verificado.
