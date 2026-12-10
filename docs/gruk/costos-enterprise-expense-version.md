# GRUK V2000 - Version analitica de Gasto

## P0-01O

Un cambio acreditado exclusivamente como cambio
del estado de pago no invalida la distribucion
analitica del gasto.

El marcador privado _grukCostosVersionPago
conserva la version analitica anterior y la fecha
exacta de la actualizacion de pago.

La actualizacion de pago utiliza compare-and-set
sobre empresa, sede, estado y updatedAt.

No se modifica el importe del gasto.

Se conservan los eventos financieros existentes.

Si otro escritor actualiza updatedAt, el marcador
anterior deja de ser aplicable automaticamente.

## Compatibilidad

Los registros sin marcador utilizan updatedAt.

No se reescriben gastos historicos.

No se alteran las evidencias de distribucion.

Las modificaciones externas que no actualicen
updatedAt requieren controles adicionales.

La entrega de eventos financieros no constituye
todavia un outbox transaccional certificado.

La API productiva permanece desactivada.
