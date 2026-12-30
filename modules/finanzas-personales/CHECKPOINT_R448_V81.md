# R448 — selector estricto de captura Copilot
30-dic-2026 Colombia. PR389 abierto,sin fusionar,integration/fp-hormiga-clasificacion-credito-v81→feature/finanzas-personales;fuente618fd88e76526363c21f1ef7c173a1d1988f2606;base1bc33d8518ef7f3d319f98126cbc87540a47fba4.#407abierto sin evidencia externa nueva.
Revisadas instrucciones,checkpointR447 remoto,criteriosR443,rutas yregresiones de captura. Sin AGENTS.md en árbol. CI fuente:V81push52815480854/PR52815488236 success8/8;Seguridad52815480794/52815488324 yGate52815488358 success;5147pass/0fail/9skip,core85/contratos70. No extrapolar aSHA nuevo.

## Un bloque completo
crearHandler de captura interpretaba consulta por truthiness eignoraba opciones desconocidas. Una configuración {consultar:true} ignoraba el nombre mal escrito yseleccionaba creación;strings como false seleccionaban consulta por ser truthy. No se afirma ataque remoto ni pérdida observada;las rutas actuales usan opciones válidas.

Ahora admite sólo objeto plano con claves consulta/servicio yconsulta booleano uomitido/undefined (defaultfalse). Rechaza tipos ajenos,arrays,wrappers,prototipos heredados,claves desconocidas yvalores no booleanos al construir handler,antes de invocar lectores/escritores. Configuración incorrecta impide montarhandler intencionalmente. GETreal consulta:true;POSTreal defaultfalse,se conservan. No cambia contenido,identidad,idempotencia,recibos ocontexto financiero.

## Aceptación ypruebas
Dos pruebas nuevas:matriz de opciones inválidas no llama servicios;booleanos válidos mantienen lectura/creación separadas yJWT propietario,lectura sin pedir clave de escritura.
11regresiones preservadas:texto/clave original,sin deduplicar contenido,aislamiento de usuario,almacenamiento corrupto/agotado sin limpiar,recuperación por GETsin repetirPOST,errores sanitizados,modeloappend-only.
Final tras ampliar casos de prototipo:Node20.20.2,13/13,0fail/skip/cancel,386.195407ms. Primera ejecución también13/13,426.240976ms,antes de ampliar validación;no sumar como26tests.
Comando:npm exec --yes --package=node@20 -- node --test test/finanzas-personales/capturaCopilotPersonal.test.js test/finanzas-personales/capturaCopilotInterfaz.test.js test/finanzas-personales/capturaCopilotFrontend.test.js
Diff correcto. Rutas reales inspeccionadas,fixtures usan objeto plano booleano.No conectar producción.

## Publicación ylímites
Publicar sólo handler,test,checkpoint sobre árbol/padre remoto con expected_sha/force:false;detener ante error,cotejar contenido yCI SHA exacto. SHA definitivo/CI quedan en pieR448delPR;incorporar en próximo checkpoint. Plan/aceptación/evidencia fuente versionados,sin inventar SHA futuro.

No certifica recuperación operativa ni seguridad absoluta.PendientesR443/#407:custodio independiente real,rolesapp/admin efectivos,índices/validadores,backupcompleto independiente durable/retención/accesos/llaves/restauraciónaislada autorizada/RPO-RTO,aceptación interfaz/dispositivos,compatibilidad compartida completa yoperaciónRender. CI sintético no reemplaza evidencia externa.
Siguiente:revisar flujos de recuperación con fallos de almacenamiento/transporte yautoridad del propietario,priorizando defectos demostrables,no seguir añadiendo cambios nominales a selectores ya cubiertos. Sin mergefeature/main,Empresarial/Blushéa,Render,datosreales,borrados/restauracionesdestructivas,costosnuevos.Tareaactiva.
