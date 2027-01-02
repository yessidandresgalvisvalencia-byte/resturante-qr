# R513 — contrato de confirmación de ciclo, sin desbloqueo ficticio

2027-01-02, Colombia. Fuente 2392e3de1ceee541c777e0af303452a96cdbf457, base 1bc33d8518ef7f3d319f98126cbc87540a47fba4; PR389 abierto/sin merge, #407 abierto actualizado2026-10-21, cinco CI fuente success. R511 y límite de R512 releídos, sin AGENTS.md adicional.

Se inspeccionaron cierreCicloTarjetaPersonal.model.js, DeudaPersonal y tarjetaCreditoPersonal.service.js: cierre de solicitud COMPRA/PAGO no acredita extracto/corte bancario; saldo/mínimo/día actuales no identifican ciclo ni imputación de abonos. No convertir esas fuentes en garantía ni reutilizar un pago entre ciclos.

Se versiona CONFIRMACION_CICLO_EXIGIBLE_TARJETA_V81.md: entrada estricta/declaración del propietario diferenciada de verificación bancaria, mínimo versus total, identidad/referencias/revisión, idempotencia, unicidad y CAS/snapshot, metadata sin efecto en caja, invalidación por compensación posterior, Home/consumidores/UI y aceptación de recuperación/roles/backup. Es diseño previo al flujo, no bloque funcional implementado ni autorización para desplegar. No se crea modelo, ruta, colección, pago o botón de override.

Validación documental: contrato especifica explícitamente qué existe y qué no, ocho criterios verificables y secuencia de implementación; no se repiten tests nominales porque no cambia código. Publicar dos archivos por lease y cotejar blobs; CI documental exacta posterior en PR389. No heredar verde del padre.

Siguiente: cerrar CI documental y mapear recibos/pagos/revisiones reales al contrato, luego implementar lote completo con pruebas normales/fallos/concurrencia e integración antes de dar por entregada confirmación. R511 sigue bloqueando tarjeta hoy sin evidencia; no declarar solucionado el desbloqueo. Gates operativos #407 y permisos de Render pendientes. Sin merge a feature ni Render/main/Empresarial/Blushéa, datos reales, costos ni gates relajados.
