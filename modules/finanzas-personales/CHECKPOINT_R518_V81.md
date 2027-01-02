# R518 — Lectura de vigencia en transacción del llamador

2027-01-02, Colombia. Fuente comprobada: `50a82fbfe5965fe59bdfe9f4174cd23dd69414be`; base feature/finanzas-personales `1bc33d8518ef7f3d319f98126cbc87540a47fba4`. #389 abierto/sin integrar, #407 abierto actualizado2026-10-21T00:54:19Z. Cinco workflows de la fuente correctos. Sin AGENTS.md adicional local.

## Alcance y aceptación

`consultarVigenciaPago` admite una sesión externa sólo como opción interna de servidor. Debe estar en transacción activa antes y después de esperar índices. Si se proporciona null, sesión inactiva o interfaz inválida, rechaza400 sin abrir otra. La consulta usa esa misma sesión para originales, cadena/cursor, cierres y recibos de ejecución. No abre/confirma/aborta/cierra una sesión prestada; propaga errores para que el llamador aborte su unidad. Sin sesión externa conserva el snapshot/primary propio anterior.

El llamador externo es responsable de configurar aislamiento snapshot/primary y de contrastar revisiones/CAS dentro de su transacción de escritura; este servicio no modifica sus opciones. Una sesión activa por sí sola no certifica ese aislamiento. El resultado continúa siendo evidencia de lectura, nunca confirmación de una transacción de escritura ni autorización de compra. Ninguna opción de sesión se acepta desde el body/query HTTP. No se habilitan nuevas rutas de escritura, colecciones o declaración de extracto.

## Evidencia

Node20: `vigenciaPagoTarjeta.test.js` y `cicloTarjetaPersonal.test.js`, **23/23,0 fallos,0 omitidas,949.331066ms**. Dos casos nuevos verifican igualdad del resultado, ausencia de sesión adicional, propiedad del ciclo de vida, propagación404/aborto, originales intactos y cierre de transacción mientras espera índices. El helper Mongo autenticado existente incorpora lectura dentro del snapshot del llamador, rechazo de tarjeta ajena y comparación de fotos, con marcador `FP_VIGENCIA_PAGO_SESION_EXTERNA`. No hay Mongo local: su ejecución real queda pendiente del CI exacto tras publicar. No heredar CI de la fuente para declarar este lote aprobado.

## Publicación y siguiente paso

Publicar sólo servicio, prueba, helper y este checkpoint mediante árbol del HEAD remoto y lease; detener ante HEAD/base distinto. SHA publicado y resultados posteriores se registran en #389. Hasta tener CI exacta verde no declarar cerrado este componente. No contar esta preparación interna como el flujo completo de confirmación de ciclos.

Retomar comprobando HEAD/CI y marcador Mongo; después seguir `CONFIRMACION_CICLO_EXIGIBLE_TARJETA_V81.md`: identidad de extracto, declaración mínimo/total, asignación exclusiva de pagos, revisiones/CAS, idempotencia, recibo/auditoría append-only, interfaz y recuperación. Toda confirmación debe releer en su transacción, sin volver a pagar. Añadir cobertura de roles/índices/manifiestos y diagnóstico de outbox en cuarentena antes de nuevas colecciones.

Siguen pendientes evidencias reales de #407: roles productivos/separación de credenciales, custodio independiente, backup independiente/retención/restauración RPO-RTO, dispositivos, compatibilidad compartida y Render. Sin merge, despliegue, cambios de datos reales, main/Empresarial/Blushéa, servicios/costos ni gates relajados. No se afirma seguridad absoluta o recuperación garantizada.
