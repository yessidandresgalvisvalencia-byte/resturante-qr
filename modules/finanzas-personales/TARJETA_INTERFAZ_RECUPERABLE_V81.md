# Tarjetas: formulario, pendientes y confirmación recuperable — V81, r188

## Corte y alcance

3 de diciembre de 2026, Colombia. HEAD real `4a08423a6e38ff2eef3cd7c08c31ef2be9663b71`, árbol `fbaeff83e8639cbb6fa081af6823ff74a7b2fad9`, integración `integration/fp-hormiga-clasificacion-credito-v81`. Base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR #389 abierto/no fusionado; #407 es issue abierto/cuatro comentarios, no PR. Fetch confirma HEAD; merge-tree contra base sin conflictos. Revisados README/matriz/informe r187 e instrucciones; no AGENTS.md encontrado en módulo/checkout/ancestros consultados.

Un bloque funcional: interfaz de compra/pago de tarjeta con consulta de tarjetas propias, confirmación humana y solicitud conservada antes del POST. Recibo se valida y conserva localmente antes de liberar pendiente; GET y reintento explícito usan referencia/cuerpo originales. No completa compensaciones de deuda/cupo, cierre de solicitudes no aplicadas, copia independiente ni aceptación de dispositivos/producción.

## Criterios de aceptación

1. Consultar tarjetas propias activas COP con límite100 y validación de identidad/saldo/cupo; no elegir deuda arbitraria ni inventar saldo. Formulario exige selección consultada en la sesión, importe entero positivo, concepto, fecha/hora real no futura colombiana y nombre de cuenta explícito para pago. Compra conserva el contrato sin salida de caja.
2. Confirmación humana antes de POST, header tarjeta_… estable y cuerpo explícito. Doble clic en vuelo no envía dos veces. Tras éxito, botón queda deshabilitado hasta edición para otro hecho, conservando campos y recibo; no convertir el segundo clic rápido en otra intención.
3. Control conserva path/body/clave/huella antes de enviar. Reinicio del módulo recarga originales; cuerpo distinto o otra intención mientras hay pendientes se bloquea. Reintento idéntico usa clave original; errores HTTP, respuesta perdida o falta de almacenamiento mantienen pendiente, no lo limpian automáticamente.
4. Recibo debe ligar dueño/tipo/ruta/método/deuda/clave/huella y formatos de hash/transacción a solicitud conservada. Huella se recalcula del cuerpo. Guardar página de recibo con solicitud original y respuesta original, verificar escritura y vigencia/control antes de resolver su pendiente.
5. Consulta de pendientes es GET; reintento POST requiere acción/confirmación explícita con misma referencia y cuerpo. GET404/error/recibo distinto no autoriza otra clave ni resuelve pendiente. Lecturas/respuestas tardías de otra sesión no pintan ni recargan esa vista.
6. Capacidad local finita100 recibos/1MiB; corrupción/agotamiento/cuota de almacenamiento no poda ni reemplaza originales. Cambio de control durante verificación asíncrona impide enviar una nueva tarjeta. Validación de normales/fallos/recarga/aislamiento/API+backend y ensayo autorizado preparado.

## Implementación e integración

`GET /tarjetas` usa listar de tarjetaCreditoPersonal: filtro de propietario/tipo/activa/COP, orden y límite101/maxTimeMS5000, falla si supera100 o encuentra identidad/dinero/nombre incompatibles. DTO solo ID/nombre/saldo/cupos. Es lectura de registros, no certificación bancaria ni consejo de gasto.

`finanzas-personales-tarjetas.js` monta formulario personal con creación segura de nodos/textContent, selección en Map ligada a sesión, fecha datetime-local interpretada UTC−5 y verificación de redondeo de Date. No genera fecha por defecto. Conserva campos ante pérdida de respuesta; separa compra de pago y requiere cuenta del pago. Mensaje aclara que registra un hecho y no realiza operación bancaria. Limpieza de vista al cambiar sesión borra solo UI, nunca pendientes/recibos conservados del dueño.

`finanzas-personales-control-mutaciones.js` reconoce tarjeta_, valida solicitud al admitir/recargar y guarda su cuerpo. Exige página de recibos verificable antes de iniciar; bloquea nuevas intenciones durante incertidumbre y detecta revisión cambiada durante await. Receipt validator compara propietario/campos/huella recalculada. confirmarTarjeta almacena originales canónicos en `gruk.fp.tarjetas.recibos.v1:<usuario>` y verifica readback antes de resolver el control; fallo parcial conserva pendiente y permite converger después con el mismo recibo. No trata una copia local como evidencia de saldo actual.

`api` del frontend exige recibo vinculante antes de aceptar POST; finaliza operación como incierta y solo resuelve cuando confirmarTarjeta conserva su recibo. Rechazos no borran pendientes de tarjeta. Una respuesta con otro dueño/deuda/operación/huella o sin ok:true falla. La actualización de Home sigue bloqueada por control pendiente; GET de recibo no repite el movimiento.

HTML añade exclusivamente el formulario dentro de Deudas personales y carga el módulo antes del script principal. Cambian versiones de caché de control/main/nuevo módulo para servir ese contrato; no se modifica el selector empresarial ni lógica de Empresarial/Blushéa. El script principal monta/entra/limpia el módulo junto al ciclo de sesión personal.

## Evidencia local

Quince pruebas nuevas en tarjetaRecuperableFrontend.test.js: conservación y recarga de solicitud, recibo antes de liberar, rechazo de identidad/ruta/deuda/tipo/huella/hash/estado actual, reintento con clave original/rechazo preservado, fallo de almacenamiento y convergencia, sesión/control alterados, página corrupta/llena sin poda, otras intenciones bloqueadas/aislamiento de dueños, formulario/consentimiento/doble clic, fechas/importes inválidos/pérdida sin borrar campos, respuestas/listados tardíos, GET vs reintento explícito, listado filtrado/capacidad/importe, API y backend reales con persistencia simulada tras commit sin respuesta y recarga, API inválida/cuota/sesión sin liberar, y carrera de otra mutación durante revisión de historial. La prueba del formulario también comprueba que el clic posterior al éxito no envía otro POST.

Dirigidas con regresión del panel:44/44 aprobadas,0 fallos/omisiones/cancelaciones,604.60561ms. Suite `node --test test/finanzas-personales/*.test.js`:2055 casos,2046 aprobados,9 omitidos,0 fallos/cancelaciones,23926.957415ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,3601.625911ms. Sintaxis de módulo/control/helper y git diff --check correctos. Omisiones no equivalen a aceptación; tiempos locales no acreditan escala.

Pruebas DOM usan fixture sintético y API principal real en VM; para pérdida tras commit se ejecuta backend r187 real con modelos/transacción simulados. No acredita navegador real, replica set, permisos DB ni dispositivo. Helper tarjetaControlAutorizado, ya integrado al fixture Mongo r187, ahora consulta listado propio/ajeno y aplica control frontend real a GET de recibo real, verificando caja/fuentes sin cambios y marcador FP_TARJETA_INTERFAZ_RECIBO. Preparado, **no ejecutado aquí contra Mongo**.

## Límites de recuperación y siguiente paso

Pendientes y recibos locales viven en sessionStorage de esta pestaña por propietario. No se borran por rechazo, recarga del módulo o cierre de sesión; perder almacenamiento/pestaña puede perder referencias locales. El servidor conserva recibos r187, pero esta página no es backup independiente, cifrado portable ni listado completo de recibos de servidor. No prometer recuperación garantizada.

La capacidad100/1MiB se comprueba antes de nuevos envíos y al confirmar; no hay limpieza ni archivo automático. Falta archivo/exportación/importación protegidos y recuperación de referencias fuera de la pestaña. Pendientes anteriores sin cuerpo conservado no se rellenan ni descartan automáticamente: requieren revisión explícita/adopción de evidencia del servidor antes de confirmar o cerrar. GET404 mantiene solicitud; falta cierre sin aplicar con prueba/recibo propio. No resolver esos casos borrando el control o inventando datos/fechas/claves.

El recibo confirma una operación histórica, no saldo actual. El frontend valida su vínculo/formato y confía en endpoint autenticado que verifica evidencia; no recalcula el hash de fuentes privadas ni sustituye ancla independiente. Para nuevo hecho posterior debe editar/revisar datos y confirmar intención nueva; no reusar otra clave para salir de incertidumbre. Consultar tarjetas no autoriza gasto.

1. Retomar este informe/matriz/instrucciones, HEAD/base/389/407/CI exacta y lease sin concurrencia. Priorizar compensaciones de tarjeta que coordinen deuda/cupo/caja, y cierre/adopción de solicitudes antiguas/no aplicadas con evidencia. Revisar callers de aprobación e inventario total de escritores.
2. Completar archivo/copia portátil y recuperación de referencias de tarjeta preservando originales, retención finita, dueño, cifrado y verificación servidor; no limpiar para liberar capacidad. Ejecutar fixture Mongo autorizado y navegadores/dispositivos reales380/1280/Safari para este formulario/diario.
3. Validar compatibilidad de versión de frontend/backend, permisos/índices, carga/concurrencia y protección/restore independientes antes de reservas reales o liberación. Simulaciones/recibos de tarjetas no habilitan reservas de metas.

## Bloqueos de liberación

Actions REST del padre exacto sin filtro de evento: total_count0,workflow_runs[]. Causa no acreditada; workflows activos observados r182–183 no sustituyen CI del SHA. Sin dispatch nuevo expuesto ni run fallido exacto que reintentar; gates intactos. Exigir tres workflows/13jobs y evidencia Mongo110/Chromium33 del SHA exacto sin fallos/omisiones/cancelaciones.

Mongo mantiene bloqueo evidenciado en evidencias/MONGO_ARRANQUE_LOCAL_R172.json: arranque auth/loopback exit100/open:Operation not permitted antes de conexión. No repetir idéntico ni eludir permisos; requiere entorno autorizado o diagnóstico del operador. Node24/Mongoose9/driver7 locales no acreditan Node20/Render. #407/custodia/anclas/auditoría independientes reales, roles/índices/validadores/credenciales separados, backups/retención/accesos/restore aislado/RPO-RTO, migración histórica, seguridad/concurrencia/carga, UI/dispositivos/compatibilidad/informe final siguen pendientes.

Aceptación global pendiente; tarea activa con trabajo independiente. Solo GitHub personal; sin merge a feature/main, Render parcial, Empresarial/Blushéa, usuarios reales, operaciones destructivas ni costos nuevos. Sin certificaciones/garantías inventadas. SHA/árbol/evidencia de publicación quedan en checkpoint descendiente.

## Publicación trazable r188 — 3 de diciembre de 2026, 20:02 Colombia

Código publicado: `312bc753c2b5318f6ade1de8131985376b1f0c47`; padre `4a08423a6e38ff2eef3cd7c08c31ef2be9663b71`; árbol `499831b3336fb2964f62c4f052ad8f4f7f04483a`. Los diez archivos del lote coinciden por árbol Git local/remoto. Actualización de integration/fp-hormiga-clasificacion-credito-v81 con expected_sha del padre y force:false, confirmada. Base feature/finanzas-personales permanece `652126a03f19fbec3c529cad1e84bff11cd3699e`.

A las 2026-12-04 01:02:41 UTC (3 dic20:02:41 Colombia), GET Actions REST sin filtro de evento para ese SHA respondió `{"total_count":0,"workflow_runs":[]}`. No equivale a CI verde ni a un fallo diagnosticado. Pruebas locales y omisiones constan arriba; Mongo autorizado, navegadores/dispositivos y requisitos externos pendientes. No se cambió ningún gate ni se desplegó. Este registro genera un checkpoint hijo exclusivamente documental; verificar su HEAD y Actions exactas antes de retomar los siguientes bloques descritos arriba.
