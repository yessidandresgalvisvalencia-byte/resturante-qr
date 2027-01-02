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


## Revisión de aproximaciones Unicode antes del cierre

La revisión del primer SHA fdbfd6727a1070989f28e1e8d070d2bd014dc6f7 reprodujo un caso adicional: «por ahí 100 mil» podía producir CABE en el fixture por usar límites ASCII alrededor de ahí. Con39 pruebas:38 aprobadas/1 fallida, sin omisiones; se conserva la reproducción. El rechazo pasa a límites Unicode y cubre además calificadores comunes como casi/alrededor de y la aproximación después del precio. Son reglas lingüísticas acotadas, no comprensión universal ni una cotización contractual verificada.

Cuatro regresiones adicionales,42 nuevas en total; dirigida final83/83,0 fallos/omisiones/cancelaciones,491.632876ms. No se cambia C2, sus datos financieros, límites o fuentes. Esta corrección se publica como hijo del primer SHA con lease, sin reescribir su historia; se exige CI completo del nuevo SHA, no se atribuye el CI anterior al cambio. El cierre registrará ambos estados y el SHA realmente aprobado.


## Fallo de CI del primer SHA conservado

fdbfd6727a1070989f28e1e8d070d2bd014dc6f7: V81 push52053033084 falló en candidato HTTP/job160948318692. Backend Chromium/HTTP/Mongo alcanzó120000ms:33 TAP/30 aprobados/3 cancelados (padre y dos hijos CONSTANCIA_HISTORICA_ANULADA/CORREGIDA),0 fallos de aserción; no es aprobación. Medición observada120093.385486ms/6363 solicitudes/abortada. Módulo4839 aprobadas/9 omitidas, Mongo117, transporte/selector8 y preflight15 pasaron en ese job. Los otros24 jobs aprobaron, incluido V81 PR52053039826; no afirmar que el primer SHA estuvo completamente verde. Se corrigió una actualización pública que había dejado de vigilar el candidato HTTP.

No se atribuye el timeout a la compra conversacional ni se declara corregido por el ajuste Unicode: son asuntos distintos. Se conserva el fallo y el presupuesto120000ms. La corrección funcional de aproximaciones tiene reproducción propia39/38aprobadas/1fallida y requiere nuevo SHA/CI completo. No se reensaya el job anterior para obtener verde, no se retiran casos o amplían gates. Estabilidad temporal sigue pendiente; ningún resultado habilita producción sin los criterios operativos #407.


## Tokens completos y moneda COP antes del cálculo

Revisión de3f3184cb693f32d9f5aac062cb0b543b83cb49aa: el extractor podía aceptar sólo el prefijo de $1e3/$100/2 y tratar $100 dólares como100 COP. Reproducción pura registró completo:true con1/100; no se trató de datos de un usuario. Se exige frontera completa del token y se rechazan operadores adyacentes en vez de calcular expresiones ambiguas. No se convierte ninguna moneda ni se toma una tasa de cambio.

Monedas declaradas distintas de COP próximas a importes/en contexto de moneda, nombres comunes y cripto reconocidas requieren IMPORTES_EN_COP. Códigos se contrastan con catálogo Intl.supportedValuesOf('currency'); si no está disponible/importable, la compra falla cerrada sin impedir importar el módulo. Fuente primaria del API: https://tc39.es/ecma402/#sec-intl.supportedvaluesof (consultada26-dic-2026); la lista depende del runtime, no es cotización ni reconocimiento universal de lenguaje. Se conserva la gramática acotada y se pide aclaración ante los casos rechazados. Compatibilidad Node20 y catálogo real deben aprobar en CI.

Ocho regresiones adicionales:50 nuevas en total y91/91 dirigidas,0 fallos/omisiones/cancelaciones,504.497657ms. Incluyen precios extranjeros $100 dólares/$100USD/$100 USD/$100 ZAR, expresión/operador parcial y catálogo ausente vía módulo aislado; no se alteran G.evaluar, ledger o fuentes. Se añade rechazo de moneda extranjera al helper nativo antes del cotejo de conservación. El SHA3f3184c ya completó sus cinco workflows en success/intento1; ese CI no se atribuye a esta nueva corrección. El siguiente hijo debe pasar CI exacto completo y conservar los fallos anteriores, no habilitar Render.


## Cierre verificado de la fuente r365

Fuente5b11fc19e347e83600f9b0c2d14f5e13acf434de/árbola7e8681e29009488abc728abb52f53180d6a9c01: cinco workflows y25 jobs success/intento1. V81 push52056254980/PR52056259129, Seguridad push52056254982/PR52056259241, Gate52056259131. Módulo4860 tests/4851 aprobadas/9 omitidas/0 fallos/cancelaciones. Originales160958658483/160958672109 y candidatos HTTP160958658427/160958672103 comprobaron marca conversacional y117/8/33/15 aprobadas, sin fallos/cancelaciones/omisiones. Gate160958672178 identifica fuente5b11fc1,819/3 omitidas y ledger2. SHA3f3184c también tuvo25 jobs success/intento1; el fallo fdbfd67 se conserva y su causa temporal sigue pendiente. Detalle trazable en evidencias/COMPRA_CONVERSACIONAL_R365.json y CHECKPOINT_R365_V81.md. Verificar además CI propia del hijo documental; estos resultados no habilitan producción ni resuelven #407.
