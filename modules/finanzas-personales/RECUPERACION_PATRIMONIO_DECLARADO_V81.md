# Recuperación de patrimonio declarado — r233

10 de diciembre de 2026, Colombia. Un bloque: extender la muestra completa de respaldo a un bien no líquido y una inversión declarada, con retiro lógico y restauración mediante eventos existentes. Solo Finanzas Personales, sin datos reales, migración productiva, poda ni cambios de aplicación/gates.

## Resultado verificado

Fuente final `c96d7937c193e0d59c1a52e0231dacb7412d92dd`, árbol `e14757551fdebbbbfe2ca75e67355758d32a20ba`. CI48607708687 y48607708782:12/12 jobs aprobados en primer intento de este SHA corregido. Mongo111/111, navegador/backend33/33 y navegador aislado5/5, sin omisiones/fallos. Módulo remoto2430/9 omitidas, núcleo85 y contratos61 aprobados. El SHA inicial46403d3 tuvo un fallo de instalación registrado; no se oculta ni se describe como CI verde.

Muestra68 colecciones/89 documentos/6 propietarios; nueve compensaciones monetarias y cuatro eventos de ciclo patrimonial, BSON original íntegro. Caja previa36866minor y caja del nuevo propietario0; bien7000, inversión5500 y capital5000 son declaraciones separadas de caja. Captura99ms, restauración1008ms, edad1074ms, archivo149426bytes. Son métricas sintéticas de CI; custodiaIndependiente=false/rpoProduccion=false. Navegador/backend95790ms. Dos bloques completos en su alcance; aceptación global=false. [Evidencia estructurada](evidencias/RECUPERACION_PATRIMONIO_R233.json).

Otro job del SHA inicial sí instaló las fuentes en Ubuntu26.04 y aprobó: la causa observada es variación del catálogo disponible en el runner fallido; no prueba incompatibilidad universal de26.04. Fijar24.04 limita deriva, no garantiza ausencia de fallos futuros. Ambos jobs corrigieron instalación y aprobaron en imagen explícita sin cambiar cobertura ni gates.

## Entrada y plan

HEAD real de #389:7bb11da93f7d43ffbce36c6cecc109eb3c319fc0; árbol602a9b77f5c0fecb4338ec92edbea3c9f2c93cee coincide con índice local. Base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e; integración integration/fp-hormiga-clasificacion-credito-v81. PR abierto/no fusionado; #407 issue abierto, cuerpo/cuatro comentarios revisados sin nueva evidencia independiente. CI de entrada48597829444 success. Releídos instrucciones, README raíz/módulo, matriz/checkpoint y servicios/ensayos de patrimonio. Sin AGENTS.md local. No publicar desde HEAD local antiguo.

Plan: semillas por servicios reales en la base efímera ya autorizada; comparar BSON completo y proyecciones puras tanto en archivo como en destino restaurado en cuarentena. Publicar con lease sobre HEAD observado y validar CI del SHA exacto. Mantener próximos pasos/evidencia aquí y en matriz.

## Aceptación del bloque

| Criterio | Evidencia exigida |
| --- | --- |
| Bien no líquido | Alta declarada7000minor con recibo y par legado/canónico; retiro y restauración dejan una fuente lógica activa, dos eventos y cursor verificables. |
| Inversión | Capital declarado5000, valor declarado5500, diferencia500 no realizada. Retiro/restauración conserva recibo, par original/copia y cadena. Lectura pura cuenta una sola posición y nunca la incluye en caja ni como valor de mercado verificado. |
| Fuentes íntegras | BSON original legado idéntico; fuente canónica solo añade cursor de ciclo existente, sin cambiar su declaración. Archivo y destino conservan TODO el catálogo, incluidas colecciones vacías. |
| Fallos y reintentos | Restauración ajena404, hash de retiro equivocado409, misma clave de alta con importe distinto409; BSON de toda la base idéntico antes/después de fallos. Repetir alta/restauración confirmadas no cambia BSON ni duplica efectos. |
| Caja y aislamiento | Nuevo sexto propietario sin cuentas, transacciones ni Outbox. Liquidez0, bien7000/inversión5500 separados; las seis cuentas previas siguen sumando36866minor. Nueve compensaciones monetarias previas intactas; cuatro eventos de ciclo patrimonial separados. |
| Recuperación | Verificar cadenas/recibos con servicios C2 reales sobre archivo y copia; mantener negativos de capacidad/corrupción/destino ocupado y cuarentena. Sin activación de identidad/Outbox, borrados del origen o aumento de límites. |

## Validación y límites

Seis dirigidas y sintaxis/diff-check aprobados; módulo2430 aprobadas/9 omitidas/0 fallos (29043ms), ci:personal349 aprobadas/4 omitidas/0 fallos (1775ms). CI y métricas exactas se consignan al finalizar. Mongo físico solo en CI efímero autenticado existente, no se inicia localmente. No cambia aplicación, dependencias ni gates; el segundo bloque fija únicamente la imagen de dos jobs personales.

La prueba cubre estas declaraciones sintéticas y su recuperación, no migración de todos los históricos ni precios de mercado. No acredita custodia independiente, retención/llaves/acceso externos, RPO/RTO de producción, roles/índices productivos, dispositivos/carga/compatibilidad ni auditoría externa. #407 permanece bloqueador; dos moderadas dev pendientes. Sin garantía absoluta, merge o Render.

Siguiente: confirmar CI exacta, ampliar históricos/migraciones aún ausentes con conservación de originales, resolver moderadas dev y obtener evidencia independiente de #407. Mantener tarea activa y gates; solo integrar/desplegar al cumplir aceptación global.

## Reparación de CI en este lote

Fuente inicial46403d33cbfa31d932b5d5789d512d0c175bcae5: workflow48607241312 aprobado; en48607241327, job149369473852 falla ANTES de ejecutar navegador: apt instala desde Ubuntu26.04/resolute y no encuentra fonts-freefont-ttf y otras fuentes. No es evidencia de fallo de la aplicación ni prueba aprobada. Se conserva este resultado, sin ocultarlo con reintentos.

Segundo bloque correctivo: fijar SOLO los dos jobs personales que instalan Chromium en ubuntu-24.04, manteniendo Playwright1.62.1, todas las pruebas, límites, tiempos y rechazo de fallos. La documentación oficial incluye24.04 como plataforma soportada (https://playwright.dev/docs/intro); no se infiere que todas las versiones soporten todas las imágenes. Contratos de CI exigen esa imagen explícita e impiden volver a ubuntu-latest en estos jobs. Verificación requerida: instalación física y pruebas completas para nuevo SHA. Sin servicios adicionales ni costos contratados.
