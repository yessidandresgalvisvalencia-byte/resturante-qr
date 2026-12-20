# Informe de conservación de un ensayo verificado — r324

## Plan y aceptación

Un bloque funcional: generar un informe trazable desde el archivo privado autenticado y una copia aislada que se coteja completamente, sin aceptar certificados suministrados por argumentos del operador. Entrada verificada el20 de diciembre de2026 (Colombia): PR389 abierto/no fusionado, HEAD `140fae8478c84d6b55f020a87083f6e4cd559ad7`, árbol `730fedcd91d348eaeb9ea1f96b97305d5e2e8111`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. CI50648723167 success. #407 sigue abierto/cuatro comentarios, sin evidencia independiente nueva. No hay AGENTS.md adicionales.

- Reutilizar el cotejo r323: archivo/llave/directorio privados, cobertura de activos, diagnóstico con lector propio, verificación completa de copia antes/después y relectura final de archivo. No cambiar el resultado ni la salida del modo anterior.
- Exigir versiones/hash/alcance/flags/contadores y métricas enteras seguras, fechas ISO canónicas y orden coherente. Métricas ausentes, negativas, fraccionarias, fuera de rango o edades regresivas rechazan todo el informe; no ofrecer resultados parciales.
- Producir sólo campos permitidos: SHA del archivo, versión/colecciones/documentos/bytes, diagnóstico agregado de índice, fechas declaradas y tiempos/edades de las dos verificaciones. Sin BSON, IDs de personas, URI, rutas, credenciales o llave.
- Separar intervalo de captura de reloj civil declarado de duración monotónica y CPU. La edad del archivo no acredita RPO; el tiempo de verificación no mide restauración ni RTO. restauracionMs/rpoProduccionMs/rtoProduccionMs permanecen null.
- Informar retención declarada, con verificadaEnProveedor:false y autorizaBorrado:false incluso al vencer. Una copia fiel siempre requiere revisión operativa; el índice conserva su revisión específica. Todas las habilitaciones productivas/DDL y certificaciones permanecen false.
- Fallo de cierre también invalida el informe y limpia buffers propios/credencial, sin modificar ni borrar archivos o copia. No afirmar borrado seguro de memoria del driver/GC.
- Integrar modo CLI cerrado FD3+FD4 y una prueba nativa adicional en el paso obligatorio existente, con datos sintéticos y conservación literal; no reducir casos ni ampliar presupuestos.

## Operación

    PERSONAL_BACKUP_DIR=/ruta/privada/respaldos \
    PERSONAL_BACKUP_ENSAYO_URI=mongodb://127.0.0.1:27018/gruk_v81_restore_test_0123456789abcdef \
    node modules/finanzas-personales/tools/respaldoPersonal.js informar-conservacion-ensayo SHA256_VERIFICADO \
      3</ruta/custodia/llave.bin 4</ruta/credencial/lector.json

FD3: archivo privado0600 con llave binaria32bytes. FD4: archivo privado0600 con JSON exacto username/password de lector. No secretos por URI o argumentos. Nodo distinto de production, destino loopback27018/nombre de ensayo aislado; conserva el mismo guard de destino.

API: archivoRespaldoPersonal.informarConservacionEnsayoArchivado(opciones). Comparte implementación privada con cotejarIndiceEnsayoArchivado; el booleano interno de presentación no está expuesto al CLI. La función pura construir presenta entradas ya cotejadas; llamarla directamente con datos inventados no acredita que ocurrió un ensayo. No firma ni obtiene custodia externa.

JSON de éxito: version FP_INFORME_CONSERVACION_ENSAYO_V1, estado ENSAYO_COTEJADO_NO_CERTIFICADO, requiereRevision:true. CLI exit2 para informe generado que exige revisión; exit1 genérico ante fallo. No hay exit0 de aprobación operativa en este modo. El índice puede coincidir y aun así no habilitar producción. No contiene ejecutor de migración, reparación ni promoción.

## Validación y evidencia

Dirigida inicial73/73 (3183.144448ms); se reforzó coherencia de conteos y caso de retención vencida sin autorización de borrado. Dirigida final77/77 (3295.876405ms), sin fallos/omisiones:33 casos nuevos del presentador y4 de integración/configuración. Incluye estados normales/divergentes, fechas/contadores/versiones/hash/flags incoherentes, métricas faltantes/no enteras, edad regresiva, salida permitida, ausencia de mutación, aislamiento de objetos de salida y fallos de cierre. La prueba nativa nueva se ejecutará en el CI exacto; diez TAP previstos frente a nueve anteriores.

La prueba nativa existente captura68colecciones/restaura una copia nueva y coteja con roles read reales. El nuevo subcaso pide informe API y CLI Node real FD3+FD4, comprueba métricas finitas, valores no acreditados null, exit2, fuente/copia/archivo literales y ausencia de secretos. Después se altera sólo la copia sintética y se exige exit1 del nuevo modo sin reparación. No se crean bases adicionales ni se cambian root/roles del fixture anterior.

[Evidencia estructurada](evidencias/INFORME_CONSERVACION_R324.json). Suite global/CI exacto pendientes hasta registro final. Gate --enforce mantiene salida1; ensayos protegidos/backend33/normalizador/golden, Mongo180000/backend120000/fixture60000ms, job8min/concurrencia2 y perfil permanecen intactos. El timeout de r323 queda en [su evidencia](evidencias/COTEJO_ARCHIVO_R323.json); no se considera resuelto por aprobar un reintento.

## Límites y requisitos externos

El informe es una observación de ensayo, no una certificación externa ni prueba de pérdida imposible. La autenticación prueba correspondencia con quien posee la llave, no identidad/independencia del custodio ni cobertura de fuentes que nunca entraron al paquete. Los cotejos son puntuales; detener escritores. No son una transacción global entre archivo/catálogo/conexiones ni garantizan estado futuro o ausencia de administrador comprometido. No acredita millón de usuarios, RPO/RTO/SLO de producción, cadena contable completa ni compatibilidad de versiones productivas.

Los pendientes nunca pasan a aprobados por recibir un informe: custodio independiente real y último compromiso protegido contra retroceso; retención durable verificable, accesos/llaves segregados; roles/índices Mongo reales y credenciales administrativas separadas; recuperación operativa aislada con mediciones reales; migración histórica auditable; dispositivos/compatibilidad. Se requiere evidencia verificable de cada responsable/entorno, no declaraciones de este proceso ni credenciales co-localizadas del fixture. #407 sigue abierto; no se sustituye su gate independiente.

No modificar datos reales, main, Empresarial ni Blushéa. Sin merge a feature ni Render, sin nuevos servicios/costos. Permanecen dos alertas moderadas de dependencias de desarrollo pendientes; no se modifican dependencias.

## Siguiente paso recuperable

Confirmar suite/CI exactos y diez TAP nativos, corregir fallos sin suavizar controles y publicar checkpoint con lease/force:false/árbol coincidente. Después avanzar en ensayo de recuperación operativa medido en destino nuevo, con rechazo y conservación ante fallos; distinguir tiempos observados de objetivos de recuperación y conservar la inestabilidad temporal como pendiente hasta obtener causa/evidencia. No promover esta copia ni sustituir los requisitos externos de #407.


Validación local r324: módulo4409 totales/4400 aprobadas/9 omitidas/0 fallos-cancelaciones (232095.612042ms); ci:personal349 aprobadas/4 omitidas/0 fallos (5599.759326ms); dirigida77/77 (3295.876405ms). Gasto inteligente conserva fecha/horizonte/importes/conciliación/obligaciones estrictos; revisado sin repetir trabajo. CI exacto y diez TAP nativos previstos pendientes de resultado. Gate --enforce1 y ensayos protegidos intactos.


CI inicial r324: fuente `608dee34d27055e43bf174f449b307436413e777`, árbol `3de3c6556f874e1786bb2bd26e8f323e5ce9421e`, Seguridad50649897469=4/4; V8150649897495=7/8. Job156288851646: Mongo117/117 (173786.587263ms), nativo10/10 (8702.221759ms), backend29 aprobados/0 fallos/4 cancelados por timeout120000ms (120879.098183ms total). Módulo4400/9 omitidas y Chromium18/18 aprobaron. Informe nativo:68colecciones/4documentos/17922bytes, dominio3/duplicados1; intervalo civil163ms, verificaciones223/191ms, edades2245/2451ms. Restauración/RPO/RTO null; retención proveedor/custodia no acreditadas. Son observaciones sintéticas, no objetivos ni métricas productivas.

Se preserva el fallo y se ajusta la integración: el ensayo adicional de catálogo/archivo/copia corre después del backend, con `if: ${{ !cancelled() }}` para ejecutarse también si falló el backend; su fallo sigue fallando el job. No se elimina ni relaja ninguna prueba, tiempo, concurrencia, autenticación o perfil; no hay continue-on-error ni cambio del producto. Evita precarga adicional antes del benchmark protegido, sin atribuir causalidad ni dar por resuelta la estabilidad temporal. Un guard nuevo exige orden/obligatoriedad;22 controles/guards aprobaron (208.357132ms). YAML validado con PyYAML (8jobs/job8min/9pasos); js-yaml no está instalado localmente y no se añadió dependencia.38 unidades nuevas ahora, más1subcaso nativo aprobado; suite local anterior4409/4400 aprobadas/9 omitidas corresponde al código del informe antes de este guard, cuya prueba dirigida y CI nuevo deben distinguirse. Confirmar CI completo del SHA de integración y checkpoint; sin merge/Render.


Cierre CI r324, 20 de diciembre de2026, Colombia: informe fuente `608dee34d27055e43bf174f449b307436413e777` (fallo backend conservado) y ajuste de integración `8a144fd78980cecf6a23ad9c93306fbd009cd79e`, árbol `0f059f9d88476a93a2bc26150916f4be121c4c08`, padre608dee3; lease/force:false y árboles iguales. **12/12** del SHA8a144fd, intento1: [Seguridad50650884111](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50650884111)4/4, [V8150650884035](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50650884035)8/8. Mongo117/117 (154448.463415ms), backend33/33 (97502.766625ms), nativo10/10 (6719.101247ms), sin fallos/omisiones/cancelaciones. El ensayo adicional ejecutó después del backend, obligatorio incluso ante fallo previo mediante !cancelled(); no se cambió el producto, límites, casos, concurrencia, perfil, autenticación ni gates. La causa del timeout/inestabilidad no se considera resuelta por esta aprobación ni por la diferencia observada entre ejecuciones.

Un bloque,38 unidades nuevas y1subcaso nativo aprobados. CI módulo4410 totales/4401 aprobadas/9 omitidas/0 fallos (184881.071013ms); core85/contratos61/Chromium18 aprobados. Informe nativo del SHA8a144fd:68colecciones/4documentos/17922bytes, dominio3/duplicados1; intervalo civil140ms, verificaciones165/146ms, edades1641/1800ms. Restauración/RPO/RTO siguen null, retención proveedor/custodia sin verificar; CLI exit2 y rechazo1 de copia alterada sin reparar. Fuente/archivo literales. Son observaciones sintéticas, no objetivos o certificación productiva. npm0 conocidas prod/2 moderadas dev pendientes. Checkpoint sólo documental hijo de8a144fd, identidad en Git/PR y CI propio a confirmar tras publicación. #407/custodio/retención/roles/índices/migración/dispositivos/compatibilidad reales pendientes; sin merge/Render, sin datos reales ni servicios/costos nuevos. Siguiente: recuperación operativa medida en copia nueva y diagnóstico de estabilidad temporal con controles intactos.
