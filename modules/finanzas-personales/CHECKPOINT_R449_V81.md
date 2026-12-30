# R449 — entrada estable en recuperación local de capturas
30-dic-2026 Colombia. Fuente remota6f243fc16ed0c2d53132bb27a0dd78ee33db03bd;PR389abierto,sin fusionar,integration/fp-hormiga-clasificacion-credito-v81→feature/finanzas-personales;base1bc33d8518ef7f3d319f98126cbc87540a47fba4.#407abierto.
Instrucciones,checkpointR448 remoto,criteriosR443,diario/UI/HTMLyregresiones revisados. CI fuente:V81push52826910520/PR52826919767 success8/8;Seguridad52826910528/52826919753,Gate52826919757 success;5149pass/0fail/9skip,core85/contratos70.Noextrapolar aSHA nuevo.

## Bloque y aceptación
El diario local conservaba referencias mutables al paquete/plan duranteawait de verificación. Sonda con código remoto anterior cargado en módulo aislado (sin ejecutar red niMongo):dos regresiones fallan. Primera verifica un paquete pendiente,luego el llamador cambia raiz durante digest;recuperar acepta yguarda sustitución vacía en vez del texto original. Segunda agrega archivos tras validación;plan adopta contador1sin revisar esa página. No se afirma incidente real niataque remoto.

planRecuperacion toma copia JSONal iniciar;recuperar copia paquete yplan antes del primerawait. Cálculos/verificación/escritura utilizan esa entrada estable. No cambia formato portable,identidades,huellas ni claves. CopiaJSONaplica al contrato JSON existente,no aobjetos arbitrarios ni serviciosMongo.

Dos pruebas nuevas con barrera asíncrona controlada:mutar raíz no sustituye original;agregar página no modifica plan ni escribe almacenamiento. Ocho regresiones conservadas:texto/solicitud,aislamiento,quota/corrupción sinlimpiar,confirmaciónsinpisarborrador,GETsinrepetirPOST,consejodesactualizado,sesión/contexto.
FinalNode20.20.2:10/10,0fail/skip/cancel,474.373917ms. Sonda remotaoriginal enNode24:0/2pass,2fallos esperados;no contarcomo pruebas aprobadas. Primerensayo también10/10,570.368933ms;seajustó regresión para mutar sólo paquete ydemostrar sustitución aceptada en original,en vez demutar simultáneamente plan queprovocaba rechazo.
Comando:npm exec --yes --package=node@20 -- node --test test/finanzas-personales/capturaRecuperacionEntradaEstable.test.js test/finanzas-personales/capturaCopilotFrontend.test.js test/finanzas-personales/capturaCopilotInterfaz.test.js
Diff correcto. HTMLya cargael script;no cambios aHTMLgolden,versionesdeotrosmódulos niworkflows. No se implementa backupMongo ni custodia independiente.

## Publicación yreanudación
Publicar sólo script,testnuevo,checkpoint sobre árbol/padre remoto,expected_sha/force:false;detener ante errores,cotejar ycomprobarCI SHAexacto. SHAdefinitivo/CIenpieR449delPR,incorporarpróximocheckpoint. Plan/criterios/evidenciaquedanversionados,sin inventarSHAfuturo.

Límites:almacenamientolocal no transaccional entrepestañas,no evita cuota/fallos deldispositivo ni garantiza recuperación.No demostraraislamiento deproducción confixtures.Siguenpendientes#407/R443:custodioindependientereal,rolesapp/admin efectivos,índices/validadores,backupcompleto independiente durable/retención/accesos/llaves/restauraciónaislada autorizada/RPO-RTO,aceptacióninterfaz/dispositivos,compatibilidadcompartidacompleta yoperaciónRender.
Siguiente:revisar entradaestable dearchivado/recuperación deotrosdiarios yfallosdealmacenamiento,evitarduplicarprotecciones existentes.SINmergefeature/main,Empresarial/Blushéa,Render,datosreales,borrados/restauracionesdestructivas,costosnuevos.Tareaactiva.
