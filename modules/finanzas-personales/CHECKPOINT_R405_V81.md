# Checkpoint r405 — ensayo Mongo autorizado de cierre y recuperación
28-dic-2026 Colombia. Padre757656d7b365e22b534d8d0d094a40743b49267c remoto;PR389 abierto hacia feature/finanzas-personales base1bc33d8518ef7f3d319f98126cbc87540a47fba4. Instrucciones/r404 revisados. #407 abierto,sin evidencia externa nueva.

CI padre5workflows/25jobs success intento1:52391988575/52391988684/52391995588/52391995705/52391995590. Componente cierre r404 incluido,sin reintentos ni gates debilitados;eso no prueba carrera cierre-envío atómica o producción.

Añadido ensayo en preflight nativo existente (no cambios de código productivo):3eríndice parcial único usuarioId+cierreDe en origen sintético previamente vacío;12cierres mismo dueño+sesión+clave deben converger1evento,registro total2. Reintento mismo cierre mantieneID,autorizar apertura cerrada409. BSON apertura antes/después byteidéntico. Insertmanual de segundo cierre con otra clave/IDdebe fallar11000 por índice Mongo real,no stub. Apertura+cierre capturados yrestaurados sólo cuarentena,fuente yambos BSONidénticos;marca FP_CIERRE_SESION_V39_MONGO después del cotejo.

Fixture actual4activos+2registros sesión=6documentos,69colecciones. Informes/recaptura cuentan6,conteos de activoslegado3del dominio mantienen3. Se preservan pruebas/errores de archivo/cancelación/reintento no destructivo,roles separados yCLI. No añadir cierre después de snapshotesperado ni alterar fuentes durante cotejos. No se crean bases nuevas fuera de fixture,ni se usa producción.

Regresión local captura→archivo usa dos escenarios parametrizados:sin cierre5documentos ycon cierre6. Ambos mantienen inode/bytes/fuente al repetir.32/32pass,0fail/cancel/skip,1135.274304ms (compatibilidad7,cierre5,sesiones10,archivo10);sintaxisfixture node--check aprobada. No mongod/CI nativo ejecutado localmente;ensayo real añadido PENDIENTE CI del SHA publicado. No afirmar bloqueo11000real observado hasta log/marker/TAP. Un caso adicional parametrizado,no bloque completo del asesor por conteo.

Criterios siguientes:4preflights15/15 ymarca de cierre,4backends117/8/33/15,CI exacta ycompatibilidadV38sin cambios;si falla leer caso real sin reintentos ciegos. Luego definir serialización/transacción de cierre con envío/captura yprobar carrera atómica antes de API/cliente. Autorizar actual sólo observa cierre,no evita que captura previamente autorizada compita;NO integrar aún. Recuperación explícita/reapertura idempotente pendiente,conservar originales yeventos;no reescribir hashes/recibos/turnos oinventar sesión histórica.

Roles del fixture son sintéticos,no acreditan appinsert-only de sesiones ni roles productivos;autenticación esfixtureverificado,no HTTP/JWTreal. #407 requiere custodio independiente real,copias/retención/acceso,restauración aislada RPO/RTO,roles/índices productivos,seguridad/concurrencia/idempotencia/migración/dispositivos. No afirmar aislamiento general completado.

Publicación integración con base_tree/padre remoto yexpected_sha/force:false. Sin merge feature/main,deploy/inspección Render,datos reales alterados/borrados/restaurados,costos/servicios nuevos,Empresarial/Blushéa ogates/workflows/budgets/concurrencia/autenticación modificados.
