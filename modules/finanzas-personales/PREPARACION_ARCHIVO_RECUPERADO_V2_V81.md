# Preparación recuperable para archivo de cierres V2 — r292

## Checkpoint vigente r292 — 17 de diciembre de 2026, Colombia

**Publicado en GitHub; preparación recuperable V2 completa en este alcance. Rotación/escritor V2 aún bloqueado.** Fuente `dfc5572e85242e2c925c93dbb9d87d9b02ed5756`, árbol `8a31342aafcd330fb502270ef06624a8900be11b`, padre `40d04068cefc95f4dd8df352cd3559cdceb17ee5`. PR389 OPEN/unmerged hacia feature/finanzas-personales/652126a03f19fbec3c529cad1e84bff11cd3699e; publicación con expected_sha/force=false y árboles cotejados. Solo Personal/pruebas/documentación; sin main, Empresarial, Blushéa ni dependencias nuevas.

Un bloque completo: conservar preparación de archivo V2 después de confirmación, activación/cotejos propios de la sesión y conservación C1 íntegra. Copia paginada y su índice se conservan antes de marca canónica con UUID/sello SHA256 ligados a propietario/revisión/origen/plan. Captura catálogo/control/sobres y verifica readbacks a través de awaits; mantiene originales literales. Nunca vacía catálogo, libera cupos, cambia raíces/recibos/control ni escribe marca/índice/acuse de archivo. Guardia del escritor sigue sin aceptar V2.

Marca conservada: repetir mantiene UUID/huella sin duplicar ni reescribir. Antes de persistir la marca no existe UUID durable; reintento puede asignarlo de nuevo reutilizando la misma revisión por su huella, sin efecto financiero. Cuota o escritura ignorada antes/después de copia/índice/marca conserva parciales; contradicciones/copia desaparecida no se reparan desde datos activos. Mutex por adaptador; snapshots/readbacks no son ACID/CAS frente a escritores no cooperativos ni detectan cambio/restauración entre observaciones.

UI con confirmación, doble clic y resultados tardíos aislados. Tras recarga permite retomar preparaciones indexadas propias y descargar **su revisión cifrada** sin activar/escribir/consultar red. La descarga no incluye marca de preparación, cuarentena base ni respaldo MongoDB: guardar también original base y frase aparte. SessionStorage puede perderse al cerrar pestaña; lista vacía no demuestra ausencia de huérfanos. Sello cliente no autentica administrador/XSS ni custodia independiente; preparación no es autorización de rotación/gasto.

**CI verde12/12 para el SHA exacto**, intento1: [V81 50214122772](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50214122772) y [Seguridad 50214122624](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50214122624), ambos success.35 casos nuevos35/35 (6673.125197ms); módulo local3602:3593 aprobadas/9 omitidas/0 fallos (48331.690527ms). CI módulo3593/9/0 (97077.029359ms), núcleo85/85, contratos61/61 y ci:personal349 aprobadas/4 omitidas/0 fallos (3546.266225ms). Omisiones no cuentan como aprobaciones. Producción npm0 alertas conocidas/desarrollo2 moderadas pendientes; gates/cotas/timeouts intactos.

Mongo autorizado117/117 (81726.784934ms): caso nuevo con JWT/recibo HTTP real del fixture,1 GET propio/0 POST añadidos, activación exigida antes de preparar, replay/retoma tras recarga/cifrado/otro propietario; catálogo/fuentes/BSON tras cierre intactos. No acredita configuración ni datos productivos. Backend33/33 (92125.588565ms),70 eventos/32 terminados/max2/0 pendientes-error-cancelados/sin aborto ni emisión fallida; FIN91676.027136ms ante120000 intacto. Variación frente a r291 no prueba mejora causal, estabilidad ni SLO.

Chromium18/18 (112819.387701ms),390/768/1440:11 referencias/11 GET propios/0 POST por ancho, preparación exige activación, replay sin duplicación, recarga retoma sin activar y revisión cifrada descargada/abierta. Catálogo/fuentes intactos, archivo V2 sigue bloqueado, logout conserva datos/sin overflow. Red interceptada separada de HTTP/JWT/Mongo; no dispositivos físicos/Safari/manual. Artefacto17191110178/8694353bytes,ZIP SHA2565ed67330eb3998911620ce3f6a301ed10f35b6c5db9a21040bda3ef93727600e, vence2026-12-25T03:06:05Z. Tres capturas de estado descargadas/cotejadas y revisadas visualmente, conservadas en Git con sus hashes; retención CI/copia en esta cuenta no son custodia independiente.

#407 sigue issue OPEN/cuatro comentarios sin evidencia nueva; --enforce exit1. Pendientes reales: custodio/anclas independientes, roles/índices/validadores y credenciales separadas de producción, backup independiente completo-retención-acceso-llaves-restauración aislada-RPO/RTO reales, migración/carga/compatibilidad/dispositivos/auditoría independiente e informe final. Última lectura Render registrada en r291: no workspace seleccionado; falta contexto confirmado para verificar servicio/branch/live/configuración, sin eludirlo. No se inició despliegue, no se afirma producción revalidada/remediada ni recuperación garantizada.

**Siguiente paso recuperable:** comprobar HEAD/PR389/#407/CI y construir las fases durables del escritor de rotación consumiendo esta preparación; mantener bloqueo financiero durante fase pendiente y renovar guardia C1 desde controlador con cotejos propios, sin banderas ni acuse guardado como autorización. Validar cuota/readback/sesión/concurrencia/otro propietario/corrupción en cada fase, sin restaurar catálogo antiguo sobre datos nuevos. [Plan/criterios/límites](PREPARACION_ARCHIVO_RECUPERADO_V2_V81.md), [evidencias/SHA](evidencias/PREPARACION_ARCHIVO_RECUPERADO_V2_R292.json). Fechas de ingreso/compra estricta ya cubiertas, sin repetir cambios. Sin datos reales, migraciones/borrados/restauración de producción, instalaciones locales Mongo/Chromium, servicios/costos nuevos, merge ni Render. Tarea activa, sujeta a límites de ejecución/conexión.

## Criterios del bloque y resultados

| Criterio | Resultado | Límite |
| --- | --- | --- |
| Propietario/confirmación/cotejos de sesión | Se exige activación privada V2 y conservación C1 completa antes de escribir | No sustituye autenticación del servidor ni autoriza rotación |
| Conservar antes de marcar | Revisión paginada y su índice antes de marca, tres claves nuevas en preparación normal; fuentes/catalogo/control literales | No es transacción CAS entre escritores no cooperativos |
| Cuotas/replay/corrupción |35 casos: fallos antes/después/ignorados, marca/copia/sesión alteradas, concurrencia y replay | Contradicciones se rechazan; no se reconstruye una copia desaparecida desde el activo |
| Retoma y cifrado | Lectura propia después de recarga sin activar/red/escrituras; AES real; otro propietario rechazado | Descarga de revisión excluye marca y cuarentena base/MongoDB |
| Integración publicada | CI12/12, HTTP/JWT/Mongo y Chromium390/768/1440 con0 POST financieros | Datos sintéticos, red browser interceptada, no dispositivos físicos |
| Liberación global | #407/--enforce1, infraestructura/recuperación/independencia/dispositivos pendientes | Sin merge ni Render |

## Contrato de conservación

Implementación: conservarPreparacionArchivoV2 y retomarPreparacionesArchivoV2 en public/finanzas-personales-cierre-base-portable-v81.js. Recurso20261217-preparacion-cierres-v2-r292. Marca de primera escritura, canónica version1, clave gruk.fp.cierreBase.preparacionV2.v1:usuario:huellaRevision, campos usuarioId/archivoId/huellaRevision/huellaOrigen/huellaPlan/estado PREPARADA/huellaPreparacion. SHA256 contextual detecta alteraciones observadas, no reescritura coherente por quien controle el navegador.

Una marca válida ya conservada reutiliza UUID/huella sin nuevas escrituras; antes de persistirla el UUID puede reasignarse en un reintento, reutilizando la misma revisión. Una revisión ya vinculada a otra base/plan se rechaza sin sustituir la marca. Los límites20 revisiones/8MiB y100 referencias se conservan; no se limpia ni trunca para obtener cupo. Retomar solo enumera preparaciones indexadas: no certifica ausencia de originales huérfanos tras alteraciones externas del índice.

La revisión es histórica y puede quedar obsoleta si aparecen cierres nuevos. Ni el resultado PREPARADA ni el sello/UUID son autorización financiera. GuardiaArchivoRecuperado y archivar no aceptan V2; los tests lo mantienen bloqueado aun tras preparar. SessionStorage no garantiza conservación al cerrar la pestaña. Conservar revisión cifrada, copia base original y frases aparte; esta descarga no es un paquete completo del futuro escritor ni backup independiente.

## Capturas sintéticas conservadas

Estado de retoma después de recarga, no saldo ni activación. Hashes/bytes en el JSON; revisión visual limitada al texto de estado y layouts verificados por Playwright.

![Retoma en390](evidencias/capturas/r292-preparacion-archivo-recuperado-v2-390.png)

![Retoma en768](evidencias/capturas/r292-preparacion-archivo-recuperado-v2-768.png)

![Retoma en1440](evidencias/capturas/r292-preparacion-archivo-recuperado-v2-1440.png)

## Próximo bloque

El escritor sigue bloqueado. Definir transiciones durables ligadas a archivo/revisión/origen/plan; conservar originales antes de índices/catálogo y comprobar cada estado anterior/posterior exacto. Bloquear operaciones financieras durante rotación pendiente, reanudar solo mismo plan con confirmación/cotejos propios renovados tras recarga y reconstruir conservación C1 antes de renovar guardia desde controlador. No retirar la guardia ni reutilizar una función que capturó el estado anterior; ningún flag PREPARADA o acuse persistido sustituye autorización de sesión.

Validar fallos de copia/marca/decisión/índice/catálogo/acuse, cancelación/sesión/carreras/otro propietario/corrupción, HTTP/JWT/Mongo y browser sin doble efecto de caja. No ampliar gates/cotas/timeouts. Obtener además evidencia real de #407 (custodio/anclas, backup/retención/acceso/llaves/restauración aislada/RPO/RTO, roles/índices/credenciales, migración/carga/dispositivos/Safari/manual/auditoría independiente). Dos moderadas de desarrollo y variación de tiempos continúan en seguimiento; no hay certificación externa ni garantía absoluta.
