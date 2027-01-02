# Archivo explícito de recibos de transferencia — r165

2 de diciembre de 2026, Colombia. Reloj observado3 de diciembre01:46:45UTC =2 de diciembre20:46:45Bogotá. Solo Finanzas Personales. HEAD remoto/fetch `687042b8d0509cb7fccf213a4dbf8334c9481230`, árbol `d658d8bb72e3ab79d98d04566b5bd4bfc3fcc7ea`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. [389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin merge; [407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) issue abierto/cuatro comentarios. Instrucciones del usuario, matriz y contrato r164 revisados; no AGENTS.md encontrado en checkout/ancestros consultados. Merge-tree del padre con base sin conflictos de contenido y mismo árbol; conector mantiene mergeable:false, sin rebase ni cambio de base.

## Bloque y aceptación

Un bloque funcional local de archivo/conservación/consulta/importación: el propietario revisa y confirma archivar recibos terminales para liberar capacidad activa, conservando literalmente su página y todos los pendientes. No se borran decisiones ni originales, no se mueve dinero y no se simula aceptación operativa.

| Criterio | Implementación |
| --- | --- |
| Consentimiento/propietario | Plan versión1 con usuario, SHA256 de página activa, SHA256 de raíz observada y UUID terminales. Confirmación literal true y sesión vigente; planes inválidos, de otro dueño u obsoletos rechazados. |
| Terminales | Solo recibos activos sin pendiente de la misma clave en control. Recibos con acuse pero todavía pendientes quedan activos, igual que su solicitud. Una instalación/recibos importados por verificar bloquea archivar. |
| Conservación | Raíz local versión2: `{version:2,usuarioId,activaOriginal,archivos:[{huella,original}]}`. Cada original es el texto literal de la página activa anterior, incluso espacios; no se reconstruye desde saldo ni se reescriben recibos. Decisiones de cierre permanecen en sus claves y se incluyen en copia. |
| Escritura | Construye raíz completa con originales previos, nueva página literal y lista activa restante; valida lectura y paquete portable completo antes de una sola escritura de raíz. Readback obligatorio. Sin delete, limpieza, movimiento entre claves ni mantenimiento automático. |
| Reintentos | Misma página/plan ya archivados devuelven yaArchivada sin repetir página. Si la raíz se guardó antes de una excepción, sigue conteniendo los originales y la verificación/reintento puede reconocerla. Error previo o escritura ignorada no libera capacidad. |
| Lectura y asesoría | Comprueba estructura, dueño, UUID, contrato/importe/recibo, referencias y coincidencia entre duplicados de páginas. Verifica SHA256 de cada original asíncronamente; caché ligada a la raíz exacta. Recargar o cambiar raíz requiere Verificar archivo local antes de asesoría/nuevas mutaciones. Corrupción de recibos activos también bloquea ahora el control general. |
| Consulta | Historial muestra activos y archivados, sin duplicar la misma clave idéntica. Cada fila conserva GET propio del servidor; archivo local no certifica saldo vigente. No se envía aplicación financiera al archivar/consultar. |
| Recuperación | Copia `FP_TRANSFERENCIAS_PORTABLE_V2` incluye raíz completa literal y decisiones de todas sus filas. Cifrado AES-GCM existente intacto; lectura V1 preservada. Importar valida también hashes de páginas y exige GET de cada clave importada, archivada o activa, además de verificación del archivo. Reimportar la misma copia no reabre operaciones ni restaura estados anteriores. |

## Capacidades y fallos

Hasta100 recibos por página/2MiB, veinte páginas archivadas, raíz hasta8MiB y paquete completo hasta8MiB antes del cifrado/archivo12MiB. Máximo2100 recibos únicos más100 pendientes, decisiones/marca hasta2200 claves. Los límites no acreditan capacidad ilimitada. Archivar falla cerrado al completar páginas/bytes; el usuario conserva fuentes y copia, sin poda. Antes de otro cambio la UI reserva espacio conservador para recibo/copia además de la reserva activa r162; puede bloquear antes de agotar físicamente el navegador.

La página archivada puede incluir un acuse todavía pendiente junto con otros terminales; ese acuse sigue también activo. Duplicados idénticos entre páginas se presentan una vez; contradicciones bloquean. Se conserva la página completa precisamente para no alterar su literal, no se inventa un conjunto histórico distinto. Archivar después los pendientes resueltos conserva su siguiente página sin borrar la anterior.

Se observan sesión, revisión, operaciones activas, control original, marca y raíz antes/después de esperas y antes de escribir. sessionStorage no es CAS, transacción distribuida ni custodia independiente. Una reescritura coherente/truncamiento de todas las evidencias locales o ejecución de JavaScript ajeno no queda impedida por un hash local; los originales y guardias financieros siguen en servidor y faltan anclas/custodia reales. El diseño conserva evidencia ante fallos observados, sin prometer pérdida imposible ni restauración garantizada.

## Integración

`finanzas-personales-transferencias.js` comparte lector/serializador con el control: arrays antiguos y raíz2. UI ofrece Revisar/archivar terminales y Verificar archivo local; acuses nuevos conservan páginas y la confirmación consulta unión de activos/archivados. Se limpia únicamente la vista de otra sesión; almacenamiento permanece. El control rechaza mutaciones si cambia la raíz después de verificar. Bundle uniforme `20261202-archivo-transferencias-v81` y regresiones de caché actualizadas.

Sin cambios de API, modelos Mongo ni aritmética financiera. Política29colecciones/backup financieroV35-48/compatibilidadV34-47 intactos. No se ejecuta migración, provisión, borrado, restore de Mongo ni despliegue. La prueba existente de recibos corruptos se fortalece: antes solo bloqueaba UI, ahora también control.bloqueada=true; se conserva la aserción de que la API no solicita asesoría.

## Evidencia local

`node --test test/finanzas-personales/archivoTransferencias.test.js test/finanzas-personales/copiaTransferencias.test.js test/finanzas-personales/transferenciasInterfaz.test.js test/finanzas-personales/cierreTransferencia.test.js`:61/61, cero fallos/omisiones/cancelaciones,2698.133178ms.

Once pruebas nuevas: original literal/decisión/GET/caja intacta; acuse pendiente activo/control literal; siguiente ciclo sin duplicación; copia V2 cifrada y V1 compatible/GET de todos; página alterada/ausente/dueño/contradicción; confirmación/plan obsoleto/escritura ignorada o fallida; recarga/caché invalidada; UI cancelar/confirmar/sesión sin purga; veinte páginas sin borrado; raíz guardada antes de excepción y replay; sesión/raíz cambiante antes de confirmar.

Se usan servicios reales con DB/DOM simulados y WebCrypto real, no se atribuye ejecución en Mongo/Chromium/Safari/dispositivos físicos. Suite completa `node --test test/finanzas-personales/*.test.js`:1759 casos,1750 aprobados,9 omitidos,0 fallos/cancelaciones,36294.481601ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,6434.421969ms. Caché/versionado:9/9,1245.184504ms; sintaxis y diff --check correctos. Omisiones externas registradas, no aprobaciones. SHA/árbol y CI exacta publicados se conservan en checkpoint descendiente. Duraciones locales no son métricas RPO/RTO de producción.

## Bloqueos y plan recuperable

Actions REST del padre exacto devuelve total_count0/workflow_runs vacío, sin filtro de evento; causa desconocida y CI pendiente, no verde heredado. Exigir CI de cada SHA publicado:3workflows/13jobs, Mongo110/Chromium33 sin omisiones/fallos/cancelaciones, marcador cierre r163 y políticas/backup vigentes. No se alteran gates/base/estado del PR ni costos para simular disponibilidad.

1. Al retomar, revisar informe/matriz, instrucciones, HEAD/base,389/407 y CI del SHA real; lease y alcance personal.
2. Acreditar navegadores reales380/1280, Safari/dispositivos, descarga/recuperación cifrada, archivo/capacidad/GET y fallos de almacenamiento con recursos reales. Obtener CI/Mongo restringida del cierre r163, sin declarar ejecución antes de evidencia.
3. Continuar metas: revisar reservas/aportes/retiros, fuentes y efectos, idempotencia/concurrencia y recuperación/archivo compatibles. No repetir fechas/condiciones de compra ya corregidas sin nuevo fallo: gastoInteligente conserva FALTAN_DATOS para evidencia incompleta y próximo ingreso futuro válido.
4. Completar #407 con custodia/anclas/auditoría independientes reales; backups Mongo completos y durables, retención, acceso y credenciales administrativas separadas; restauración aislada con mediciones de recuperación; roles/índices/validadores/migración/configuración, seguridad/carga/compatibilidad e informe final. Descarga local cifrada no acredita esos requisitos externos.

Tarea activa con bloques independientes. Sin merge a feature/main, cambios Empresarial/Blushéa, despliegue Render parcial, datos reales ni nuevos costos. La aceptación global y autorización de producción siguen bloqueadas por evidencia pendiente.


## Publicación y checkpoint r165

Código `2e4b6203e0c602ab1faabce8d34e30cad2bcc6b9`; padre `687042b8d0509cb7fccf213a4dbf8334c9481230`; árbol `96e673af19202d27cd489c24b47cc3df4f060b9f`, idéntico al árbol local probado. Nueve archivos personales explícitos y actualización fast-forward con lease sobre integration/fp-hormiga-clasificacion-credito-v81. PR389 abierto, base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`, sin merge. Comprobación adicional: cinco controles HTML de archivo/copia/historial únicos.

Consulta del 3 de diciembre01:49:12UTC (2 de diciembre20:49:12Bogotá), Actions REST del SHA de código sin filtro de evento: `total_count:0,workflow_runs:[]`. CI remota pendiente; no se atribuye verde ni aprobación Mongo/Chromium de ancestros. El commit documental descendiente conserva este resultado y el plan; su SHA se consulta en HEAD remoto/mensaje, sin autorreferencia circular. Exigir CI propia del checkpoint al retomar. #407/custodia/operación siguen pendientes; sin Render ni alteración de datos reales. Siguiente: evidencias reales de archivo/copia/interfaz y avanzar revisión de metas/reservas/aportes/retiros/recuperación sin duplicar Disponible Hoy.
