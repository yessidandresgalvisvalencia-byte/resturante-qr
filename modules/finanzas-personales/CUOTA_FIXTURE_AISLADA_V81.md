# Aislamiento de carga HTTP del fixture — r358

26-dic-2026 Colombia. Entrada283408967186aacfa4fe2f6d42b82d4be2ae7141, árboldedf5f1b0d9149ab9a785cc5642ee78b7a531788. PR389/#407 abiertos, base real1bc33d8518ef7f3d319f98126cbc87540a47fba4. Instrucciones/pendientes/r357/CI51978821827 revisados, sin AGENTS.md físico.

## Bloque y aceptación

Corregir interferencia de carga del fixture M009 antes de rotación preparadaV2. Se cierra únicamente su servidor efímero previo y se crea instancia HTTP independiente con router Personal real, misma DB/JWT y middleware sin cambios. No se borra require.cache ni se vacía contador, no se sustituye reloj ni max/window. Carga CommonJS separada con guardia NODE_ENV no production y URI local exacta. No es reinicio de aplicación/DB real; fuentes/roles/datos sintéticos y aserciones financieras quedan iguales.

Separadamente, prueba HTTP con JWT firmado y middleware original sin opciones exige20 respuestas200,21ª429 con Retry-After1..60, aislamiento de otro dueño y401 sin token. No espera artificial de60s porque sólo verifica rechazo; comportamiento de espera/retoma del cliente sigue cubierto por pruebas existentes y rama de429 de M009 conservada. No reduce iteraciones PBKDF2 ni assertions o deadline180000ms. No constituye control distribuido productivo: Redis y sus pruebas permanecen.

Diez pruebas dirigidas aprobadas,0 fallos/omisiones,950.884514ms (dos nuevas más limiter/cuerpo). Aceptar bloque si CI completo original/candidato confirma mismas fuentes, rollback/replay/caja intactos y reducción del tramo de cuota, con prueba429 real independiente aprobada. No afirmar estabilidad resuelta por una muestra ni ocultar intentos anteriores.

## Checkpoint y siguiente paso

CI fuente pendiente al preparar commit. Parent/expected_sha y force:false, árbol remoto igual al preparado, identidad propia en Git/PR. Mantener observabilidad M009/M010 y evidencia r356/r357. Si persiste interferencia no elevar límites ni desactivar guardias. Tras cierre, continuar perfiles exactos Joi/redirects antes de adoptar candidato lock; selector preparado/base y #407 custodio independiente/roles/índices/copias-retención-restauración/RPO-RTO/dispositivos pendientes. Sin main/Empresarial/Blushéa, datos reales, migraciones, servicios/costos, merge o Render. Tarea activa sujeta a límites.

## Fallo inicial conservado y corrección

Primer código d0839856889614935bf49e3d0a66ac867412b0f1, CI51984861815 job160729491604: Mongo115 aprobadas/2 fallidas; M009 fetch failed en getC al final. Rotación confirmó HTTP429Respetados0/espera0, pero urlBase había capturado puerto previo cerrado. No declarar ese intento aprobado. Corrección: urlBase es función que resuelve puerto del server vigente para postC/postRegistroC/getC, sin cambiar rutas ni resultados esperados. Nueva prueba HTTP ejecuta la expresión real contra dos puertos y cierra el primero; consulta posterior llega al segundo. Tres pruebas cuota/guardia/URL aprobadas,0 fallos/omisiones,679.011963ms. CI del nuevo SHA necesario antes de cerrar.
