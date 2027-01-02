# R511 — vencimiento de tarjeta hoy, sin autorización por rollover

2027-01-02, Colombia. Fuente 7ef6b8cfb7af179ab134367889012a997da70661, base 1bc33d8518ef7f3d319f98126cbc87540a47fba4; PR389 abierto/sin merge, #407 abierto actualizado2026-10-21. Cinco CI fuente success; R510/R504 releídos, sin AGENTS.md adicional.

## Problema y alcance

R510 reprodujo diaPago2 al2ene07:00 Bogotá calculado como2feb. Helper nuevo conserva fecha civil de hoy durante todo el día colombiano; sólo avanza mes después de terminar ese día, manteniendo ajuste de fin de mes. No inventa hora límite bancaria:05Z representa inicio civil, no compromiso de pago a esa hora. No basta cambiar fecha porque detalle estricto usa instantes: se agrega tarjetasHoySinConfirmar en asesor para tarjetas activas con saldo seguro>0 y día civil de pago hoy. Esa condición bloquea aptoParaDisponibleHoy, deja disponibleHoyMinor y GMF autorizados null, decisión financiera sin cupo y mensaje claro de verificar ciclo/pagos sin registrarlos otra vez. No se considera atrasada ni pagada.

Consumidor conversacional rechaza lista no vacía o malformada incluso si alguien entrega apto=true contradictorio. Campo opcional conserva snapshots históricos/fixtures que no lo contienen; Home nuevo siempre lo emite. Identidad JWT y sesión snapshot existentes sin cambios. No escrituras a tarjetas, saldos, fuentes o pagos.

## Aceptación y pruebas

19/19 dirigidas,0 fallos/cancelaciones/omisiones,478.674563ms bajo Node20: Home snapshot/errores/reintentos/dueño conservados; nueva prueba Home real con modelos controlados verifica flag, cupo null, decisión monto0, acción y fuente intacta. Cuatro casos nuevos de helper/consumidor incluyen todo el día desde05Z hasta04:59:59 siguiente, siguiente día, bisiesto/fin de año, saldo0/inactiva/otro día, inválidos y contradicción de evidencia; fixture autorizado sin pendiente conserva autorización. Sintaxis y diff check aprobados. La fixture Home también contiene otros bloqueos: no se presenta como demostración integral de cupo positivo anterior ni como validación productiva; R510 demuestra rollover y los tests acreditan contrato conservador nuevo.

## Límites y continuidad

No se implementa en este lote una prueba bancaria de pago/ciclo que desbloquee hoy una tarjeta con saldo rotativo positivo; un abono no demuestra por sí solo ciclo cubierto. Puede permanecer bloqueado durante el día aunque la persona informe pago, hasta incorporar evidencia de ciclo verificable en un flujo separado. No se exige pagar otra vez ni se modifica saldo para desbloquear. Tampoco se certifica identificación de todos los ciclos pasados de tarjetas a partir de diaPago. Verificaciones operativas #407 pendientes.

Publicar seis archivos exclusivamente personales por lease/force:false y cotejar blobs. Confirmar CI del SHA publicado y resolver regresiones sin relajar gates antes de declarar bloque cerrado. Resultado posterior en PR389; no heredar verde. Próximo revisar suite completa y si hay necesidad de flujo de confirmación de ciclo documentar sus fuentes/idempotencia antes de implementar, no inventar acuse o garantía.

Sin merge a feature, Render, main/Empresarial/Blushéa, datos reales, gastos o cambios a gates.
