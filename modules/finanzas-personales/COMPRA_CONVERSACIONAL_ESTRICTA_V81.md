# Compra conversacional con contrato estricto — r365

26-dic-2026 Colombia. Entrada remota `aa210bf9ad99960d5a2e0efce1625207d4c7f3e4`, árbol `fc94d109c982a34cf0ce01a6c0680e6c55221190`; base real feature/finanzas-personales `1bc33d8518ef7f3d319f98126cbc87540a47fba4`. PR389 abierto/no integrado, #407 abierto sin actualización externa nueva. CI de entrada:52047862329/52047862357/52047857798/52047862363,17 jobs success/intento1. Instrucciones, checkpoint r364 y pendientes revisados; no AGENTS.md físico encontrado. Scope sólo Personal, sin cambios de main/Empresarial/Blushéa.

## Hallazgo y bloque

Un bloque funcional: reparar entrada/ruteo de consulta de compra hacia el evaluador determinístico existente. consultaPersonal enviaba credito:null para una compra sin financiación, incompatible con la validación estricta que exige omitir ese campo; daba400 antes de consultar saldo. Además, resolverDeuda se ejecutaba antes y podía interpretar crédito/cuotas de una nueva compra como referencia a deuda existente. Baseline de cuatro pruebas:0 aprobadas/4 fallos; dos400 por credito:null y dos desvíos detectados hacia resolver de deuda. No se atribuyen movimientos o pérdida de datos reales a este defecto.

No relajar gastoInteligentePersonal.service.js, su reserva GMF, ingreso futuro/importe, obligaciones, conciliación, snapshot o captura estable de entrada. La corrección está en el productor: compras explícitas (puedo comprar/me conviene comprar/vale la pena comprar) tienen prioridad antes de resolver una deuda. Preguntas generales sobre deuda, abonos y Disponible Hoy conservan su ruteo. La rama de compatibilidad posterior delega al mismo adaptador; se elimina el productor duplicado que pasaba null.

## Comportamiento y aceptación

C1 nuevo consultaCompraPersonal.service.js identifica un único importe COP explícito y separa precio de intereses/cargos por etiqueta. Reutiliza importeExacto existente (BigInt, sin redondear); admite pesos/COP/$, lucas/mil/palos y decimales exactos representables. Bare100, negativos, signos, exponentes, tokens incrustados, separadores ambiguos, fracciones de peso, aproximaciones o precios alternativos requieren aclaración. No usa el primer número del texto como precio. Expresiones no reconocidas se confirman, no se inventan.

Si se menciona financiación se exigen intereses totales y cargos totales exactos, incluido0 explícito, y un solo número entero de cuotas1–600. No convierte una tasa porcentual a costo total, ni cargos desconocidos a0, ni consulta otra deuda para completar condiciones. Tarjeta débito explícita/sin crédito no crea campo credito. Mencionar cuotas no convierte compra discrecional en obligación; sólo se reconoce lenguaje explícito de obligación y se respeta la negación probada. No acredita urgencia ni contrato.

Si faltan datos: FALTAN_DATOS_COMPRA con enum de faltantes, tres líneas/una acción, sin consultar el snapshot ni devolver cupo o cifras inventadas; no vuelve a pedir precio conocido. Si la entrada está completa: C2 usa G.evaluar real con dueño recibido del JWT; costos/fechas/caja/GMF se validan allí. C3 conserva explicación del consumidor. CABE sigue siendo simulación condicionada, no autorización de crédito, garantía de ingreso, creación de deuda o cobertura de cuotas futuras. Fallo de fuente no se transforma en CABE. Sin escritura financiera, contexto o borradores desde este adaptador/consulta; el resto de la conversación conserva su gestión propia de turnos.

Aceptar con pruebas de compra normal/financiada, precio y crédito incompletos/ambiguos, cero explícito, unidades colombianas, cuotas antes del precio, fuentes no conciliadas/error real, consumidor null todavía rechazado, prioridad frente a deuda y preservación de respuesta específica por master. Ruta /consulta real extraída usa sólo identidad JWT; no se confunde campo usuarioId del cuerpo con dueño.

## Pruebas e integración

38 pruebas nuevas, suite dirigida final79/79,0 fallos/omisiones/cancelaciones,504.160173ms; incluye entrada estable/explicación protegida/deuda/Disponible/master existentes. Baseline inicial de arnés fue ajustado antes del producto para permitir resolverDeuda no aplicable y reproducir los400 reales; los cuatro casos continuaron fallando. No se eliminan aserciones o casos para aprobar.

Se amplía el helper existente comprasAutorizadas, sin cambiar el backend protegido o sus32 escenarios/33 TAP. Exige contra Mongo real autorizado: Q.consultar sin crédito, crédito con costos completos, incompleto, otro propietario y crédito con préstamo previo; mismo saldo/deducción/GMF y comparación exacta. Captura antes/después de cuentas, calendario, transacciones, outbox, préstamos, contexto y borradores para comprobar conservación. Sólo datos sintéticos del fixture existente. El helper no crea índices, migra, borra o repara datos reales. Este resultado nativo y CI del SHA publicado quedan pendientes hasta observarlos.

## Publicación, siguiente paso y límites

Publicar lote coherente sólo en integration/fp-hormiga-clasificacion-credito-v81 con padre remoto esperado, expected_sha/force:false y árbol preparado/remoto igual. Releer HEAD de PR y base para no pisar concurrencia. Exigir todos los workflows del SHA fuente y del checkpoint documental posterior; conservar cualquier fallo, no aumentar límites ni omitir gates. Mantener código protegido, budgets120000/180000ms, casos, concurrencia y autenticación.

Después de CI: cerrar con SHA/árbol, runs/jobs/TAP y marca FP_COMPRA_CONVERSACIONAL_ESTRICTA en original/candidato por evento; no sumar duplicados como certificación independiente. Revisar cotizaciones y mensajes sin ampliar interpretación de tasas o registrar una compra implícita. No repetir las herramientas de CPU ya cerradas: estabilidad/causa de timeout permanece no acreditada.

#407/operación pendientes: custodio independiente real, copias durables independientes/retención/acceso/claves separados, roles/índices efectivos productivos, restauración aislada con RPO/RTO, históricos/migración y aceptación de interfaz/dispositivos. Render requiere workspaceId confirmado antes de inspección; no seleccionar arbitrariamente ni consultar credenciales. Sin merge a feature/main o despliegue parcial, sin datos reales alterados ni servicios/facturación nuevos. Tarea activa sujeta a disponibilidad de entorno/servicios; sin promesa de ejecución ininterrumpida.
