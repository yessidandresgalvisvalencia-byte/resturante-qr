# Checkpoint R417 — índice de cierre obligatorio al recuperar recibo
29-dic-2026 Colombia. Padre remoto1f8c9d5582840fddc48e060dd4597ec20e28ddd6; PR389 abierto en integration/fp-hormiga-clasificacion-credito-v81 hacia feature/finanzas-personales base1bc33d8518ef7f3d319f98126cbc87540a47fba4. Leídos #389,#407,R416,servicio/tests remotos y log nativo antes de editar. Instrucciones recibidas aplicables; no depender de HEAD/índice local heredado.

## Evidencia de entrada
Cinco workflows padre success: Seguridad52493931691/52493939894, V8152493931639/52493939874, Gate52493939881. Job162398765947 mongo-privileges push success: marcadores FP_RECIBO_JWT_NEGATIVOS_R416 (7casos) y FP_RECIBO_SESION_HTTP_JWT_MONGO_R415, sin escrituras y BSON intacto. Validación JWT real confirmada; no se atribuye remedio de causa raíz de timeouts históricos por CI posterior verde. Issue407 abierto actualizado2026-10-21 sin evidencia externa nueva.

## Corrección y criterios
consultarCierre verificaba índices completos de usuario/sesión y usuario/solicitud pero omitía la protección de un cierre por sesión. Con catálogo incompleto podría devolver recibo como confirmado pese a no acreditar esa unicidad.
Se comparte verificación de catálogo entre cerrar y consultarCierre: índice unique exacto usuarioId:1,cierreDe:1; filtro parcial cierreDe tipo string; sin sparse,TTL ni collation ajena. Las dos rutas verifican además índices completos previos y usan una sola lectura de catálogo por llamada. No se reparan índices ni se cambia almacenamiento. Catálogo inválido503 antes de leer fuentes o escribir; handler existente lo presenta como NO_VERIFICADO sin secretos ni autorización de reenvío.
Compatibilidad operativa: una instalación sin índice de cierre no podrá recuperar un recibo confirmado hasta verificar/provisionar el índice por vía autorizada; no auto-DDL ni backfill. Copias históricas de dos índices conservan lector/restauración previa en cuarentena, no se convierten en sesiones operativas por esta modificación.
No cambia autorizar/emisión,formatos de backup,originales,caja ni pagos.

Aceptación local34/34pass,0fail/cancelled/skipped,385.106816ms en cierreSesionConversacionalPersonal,sesionConversacionalPersonal,repositorioSesionTransaccionalPersonal,reciboCierreSesionPersonal.handler. Nuevo caso parametrizado cubre7catálogos: índice ausente,no único,sparse,TTL,collation ajena,orden de clave invertido y filtro parcial divergente. Rechaza antes de findOne/create y compara fuentes intactas. Regresión de cierre con índice ausente sigue pasando; recibo válido/replay/auth/errores existentes pasan.
Los catálogos alterados son simulados: no prueba cambio real concurrente de catálogo,ni permisos productivos. Ensayo Mongo/JWT existente sigue integrado en CI, sin modificar gates/casos/budgets. No hay Mongo local.

## Plan recuperable
Primero confirmar CI del SHA de este archivo (pieR417 del PR), incluidos marcadores HTTP/JWT/recibo; conservar fallos. No retry ciego ni rebajar autenticación/casos/ampliar tiempos para buscar verde.
Luego recuperación UI durable por clave original sin POST automático,emisión/cierre HTTP con confirmación,pruebas de presupuesto total/resultado incierto/multiproceso,captura/turnos/recibos bajo misma sesión. Timeouts históricos requieren hipótesis/evidencia y no más instrumentación redundante. Gasto inteligente ya revisado R408-R416, no duplicar.
#407/custodio real,backup durable independiente/retención/acceso,restauración aislada RPO/RTO,roles/índices productivos,seguridad/aislamiento/migración/dispositivos siguen bloqueando liberación. No certificaciones externas ni garantías absolutas.
Publicar sólo servicio,test y checkpoint personales por árbol/padre remoto y expected_sha/force:false. No merge feature,main,Empresarial,Blushéa,Render,datos reales,borrados/restauraciones destructivas,costos o servicios nuevos. No contar commits como bloques completos ni declarar toda aceptación terminada.
