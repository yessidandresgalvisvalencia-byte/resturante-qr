# Cuarentena recuperable de copia base V81 — r270

Entrada verificada: `2934c420cd26dff2ad4816dda186f7fc461b5855`, árbol `2c392d89a1c443037f28e7ef7bd84dbba0210b36`; PR389 abierto hacia feature/finanzas-personales y #407 abierto. CI de entrada48995178746 verde. Revisión de próximo ingreso y compra estricta ya implementada: no se repite como avance.

## Bloque y criterios

Un bloque acotado: conservar la copia base validada en cuarentena de la misma pestaña, retomar tras recarga y cotejar recibos propios explícitamente con el servidor. La instalación del control activo es un bloque posterior; este resultado no es restauración financiera completa.

- Abrir la copia sigue siendo revisión sin escrituras. Conservar exige confirmación, propietario del JWT, control base vacío (ausente o literal `[]`), catálogo activo ausente y ningún bloqueo anterior. No sustituye fuentes existentes.
- Conserva paquete literal con huella SHA256. Marca de bloqueo antes de guardar original; cuota después de marca conserva incertidumbre y permite completar solamente el mismo paquete. Repetición no reescribe. Original o marca dañados no se reparan/borran. Sin transacción atómica entre claves del navegador.
- Control/API bloquean nuevas mutaciones y asesoría POST mientras exista marca, incluidos cierres con controles especializados. Consulta GET propia sigue disponible; no reenvía POST ni deduce rechazo de un404. Sesión/cambio de marca durante operación fallan conservadoramente.
- Consulta cada recibo por ID original. Valida DTO/C1/usuario/cuerpo/importe textual y compara recibo importado si existe; conserva evidencia local separada sin sustituir ninguna. No toma un hash local por firma externa. Cotejar todos tampoco elimina marca, instala control ni acredita saldo actual.
- Vista utiliza textContent, conserva originales al salir y limpia datos visibles y selección en memoria. Tras recargar se retoma por acción explícita, sin GET automático. Archivo cifrado y frase deben conservarse aparte.

## Verificación

Pruebas nuevas: cancelación, conservación y repetición literal, recarga, destino ocupado, cuota parcial y reanudación, corrupción, recibos404/ajenos/contradictorios, sesión perdida, controles de mutaciones y cambio de marca durante hash. Regresión adicional de cierre de tarjeta conserva su control especializado y exige gate de cuarentena.

Integraciones previstas en fixture autorizado existente, sin iniciar Mongo local: HTTP/JWT/Mongo con dos recibos propios cotejados y una intención local sin evento (404), comparación BSON de ledger/caja y originales fuente; Chromium390/768/1440 con cancelación, conservación, GET explícitos, recarga, bloqueo de registros/asesoría, logout y desborde. Los resultados y SHA efectivos se incorporan en el checkpoint de evidencia después del CI.

## Límites y siguiente paso

No despliegue ni merge. Marca continúa bloqueando aun con todos los recibos cotejados: activación recuperable y plan para intenciones sin recibo siguen pendientes. Retomar no instala nada. No se debe retirar marca manualmente para autorizar gasto. Cerrar/limpiar pestaña puede perder cuarentena: no es backup independiente ni reemplaza archivo cifrado. No protege frente a XSS/control completo del navegador ni acredita borrado seguro de memoria.

Se mantienen cotas200IDs/plano8MiB/cifrado12MiB/control100/catálogo100 sin ampliarlas. No incluye MongoDB u otros diarios. Custodio/anclas independientes reales, copias completas/retención/accesos/llaves/RPO-RTO productivos, roles Mongo restrictivos e índices reales, migración/cobertura/compatibilidad/carga, auditoría externa y aprobación manual/dispositivos/Safari/#407 pendientes. No main/Empresarial/Blushéa/datos reales/Render/costos.

Siguiente ejecución: verificar HEAD/#389/#407/CI y evidencia versionada. Implementar activación no destructiva con comprobación del destino y control de capacidad; conservar intenciones sin recibo sin duplicar caja ni considerar404 como rechazo. Obtener evidencia operativa independiente antes de liberar.

## Plan recuperable de activación posterior

1. Volver a validar paquete y todas sus evidencias contra las mismas fuentes literales; sin recibo propio no asumir registro ni rechazo. No usar otra copia local como confirmación de servidor.
2. Preparar destino y resultado esperado con sus huellas, comprobar capacidad sin truncar los200IDs posibles a control/catálogo100. Si no cabe, conservar íntegra la cuarentena y bloquear activación; diseñar archivo paginado verificable antes de ampliar capacidad.
3. Marcar instalación incierta antes de escribir raíces activas. Exigir destino vacío o una escritura parcial exactamente igual al plan propio, cotejando origen/destino antes y después de cada paso. Reanudar mismo plan y nunca reemplazar un original contradictorio.
4. Adoptar el control mediante operación explícita de su controlador, sin escribir a sus espaldas ni saltar su caché. Conservar el paquete de cuarentena y recibos originales como evidencia aunque se resuelvan referencias cotejadas. No sumar caja ni recrear pagos.
5. Mantener bloqueo para recibos ausentes/contradictorios o instalación incompleta. Solo después de instalación verificada y lectura financiera actual consistente podría volver la asesoría; recibos históricos por sí solos no acreditan saldo actual. Probar cuotas, interrupciones, concurrencia, recarga, propietarios y pérdida de respuestas en fixture aislado.

## Evidencia confirmada

Fuente `b15b7664ed6235b965ce5be66b26ff0eafd80fc6`, CI48999986877/48999986906 success12/12 intento1. Local20 nuevas y53 dirigidas aprobadas; módulo2969 aprobadas/9 omitidas/0 fallos. Mongo117/117, backend33/33 y Chromium17/17 con390/768/1440 aprobados. [Resultados, SHA, artefacto y límites](evidencias/CUARENTENA_BASE_RECUPERABLE_R270.json). --enforce mantiene exit1; #407 sigue abierto. Sin merge ni Render.
