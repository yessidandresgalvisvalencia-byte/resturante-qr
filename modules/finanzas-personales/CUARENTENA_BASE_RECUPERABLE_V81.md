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
