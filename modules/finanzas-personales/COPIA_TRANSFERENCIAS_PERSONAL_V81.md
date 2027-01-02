# Copia cifrada y recuperación de solicitudes de transferencia — r164

2 de diciembre de 2026, Colombia. Reloj observado: 3 de diciembre de 2026, 00:45:56 UTC (2 de diciembre, 19:45:56 Bogotá). Solo Finanzas Personales. HEAD verificado `9373f76b75736b1e75f4167c7f9ba0e6a7279e17`, árbol `5b59f9b4fdd5ed56619a1881c34dbb33cae5a314`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. [PR389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin merge; [407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) sigue siendo issue abierto con cuatro comentarios. Instrucciones del usuario, matriz y contrato r163 revisados; sin AGENTS.md encontrado en checkout ni ancestros consultados. El fetch confirma el padre y merge-tree con la base devuelve su mismo árbol sin conflictos de contenido; mergeable del conector continúa false, sin rebase ni alteración de base.

## Bloque y criterios de aceptación

Un bloque funcional candidato local: descargar e importar copia cifrada de las solicitudes de anulación/restauración de transferencias, sus decisiones de cierre y recibos. Integra almacenamiento, control financiero, confirmación explícita, interfaz y consulta de evidencia del servidor. No incluye creación directa/conversacional de transferencias ni otros diarios. El archivo para liberar capacidad queda pendiente; esta entrega no lo simula borrando recibos.

| Criterio | Comportamiento implementado |
| --- | --- |
| Conservar fuentes | Paquete `FP_TRANSFERENCIAS_PORTABLE_V1`, alcance `SOLO_CICLO_TRANSFERENCIAS`, dueño, `controlOriginal` y `recibosOriginal` literales (incluye distinción null/texto), decisiones `{id,original}` literales. Copia cifrada no modifica fuentes. |
| Datos completos y propios | Valida UUID, dueño, ruta, original/hash/importe, contrato, huella canónica del control, referencia/versión, claves únicas, recibos aplicados o no aplicados y decisión consistente. Un pendiente sin cuerpo o de otro flujo rechaza la copia, sin filtrarlo silenciosamente. |
| Protección del archivo | Reutiliza cifrado real AES-256-GCM/PBKDF2-SHA256, 600000 iteraciones, sal16/IV12 aleatorios, tag128 y AAD versionado del contenedor existente. Frase16–256 caracteres capturada para esa operación; campos privados se limpian al terminar/cambiar sesión. Archivo/frase separados; no se recupera frase perdida. |
| No sobrescribir destino | Solo pestaña con control/recibos ausentes o reintento de la misma instalación incompleta. Un `[]` preexistente también cuenta como destino ocupado. Rechaza otra copia, decisión contradictoria, cambio del destino o plan/usuario/consentimiento incorrectos. No combina diarios. |
| Recuperación parcial | Guarda marca INCIERTA antes de originales; copia completa en clave por SHA256, decisiones, control, recibos y marca INSTALADA con lectura tras cada escritura. Una cuota/error deja evidencia previa y bloqueo; permite reintento de la misma copia sin limpiar. No es una transacción de sessionStorage. |
| Revalidación | INSTALADA conserva `porVerificar` para todas las claves de solicitudes y recibos importados. UI consulta GET propio de cada UUID; 404/error/contradicción no elimina evidencia ni desbloquea. Un recibo local solo no acredita frescura del servidor. |
| Cierre explícito durante recuperación | Aplicación normal/reenvío queda bloqueado hasta verificar. Para un intento aún sin recibo se permite decidir su cierre mediante contrato r163; si era importado, después del POST se exige otro GET antes de conservar acuse/resolver. No se infiere cierre de404. |
| Idempotencia | Recibo guardado antes de resolver pendiente y marca; si falla la última escritura, sigue bloqueado y un nuevo GET del recibo guardado puede terminar. Reimportar la misma copia instalada no reabre pendientes/verificaciones ni repone estados anteriores. |
| Sin efectos financieros | Importar y verificar usan almacenamiento local y GET. No envían aplicación, no ajustan cuenta, no crean pago/reserva/outbox ni alteran originales. Cerrar un intento sigue exigiendo decisión explícita del propietario por la API r163; no es restauración de dinero. |

## Contrato de capacidad y concurrencia local

Se conserva el formato de recibos r162: máximo100/2MiB, sin poda. Paquete plano hasta8MiB y archivo cifrado hasta12MiB; control máximo100, decisiones máximo200 y claves únicas. El control general y los recibos importados se preservan literalmente. Si hay otro tipo de pendiente, se explica que debe conservarse/resolverse mediante su propio diario; no se exporta una lista parcial dando apariencia de copia completa.

Antes y después de esperas se comprueban sesión, revisión, operaciones activas, control original, marca, raíces y decisiones. Cada escritura de importación verifica también los destinos ya observados. sessionStorage no ofrece CAS ni transacciones entre contextos; estas comprobaciones detectan cambios observados, no certifican exclusión distribuida ni resistencia a un atacante que ejecuta JavaScript en la misma sesión. La admisión/serialización financiera real permanece en el servidor.

Marca `gruk.fp.transferencias.recuperacion.v1:<dueño>`: versión1, dueño, huella de paquete, INCIERTA/INSTALADA, `porVerificar`. Copia literal retenida en `:original:<huella>`. No se eliminan claves al resolver; la marca corrupta falla cerrada. Una instalación INCIERTA no permite conservar acuses ni resolver el control, aun después de recargar. Una instalación posterior diferente requiere un flujo de archivo/convergencia aún no implementado; no se borra la marca para sortearlo.

## Integración e interfaz

En el panel de transferencias hay frase privada, archivo cifrado, Descargar copia y Revisar/recuperar con resumen/confirmación. Los recibos guardados tienen consulta propia para verificar los importados aunque no exista pendiente activo. Respuestas de otra sesión se descartan y no vacían los campos de la sesión nueva. Los contenidos se muestran con textContent. La asesoría consulta tanto el control general como el estado de recuperación, y nuevas mutaciones verifican el bloqueo también tras calcular la huella.

Bundle personal uniforme `20261202-copia-transferencias-v81` en HTML y pruebas de caché. No cambian rutas, modelos ni políticas Mongo, ni el backup financiero V35/48 y su compatibilidad V34/47. No se ejecutan migraciones, provisión administrativa ni recuperación de producción.

## Verificación reproducible

`node --test test/finanzas-personales/copiaTransferencias.test.js`: 15 casos aprobados, cero fallos/omisiones/cancelaciones, 1607.807633 ms. Usa cifrado WebCrypto real y servicios financieros reales con DB/DOM simulados del fixture existente. Incluye: copia literal y cierre GET; respuesta perdida aplicada; 404/reenvío bloqueado/cierre+GET; destino ocupado/otra copia/dueño/consentimiento; cuerpos/huellas/referencias/duplicados/decisiones contradictorios; fallo en seis prefijos de escritura y reintento misma instancia; escritura ignorada/destino alterado; AES frase/dueño/tag alterados; sesión inválida; otros pendientes sin filtrado; UI descarga/importación/cancelación; recarga con instalación incompleta; cambio de sesión mientras se lee archivo; fallo final de marca y GET de recuperación; marca null y literal reordenado con decisión.

Suite final `node --test test/finanzas-personales/*.test.js`:1748 casos,1739 aprobados,9 omitidos,0 fallos/cancelaciones,27720.803287ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,4430.093483ms. Regresiones de versión/caché:9/9,231.572188ms. Sintaxis de control/interfaz y diff --check correctos. Las omisiones externas se conservan como pendientes, no como aprobaciones. Publicación/SHA/árbol y resultado remoto exacto se registran en checkpoint descendiente. Pruebas con DOM/DB simulados no son evidencia de Chromium, Safari/dispositivos físicos, motor Mongo real ni recuperación operativa. La duración de prueba no es RPO/RTO de producción.

## Límites, bloqueos y siguiente paso

Actions REST exacta del padre: total_count0 y lista vacía, sin filtro de evento. CI remota pendiente, causa desconocida. No hay dispatch autenticado disponible y no se cambian base/estado del PR, gates o costos para producir apariencia de éxito. Exigir CI propia del SHA:3workflows/13jobs, Mongo110 y Chromium33 sin fallos/omisiones/cancelaciones, marcador de cierre r163, política29 y backupV35/48. No heredar verde de ancestros.

Esta copia local descargable no acredita custodia independiente, retención durable, control de acceso externo, protección de claves o un backup completo de MongoDB. Falta ensayo real de restauración aislada con originales, índices/roles/migración y medición de RPO/RTO. Un administrador aún podría truncar fuentes; faltan custodio/anclas/auditoría independientes reales de #407. No se afirma seguridad absoluta, recuperación garantizada ni escala no medida.

1. Revisar este informe/matriz, HEAD/base,389/407 y CI exacta antes de actuar. Mantener lease y alcance personal.
2. Archivo explícito de recibos/decisiones terminales de transferencia conservando páginas literales, pendientes intactos, consulta e importación compatibles; liberar capacidad solo tras copia/readback/confirmación. No purgar marcas ni recibos para evitar límites. Cubrir archivo repetido, fallos parciales, carreras, capacidad y sesiones.
3. Acreditar UI real380/1280, Safari/dispositivos, archivo cifrado descargado/recuperado y cierre GET; obtener integración Mongo restringida r163 y CI exacta. Mantener pendientes hasta evidencia real.
4. Continuar metas/reservas/aportes/retiros y archivo financiero. Completar backups independientes/retención/accesos/credenciales administrativas separadas, restauración aislada, roles/índices/validadores/migración/configuración, seguridad/carga/compatibilidad e informe final. Solo aceptación integral autoriza merge a feature y Render final.

Tarea activa con bloques independientes. Sin merge a feature/main, cambios Empresarial/Blushéa, despliegue parcial Render, datos reales, operaciones destructivas ni gastos nuevos.


## Publicación y checkpoint r164

Código publicado `4d8d83048bb8037aee03fb326d02259911f907ac`, padre `9373f76b75736b1e75f4167c7f9ba0e6a7279e17`, árbol `1aab4d1a280f2a2585680874a6544c8ac1ced0fb`, idéntico al árbol local probado. Nueve archivos personales explícitos; actualización fast-forward con lease sobre integration/fp-hormiga-clasificacion-credito-v81. PR389 continúa abierto, base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`, sin merge.

Verificación 3 de diciembre00:48:28UTC (2 de diciembre19:48:28Bogotá): Actions REST del SHA de código sin filtro de evento devuelve `total_count:0,workflow_runs:[]`. CI remota no acreditada; causa desconocida, no se considera verde. El commit documental descendiente conserva este resultado, el plan y las métricas; su SHA es el HEAD remoto/mensaje, sin autorreferencia circular. Exigir CI propia también del checkpoint al retomar. #407/custodia real y operación siguen pendientes; ningún despliegue Render ni modificación de datos/configuración productivos. Próximo bloque: archivo terminal conservando páginas literales, consulta/importación compatible y pendientes intactos, antes de continuar metas/archivo financiero.
