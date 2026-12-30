# R439 — postinstall y gate personal del candidato en copia aislada
30-dic-2026 Colombia. Fuente1c041d81973ee610c9df178caf7521756c8e4119;PR389 abierto integration/fp-hormiga-clasificacion-credito-v81→feature/finanzas-personales;base1bc33d8518ef7f3d319f98126cbc87540a47fba4. #407 abierto,sin evidencia externa nueva desde21oct. Revisados instrucciones recibidas,checkpointR438,árbol remoto sin AGENTS.md yCI.
R438 PR52725540983 final failure6/8:HTTP163181793427,Mongo permisos163181793385,proxy,Redis,Mongo integración,browser success;root163181793440 audit9.13.4 ygenérica163181793360 failure. Seguridad52725541099/Gate52725540967 success. Estas integraciones usan9.13.4,no atribuirlas a9.13.5.

## Bloque de construcción
Se inspeccionaron scripts/auditoria-instalacion-personal.js ygate-construccion-finanzas-personales.js antes de ejecutar. Gate postinstall existente sólo se activa para servicio personal srv-dav8md7pn0mc739khig0 yejecuta check:personal ytest:finanzas-personales con sus límites180000ms intactos. No se cambió ese script ni se afirmó que omisión de gate equivaliera a aprobación.
Nuevo mongoose-construccion-instalada.cjs exige Node20,test,opt-in yrechaza GRUK_SKIP_INSTALL_AUDIT=1. Primero invoca harness R438 íntegro:checkout real separado,HEADexacto,status limpio,blobs/manifest/lock/dependencias ysuite completa aprobados. Después ejecuta npm run postinstall en copia candidata,selector servicio personal simulado únicamente en el hijo local. No usa API de Render,credenciales del servicio ni operación de despliegue.
Exige status0,sin error,marca de gate realmente ejecutado yauditoría CONSISTENTE sin altas/críticas. Reporta conteosTAP de postinstall,hashstdout/stderr yflags de límites;si falta evidencia o salida no cero devuelve1. No cambia presupuestos de tests/gates;timeout400s del contenedor engloba límites existentes180s+180s+auditoría20s. No ocultar resultados fallidos.
Fotografía SHA256 de todos los archivos rastreados en checkout y copia antes/después de postinstall,verifica HEAD/status nuevamente. Si hay mutación no emite éxito. Cada proceso de ensayo conserva GITHUB_WORKSPACE real como fuente;no fabricar SHA,stubsfs/Module ni.git sintético.

## Validación
Checkout real actualizado por Git con TLS verificado(CA del entorno),HEAD1c041d8/statuslimpio;copiacandidata nueva,candidato07 exacto,npmci --ignore-scripts242paquetes para preparar entorno. Se ejecutó postinstall después de suite dentro del harness;el gate NO quedó omitido.
MONGOOSE_CONSTRUCCION_R439.json:
- Fuente1c041d8,2082archivos verificados,457archivos test,Node20.20.2,Mongoose9.13.5 instalado,lock07a48e21d456077da4995f6951c5fb970443d58bf455eb3de7733fa9677c091d,manifest2b2c79608c502dc529d8aa087f31d0dc0583d5d5497034e116908101c51af743.
- Suite5123tests:5114pass,0fail,9skip,0cancel,exit0. Son pruebas repetidas sobre fuente actualizada,no un bloque funcional adicional ni total sumable aR438.
- Postinstall exit0,gateEjecutado true,auditoría CONSISTENTE altas0/críticas0;353tests,349pass,0fail,4skip. Incluye check:personal real. No sumar como pruebas únicas disjuntas ni certificar omitidas.
- originalesIntactos true,despliegaRender false,certificaServidorCompleto false,autorizaProduccion false.
Negativos:ejecución sin opt-in/Node20 ycon GRUK_SKIP_INSTALL_AUDIT=1 rechazan antes de suite,exit1,código CONSTRUCCION_CANDIDATA_NO_VERIFICABLE. Syntaxcheck correcto. No Docker/mongod local disponibles;no afirmar probadas integraciones candidato Mongo ni navegador.

## Reproducción y siguiente
En checkout fuente real limpio,crear copia separada con candidato07 ydependencias exactas;añadir harness nuevo sin modificar archivos rastreados. Ejecutar:
NODE_ENV=test FP_MONGOOSE_CANDIDATO_PRUEBA=SOLO_COPIA_PERSONAL FP_MONGOOSE_SHA_FUENTE=<SHA fuente> GITHUB_WORKSPACE=<checkout absoluto separado> node test/finanzas-personales/integracion/mongoose-construccion-instalada.cjs
Resultado incluye selector personal simulado;NO prueba del servicio activo. Fuente/lock/hash distintos requieren ensayo nuevo.
Siguiente:calificar9.13.5 en Mongo autorizado/rutasJWT/roles/índices/transacciones/concurrencia/idempotencia/BSON/recuperación/navegador sin cambiar golden,budgets ni datos reales. Diseñar integración reproducible del candidato en entorno existente antes de adoptar lock. Sólo después CI exacta verde ycompatibilidad operativa;#407/custodio independiente/backup durable/retención/restauración/RPO-RTO/UI/timeoutprevio siguen pendientes.
Publicar3archivos personales con árbol/padre remoto,expected_sha/force:false,cotejo literal;CI SHA contenedor enPR/CI ypróximo checkpoint. Lock/manifest activos9.13.4 intactos,audit vigente sigue bloqueado. Sin mergefeature/main,Empresarial/Blushéa,workflow/golden/budgets,Render,datosreales,borrados/restauraciones destructivas,costos/servicios nuevos. Conservar tarea activa.
