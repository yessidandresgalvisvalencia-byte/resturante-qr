# Recuperación de migración patrimonial — r235

10 de diciembre de 2026, Colombia. Un bloque: completar el ensayo de recuperación con patrimonio histórico migrado y lote rechazado por moneda incompatible, conservando fuentes y copias. Solo Finanzas Personales; dependencias, workflows y gates intactos. El segundo bloque añade estado accesible de carga al panel y sincroniza su ensayo. Sin migración productiva, poda, merge o Render.

## Resultado verificado

Fuente final `421774b4d9a7c887f2492ad82f31b62b70db4366`, árbol `33f8f302932cc2fa2f5309ba207e4e869ae85c34`. CI48634469123 y48634469173:12/12 jobs aprobados en primer intento de este SHA corregido. Mongo111/111, navegador/backend33/33 y aislado5/5, sin omisiones/fallos. Módulo remoto2432/9 omitidas, núcleo85 y contratos61 aprobados. Se conservan los fallos previos726c9e1/2760be6; no se describen como aprobados.

Respaldo68 colecciones/114 documentos/10 propietarios; ocho fuentes patrimoniales intactas, cuatro copias propias COP y cuatro fuentes de lote incompatible sin convertir. Lectura C2 sin duplicar patrimonio ni acreditarlo a caja; seis cuentas previas36866minor intactas. Captura122ms/restauración1406ms/edad1502ms, archivo162882bytes: solo ensayo sintético, custodiaIndependiente=false/rpoProduccion=false. Control de retiro recuperado mantiene asesoríaHTTP0/reenvíos0 y originales/snapshot íntegros. Dos bloques completos en su alcance; aceptación global=false. [Evidencia estructurada](evidencias/RECUPERACION_PATRIMONIO_HISTORICO_R235.json).

El navegador/backend tardó117572.965441ms bajo límite120000ms sin ampliarlo. Este resultado no garantiza estabilidad futura: margen/duración y variación de descargas quedan en seguimiento. Segunda suite local corregida2432 aprobadas/9 omitidas y ci:personal349/4,0 fallos. Las cifras anteriores de la sección de plan describen la validación inicial.

## Entrada y plan

HEAD real de #389:3a3ba2045a608f049c54d923732e42134e87439e; árbol5194560df5d8759d589419a3480cdde0f33850cc coincide con índice local. Base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e; integración integration/fp-hormiga-clasificacion-credito-v81. PR abierto/no fusionado; #407 abierto, cuerpo y cuatro comentarios revisados sin evidencia independiente nueva. CI entrada48621139287 success. Releídos instrucciones, README raíz/módulo, matriz/checkpoint, migrador patrimonial, lectores C2 y ensayos; sin AGENTS.md local. El HEAD local antiguo no se usa para publicar.

Plan: dos propietarios adicionales en la base efímera autorizada existente. Sembrar cuatro fuentes por propietario; migrar solo el lote COP, preservar el lote con inversión USD sin conversión. Contrastar BSON íntegro, planes/vínculos y cálculo puro tras archivo y restauración en cuarentena; verificar reintentos, aislamiento y fallo sin efectos. Publicar con lease y validar CI por SHA, registrar métricas y siguiente paso.

## Aceptación del bloque

| Criterio | Evidencia exigida |
| --- | --- |
| Patrimonio histórico | Fuentes de bien101minor, inversión250/capital200, deuda99/cuota11 y perfil con liquidez declarada50. Conciliación previa incompleta sin escrituras; migración crea una copia por grupo, conciliación final exacta. |
| Originales | BSON de las ocho fuentes completo e idéntico antes/después. Correspondencia por propietario/legacyId y campos con planificar/evaluar reales sobre archivo y copia restaurada. |
| Reintento | Repetir migración no cambia fuentes/copias/efectos financieros; solo cerrojo mutable avanza revisión exactamente1, secuencia/hash financieros intactos. Reconciliar no cambia BSON. |
| Fallo cerrado | Otro propietario incluye inversión USD; migrar y reconciliar rechazan409. Cuatro fuentes intactas; sin copias, cursor ni efectos parciales. El propietario válido no arrastra datos del ajeno. |
| Sin doble conteo | Lector C2 de activos cuenta101 y no deja fuente pendiente; inversiones cuenta una posición250/capital200/resultado declarado50. Nunca se incluye como caja disponible o valor de mercado verificado. |
| Caja | Ninguno de los dos propietarios genera cuentas, transacciones, Outbox ni compensaciones; perfil50 es declaración histórica, no saldo de cuenta acreditado. Las seis cuentas previas suman36866minor. Diez identidades, catálogo completo y cuarentena intactos. |
| Protección | Mantener pruebas negativas de capacidad/corrupción/destino ocupado, roles separados existentes y BSON completo, sin subir límites ni limpiar origen. Datos exclusivamente sintéticos. |

## Pruebas y límites

Doce dirigidas, sintaxis y diff-check aprobados. Suite local2431 aprobadas/9 omitidas/0 fallos (25611ms), ci:personal349 aprobadas/4 omitidas/0 fallos (1468ms). CI física y métricas se consignan al finalizar. No se inicia Mongo local: se usa el job efímero autenticado existente. Se conserva el gate --enforce de #407.

No acredita todos los históricos posibles, exactitud de una cotización de mercado, pagos de deuda completos ni caja histórica. No es respaldo externo independiente ni RPO/RTO productivo: siguen pendientes custodio/anclas reales, retención/acceso/llaves independientes, roles/índices productivos, dispositivos/carga/compatibilidad y dos moderadas dev. No certificación externa, recuperación garantizada ni aceptación global.

Siguiente: verificar SHA/métricas; revisar cobertura de recuperación de pagos/conciliación histórica no representada, resolver moderadas dev y completar evidencia externa #407. Tarea activa; integración/despliegue solo al cumplir todos los criterios.

## Incidencia y segundo bloque de CI

Fuente inicial726c9e152686a1d6f2e7b0d52f8be8c3f1640b82: Mongo111/111 aprobado; recuperación114 documentos/68 colecciones en894ms. En workflow48632695820, job149460611014 falla en navegador/backend:31/33 aprobadas,2 fallos (caso CONTEXTO_RETIRO_DEUDA y padre), timeout30000ms en tercera pregunta de control-retiros.browser-helper. No se considera CI verde.

El código de cargar panel puede invalidar la respuesta al completar una carga pendiente; recuperar solicitud inicia esa carga sin esperarla. Se infiere una carrera del ensayo entre preguntar y la invalidación de la carga, coherente con la espera fallida; no hay evidencia de asesoría HTTP liberada. Segundo bloque: antes de cada pregunta de este escenario esperar explícitamente aria-busy=false del panel, sin lanzar consultas extra, repetir operaciones, aumentar tiempos o reducir33 casos. Se mantienen las aserciones de mensaje bloqueado, cero asesorías HTTP, cero mutaciones, originales y snapshots. Confirmación requerida en CI real del SHA corregido; no se atribuye a aplicación segura solo por ausencia de error local.

La primera revisión2760be6 intentó consultar una variable privada de la IIFE; se corrigió sin darla por verificada. El panel expone aria-busy=true al iniciar una carga nueva y false solo al finalizar la ejecución vigente; una carga anterior no libera el indicador de una posterior. El ensayo usa este estado DOM público, también accesible a tecnologías de asistencia. No cambia decisiones, cifras, permisos o gates.

Regresión local dinámica: la carga antigua de otra sesión no cambia aria-busy a false mientras la nueva está pendiente; al fallar la vigente se libera el indicador y se conservan cifras sin actualizar. Quince pruebas de indicadores aprobadas, incluidas cargas tardías/errores/aislamiento; diecisiete de panel previas aprobadas. Suite completa corregida y CI por verificar.
