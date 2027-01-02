# Confirmación del ciclo exigible de tarjeta — contrato pendiente de implementación

2027-01-02. Fuente inspeccionada 2392e3de1ceee541c777e0af303452a96cdbf457; PR389, integración personal→feature/finanzas-personales. No autoriza producción. R511 mantiene bloqueo conservador de hoy hasta contar con esta evidencia. Este documento diseña un flujo completo: no declara rutas, modelos ni interfaz ya implementados.

## Semántica de fuentes

cierreCicloTarjetaPersonal.model.js guarda cierre de solicitud COMPRA/PAGO con originalSolicitudId y reciboOriginalHash. Su nombre no acredita corte bancario, monto exigible ni imputación mensual. DeudaPersonal contiene saldo, mínimo, diaCorte y diaPago actuales; no es extracto histórico inmutable. Un abono reduce saldo, pero no demuestra por sí solo qué ciclo cubre. No reutilizar un cierre de solicitud como extracto.

La fuente nueva debe ser una declaración explícita del propietario, identificada como DECLARACION_PROPIETARIO, no VERIFICACION_BANCARIA. Debe distinguir mínimo exigible y pago total del extracto: cubrir mínimo no significa liquidar deuda ni evitar todos los intereses. No generar esos importes con IA, saldo actual, cuotas de otro mes o reglas inferidas. No cargar archivos bancarios con datos sensibles sólo para simular evidencia externa; la incorporación de documentos requiere diseño separado de acceso y retención.

## Entrada y recepción

Identidad exclusivamente del JWT; tarjeta propia existente. Entrada exacta sin campos extra: tarjetaId, fechaCorteCivil, fechaVencimientoCivil, claseExigible (MINIMO o TOTAL_EXTRACTO), montoExigibleMinor entero seguro no negativo, moneda COP, referenciasPago y confirmacionExplicita true; clave idempotente en header y revisión esperada de fuentes. Fechas civiles estrictas verificables en Bogotá, corte no posterior al vencimiento; no normalizar días imposibles ni trasladarlos de mes. El corte y el vencimiento se informan explícitamente, no se deducen sólo de diaPago/diaCorte actuales.

Cada referencia identifica un pago original propio, tarjeta y ciclo; nunca recibe un importe para sobrescribir el original. Rechazar IDs repetidos, pagos ajenos, de otra tarjeta, anulados, huérfanos, no confirmados o con integridad no verificable. Fuente de monto y fecha del pago: lectura compensada/auditada existente, no body/IA. Cero exigible sólo se acepta como declaración explícita con procedencia y no convierte deuda total en cero.

Recibo y auditoría append-only del propietario, hora/contexto servidor y versión de contrato; conservar solicitud original y huellas verificables según patrones existentes. Reintento misma clave/mismo contenido devuelve mismo recibo; contenido diferente409. Dos solicitudes concurrentes del mismo ciclo/estado no crean dos confirmaciones vigentes ni reutilizan pagos. No prometer detección de alteraciones fuera de las credenciales/roles realmente verificados.

## Imputación y atomicidad

Identidad del ciclo: propietario+tarjeta+corte+vencimiento+clase, con política explícita que impida doble cobertura incompatible entre MINIMO/TOTAL_EXTRACTO. Elegir una declaración vigente por revisión y eventos sucesores; una corrección conserva el original, sin UPDATE/DELETE del historial. La unicidad y revisión deben probarse con MongoDB real antes de activar escritura.

Un mismo pago no se atribuye íntegramente a dos ciclos. Si se permiten repartos, se diseñarán asignaciones enteras explícitas cuya suma no supere monto original vigente; no introducir reparto implícito en primera versión. Primera versión debe rechazar pago ya imputado a otro ciclo, en vez de duplicar cobertura.

Transacción snapshot y CAS de revisiones de tarjeta/ledger/eventos vigentes, siguiendo coordinación existente. Confirmar ciclo es metadata de evidencia: NO registrar otro PAGO_DEUDA/GASTO, NO incrementar/decrementar cuenta o saldo de tarjeta, NO volver a emitir recibo monetario ni reabrir operación financiera original. Comparar fotos de caja, tarjeta, pagos y originales antes/después, incluidos fallos/reintentos.

Si una compensación posterior anula/corrige/restaura un pago referenciado, la lectura debe invalidar o recalcular cobertura contra originales/eventos vigentes en el mismo snapshot. Un recibo antiguo es histórico, no autorización perpetua. No borrar declaración ni reparar cadena para hacerlo coincidir.

## Consumo en Home y asesor

C2 determina cobertura exacta sólo con declaración vigente y pagos verificables no reutilizados; resultado registra tipo/procedencia y limitaciones. C3 no hace sumas. Estado sin ciclo o con datos contradictorios conserva tarjetasHoySinConfirmar y cupo no autorizado; no ofrece botón para apagar gate ni sugiere registrar pago repetido.

Sólo una cobertura de ciclo actual verificable permite retirar ese bloqueo específico. Las demás condiciones de saldo conciliado, obligaciones, fecha/importe de ingreso y pruebas de corte siguen obligatorias. No usar cierre genérico de solicitud ni simple saldo menor como prueba. Si el día pasa sin confirmación, no tratar el cambio de calendario como comprobante de pago; diseñar conservación de pendientes vencidos antes de declarar el flujo de ciclos completo.

La interfaz debe mostrar declaración propia versus verificación externa, mínimo versus total, pagos originales seleccionados, confirmación explícita, recibo y estado verificable tras recarga/respuesta perdida. Reintentar conserva clave, nunca duplica caja. Corrección/anulación explícitas del dueño mediante eventos; historial/recuperación accesibles, sin limpieza automática.

## Criterios de aceptación del lote funcional futuro

1. Contrato estricto, fechas/importes exactos y cálculo determinístico; casos normales, cero explícito, inválidos y límites.
2. Escritura/lectura/recibo/historial integrados con autenticación, autorización de propietario, auditoría append-only y no-store.
3. MongoDB real: unicidad, carreras, revisión/CAS, transacción, doble clic/replay/respuesta perdida y rollback de fallo; caja/pagos/originales intactos.
4. Compensación posterior y relectura invalidan evidencia obsoleta; pagos no reutilizados entre ciclos/usuarios/tarjetas/clases.
5. Home/conversación/compra mantienen todos los otros gates; antes de confirmar rechazan, después usan sólo cobertura verificada.
6. UI real con normal/fallo/sesión cambiada/recarga y confirmación explícita; no afirmar dispositivos físicos a partir de browser sintético.
7. Índices, validadores, roles y colecciones de respaldo/recuperación/cuarentena actualizados y ensayados sin producir pérdida ni debilitar historia. No migración productiva sin criterios globales y evidencia operativa.
8. CI exacta verde; informe de alcance y límites. Sólo entonces considerar bloque completo. No entrega parcial en Render.

## Secuencia recuperable

Inspeccionar formato real de recibos/pagos y coordinación vigente; mapear campos/fuentes permitidos a este contrato y resolver decisiones de clase/imputación con evidencia técnica, sin inventar datos. Implementar lote completo de servicio, transacción, ruta, UI y recuperación; no empezar por un botón que desactive el bloqueo. No contar componentes aislados como bloques funcionales terminados. Revisar si cada nueva colección requiere cobertura de backup/roles antes de activarla.

Custodio independiente, backup operativo, roles/credenciales productivos, dispositivos/compatibilidad y Render de #407 siguen pendientes. La declaración de propietario no sustituye esos requisitos ni certificación externa.
