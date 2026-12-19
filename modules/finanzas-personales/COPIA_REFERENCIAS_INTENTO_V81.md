# Copia cifrada de referencias propias — r302

## Checkpoint vigente r302 — 18 de diciembre de 2026, Colombia

Un bloque completo: copia cifrada del catálogo explícito de referencias propias, comprobantes disponibles y pendiente; apertura en memoria aislada que muestra originales sin leer/escribir destino, instalar fuentes ni cambiar caja. Confirmación, cancelación, frase retirada, doble clic y respuestas tardías aisladas por sesión/archivo/revisión. Máximo100 referencias/302pares/1MiB; no historial completo ni respaldo de preparación/MongoDB.

Fuente `357568a1afc00b60d8ca3c6a0fb9d41225412073`, árbol `25d0cba8967213d32f85313854e81acba686a601`, implementación inicial `96f2dfd9dd282c6e6207f6cb58ded933ee933a44`, entrada `d0bc3d84a064658fb189f2afe398a0c34cda2295`. Base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e; PR389 abierto/sin fusionar. Lease/force:false y árboles local/remoto iguales. Este checkpoint documental es hijo de la fuente.

15casos nuevos;42/42 dirigidos,117/117 regresión de caché. CI exacta: [Seguridad50427977706](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50427977706)4/4 intento1; [V8150427977721](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50427977721)8/8 intento2. Módulo3931aprobadas/9omitidas/0fallos-cancelaciones (128133.031697ms), núcleo85/85, contratos61/61, ci:personal349/4omitidas. Mongo117/117 (140094.533181ms), backend33/33 (91863.860893ms), Chromium18/18 (112656.495492ms). AES/HTTP/JWT/Mongo: dueño ajeno rechazado, destino vacío sin writes, BSON/originales intactos,0HTTP añadido.

Fallos conservados: suite local inicial3937 tuvo3926aprobadas/9omitidas/2fallos por contratos que exigían caché r301; corregidos a exigir r302. CI inicial96f2dfd falló4jobs, tres muestran esos dos contratos. En fuente357568a, Mongo117 aprobó pero backend intento1 tuvo26aprobadas/1fallo/6canceladas: espera30000ms del aviso C3 de operaciones pendientes y posterior presupuesto120000ms. Se reintentó solo fallidos, mismo SHA, sin cambiar código/gates/tiempos/cuotas. Segundo intento verde no identifica ni corrige causalmente la intermitencia.

Tres capturas390/768/1440px verificadas CRC/SHA e inspección visual; botones nuevos legibles, geometría sin overflow observado. ZIP9792863bytes/88archivos SHA256`d9a7c11cb74bdc0e0628329a10eaf96a5d0d94f21f460257f154a9c86197f49c`, artefacto17285265988, vence2026-12-26T01:54:45Z, retención7d/misma cuenta sin custodia independiente. Paquete100 en Map:130277bytes/302pares; no cuota nativa, SLO ni dispositivo físico.

Informe/aceptación en [COPIA_REFERENCIAS_INTENTO_V81.md](COPIA_REFERENCIAS_INTENTO_V81.md), resultados/IDs/hashes/diagnósticos en [evidencia r302](evidencias/COPIA_REFERENCIAS_INTENTO_R302.json). #407/--enforce1, custodio/anclas/backups-retención-acceso-claves separados/restauración aislada-RPO/RTO y roles/índices/validadores productivos siguen pendientes. npm0alertas producción/2moderadas desarrollo. Metadatos dirty sin causa demostrada; no forzar integración. Sin main/Empresarial/Blushéa, Render, datos reales ni costos nuevos.

Siguiente: diagnosticar causalmente la intermitencia del aviso C3/presupuesto CI sin ampliar límites; después conservación/reanudación explícita del catálogo importado en ámbito separado, cuota nativa100 y evidencia real independiente de #407. Apertura actual no reinstala fuentes ni continúa pendientes automáticamente. Tarea activa; revisar HEAD/instrucciones/CI antes de reanudar.

18-dic-2026 Colombia. Solo Personal. Entrada d0bc3d84a064658fb189f2afe398a0c34cda2295/árbol1df281355472d1ef9f0885d06c7ca1011c3b08d7; PR389 abierto/sin fusionar hacia feature/finanzas-personales/base652126a03f19fbec3c529cad1e84bff11cd3699e. CI50419755879 success4/4 verificado. #407 abierto, cuatro comentarios históricos, sin evidencia nueva independiente. Instrucciones suministradas, continuidad y matriz revisadas; no AGENTS.md físico encontrado en el proyecto. Gasto inteligente ya exige conciliación, obligaciones confirmadas y próximo ingreso futuro con importe verificable; no repetirlo.

## Bloque y aceptación

Transportar el catálogo de referencias guardadas explícitamente junto a los comprobantes referenciados disponibles, incluidos puntero pendiente y ausencia literal de acuse/original separado. No es catálogo completo de todos los intentos ni respaldo de preparación/MongoDB. Apertura es revisión aislada en memoria, sin consultar ni escribir almacenamiento de destino, instalar fuentes, activar controles ni crear dinero. El rescate permite volver a leer los originales transportados tras perder la pestaña; no los reinstala en el catálogo activo.

Contrato FP_REFERENCIAS_INTENTO_COPIA_V1/SOLO_REFERENCIAS_Y_COMPROBANTES_LOCALES: pares originales ordenados únicos; máximo100 referencias,302pares y1MiB plano. Captura solo claves recorridas por el lector validado r301, sin enumeración. Rechaza campos extra, dueño/versión/alcance incorrectos, pares ausentes/sobrantes/duplicados/desordenados, fuente/acuse/huella/literal contradictorios. Revalida la captura al terminar el cifrado. Dos capturas iguales no convierten el almacenamiento en transacción ni evitan un escritor no cooperativo posterior.

Se reutiliza el adaptador cifrado existente AES-256-GCM/PBKDF2-SHA256/600000 iteraciones; sin algoritmo nuevo ni dependencias. Archivo/frase/usuario equivocados o alteración rechazan. Copias anteriores de un solo intento y preparación mantienen sus contratos separados. No se reduce KDF, cuotas, timeout ni gates.

UI: dos acciones nuevas en panel del comprobante, usa frase/archivo existentes. Descarga requiere confirmación; cancelación no cifra ni descarga. Frase retirada al iniciar, doble clic bloqueado y respuestas tardías descartadas por sesión/revisión/archivo/selección. Abrir muestra UUID, condición pendiente, estado local de acuse y originales como texto; no ejecuta contenido. Limpiar/logout retiran únicamente vista/campos. Recursos compatibles versionados juntos r302.

| Criterio | Verificación requerida |
| --- | --- |
| Transporte literal y sin writes | AES real origen → destino vacío; destino que prohíbe lecturas/escrituras; snapshots literales |
| Aislamiento/integridad | Dueño/frase/cifrado/contrato errados; pares faltantes/extra/duplicados/desordenados y tamaño |
| Recuperación parcial | Puntero sin índice/original separado conserva ausencia y pendiente sin inventar acuse |
| Capacidad |100 referencias/302pares íntegros en Map;303pares rechazan; no acredita cuota nativa |
| Sesión/concurrencia | Cambio de fuente durante hash/AES y sesión obsoleta abortan sin rollback destructivo |
| Interfaz | Confirmar/cancelar, descarga/apertura, frase retirada, doble clic, logout y archivo cambiando |
| Integración | CI HTTP/JWT/Mongo origen real sintético y Chromium390/768/1440,0HTTP añadido/BSON intacto |

Local inicial39/39; dirigido final42/42 (2353.825509ms), con10tests de API y32de UI (15casos nuevos total). Suite amplia inicial3937:3926aprobadas/9omitidas/2fallos (136960.980233ms), por dos contratos que aún exigían caché r301. Se actualizaron a la versión compatible r302, sin retirar comprobaciones; los tres últimos casos se validaron dirigidos. CI exacta final debe aprobar la suite completa. ci:personal349aprobadas/4omitidas/0fallos(3447.3882ms). --enforce1 por evidencia real de permisos/anclas/cobertura pendiente. Resultados de CI, SHA, artefactos y límites se completan en checkpoint hijo del código; no afirmar integración antes de aprobarlos.

## Límites y siguiente paso

No reinstala catálogo ni fuentes, no continúa automáticamente un pendiente importado, no restaura preparación ni controla saldo. La copia solo cubre referencias explícitas capturadas y comprobantes disponibles, no demuestra exhaustividad, fechas certificadas, custodia independiente ni integridad ante escritura coherente administrativa/XSS. Archivo y frase deben conservarse aparte; cifrado no reemplaza respaldo independiente probado. Map100 no es cuota nativa ni SLO de producción.

Siguiente: conservación/reanudación explícita del catálogo importado en ámbito separado, sin sobrescribir fuentes activas; completar perfilado causal del presupuesto CI y cuota real100. #407 requiere custodio real/anclas/backups independientes/retención-acceso-claves separados/restauración aislada-RPO/RTO/permisos-índices-validadores productivos/migración/compatibilidad/dispositivos e informe final. Desarrollo npm2moderadas pendientes, producción0 según último CI verificado. Metadatos dirty frente a base ancestro sin causa demostrada: no forzar merge/rebase.

Sin merge a feature, Render, main/Empresarial/Blushéa, datos reales, borrados/restauración productiva/costos nuevos. Tarea activa.
