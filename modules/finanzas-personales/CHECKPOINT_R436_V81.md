# R436 — frontera mensual de la fixture de imputación
30-dic-2026 Colombia. Fuente bbee14cd3a435f8b9ee81d0736e5b2737c3473ca,PR389 abierto integration/fp-hormiga-clasificacion-credito-v81→feature/finanzas-personales;base1bc33d8518ef7f3d319f98126cbc87540a47fba4. #407 abierto sin evidencia externa nueva. Revisados instrucciones recibidas,checkpointR435,árbol remoto sin AGENTS.md yCI real.
R435 PR52696940203 failure4/8:proxy,Redis,Mongo integración,browser success;root audit,genérica,Mongo privilegios yHTTP failure. Seguridad52696940268/Gate52696940257 success.

## Corrección del diagnóstico anterior
El stack R434 helpers/imputacionPagoAutorizada.js:8:313 apunta a assert.equal(Resumen.resumen(...).cuotasDeuda,100),que empieza en columna306;la aserción de Proy empieza214. R435 atribuyó erróneamente el0 a obligacionesConFechaMinor. La proyección de30d pasó antes del fallo. No está demostrado un defecto contable de producción ni una regresión Mongoose.
ResumenHttpPersonal.adaptar usa Home.mes.cuotasPendientesMesMinor. Home.cuotaDelPeriodo excluye vencimientos fuera de [inicioMesBogota,inicioMesSiguiente). La fixture usa fechaVencimiento=ahora+2d:desde30dic cae1ene,por lo que resumen diciembre debe0 aunque proyección30d debe100. No cambiar producción para incluir indebidamente enero en diciembre.

## Bloque de regresión y aceptación
Fixture mantiene pago100,cuota200,vence+2d,aserción Proy100,DisponibleHoy800 y todas las aserciones de originales/caja/concurrencia/idempotencia/rollback/roles. Resumen recibe corte capturado ahora y espera100 sólo si año/mes colombiano del vencimiento coincide con corte;en otro mes espera0. No cambia fecha artificialmente ni hace valor esperado siempre0. Helper de expectativa valida fechas/importe;no se usa en aplicación.
10regresiones nuevas con fechas fijas:28/29/30dic,1ene,27feb no bisiesto,27/28feb bisiesto,04:59:59/05:00UTC fronteraBogota yentradas inválidas. Comparan expectativas independientes100/0 con cuotaDelPeriodo/saldoCuota y mantienen100 en ventanas30/60/90d,sin modificar fuentes ni autorizar gasto.
24/24pass Node20.20.2,0fail/cancel/skip,491.751082ms. Incluye7regresiones proyección y7resumenHTTP. Comando: npm exec --yes --package=node@20 -- node --test test/finanzas-personales/imputacionResumenMesFrontera.test.js test/finanzas-personales/proyeccionCuotaPendiente.test.js test/finanzas-personales/resumenHttpPersonal.test.js.
Sin Mongo/docker local disponible;caso41 Mongo autorizado y resto de integración deben verificarse en CI propia. No afirmar reparado hasta TAP real. Esta corrección de fixture basada en contrato demostrado no omite aserciones ni relaja gates.

## Recuperación y siguiente paso
Publicar3archivos personales por árbol/padre remoto,expected_sha/force:false,cotejo literal. Registrar CI exacta y caso41 en PR/CI y próximo checkpoint. Si persiste fallo,conservar bloqueo y stack real,no culpar a timeout sin evidencia.
Luego continuar consumidores matriz/profiler ycheckout verificable del candidatoMongoose;repetir suite completa/postinstall/Mongo/rutas/roles/índices/BSON/recuperación/navegador antes de adoptar lock9.13.5. Lock/manifest activos9.13.4 intactos,audit conocido sigue bloqueado.
#407/custodio/backup durable/retención/restauración/RPO-RTO/UI/timeoutprevio pendientes. No producción,Empresarial/Blushéa/main,workflow/golden/budgets,datos reales,costos nuevos,mergefeature niRender. Conservar tarea activa.

## Verificación CI del primer SHA y corrección de corte
83a5c1d2692d375ee735759b83ee2add79aebb5f:Seguridad52705780386/Gate52705780395 success;V81PR52705780453 en curso. Mongo privilegios163115746390 falló caso41:null!==0. Consultar con ahora capturado antes de aplicar imputación pregunta por un snapshot anterior a la decisión;su null es rechazo seguro. La fixture se corrige para obtener corteResumen nuevo después de aplicar y utilizarlo tanto en Resumen.resumen como en expectativa mensual. No reutilizar corte pre-evento. No cambiar aplicación ni controles. Caso41 continúa pendiente de TAP del SHA corregido;no afirmar resuelto.
