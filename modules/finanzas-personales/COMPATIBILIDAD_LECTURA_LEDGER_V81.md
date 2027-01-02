# Lectura conservadora y diagnóstico de compatibilidad V81 — r254

11 de diciembre de 2026 (Colombia). Solo Finanzas Personales. Entrada `cf7c6f0c3d2f7420441d2172113659f61527f395`, árbol `d2c56dde71c6cbad367ee938f2e724d61fb8c2ba`, CI48797435290 success. PR389 abierto/no fusionado: `integration/fp-hormiga-clasificacion-credito-v81` hacia `feature/finanzas-personales`, base `652126a03f19fbec3c529cad1e84bff11cd3699e` intacta. Instrucciones, README raíz/módulo, continuidad, matriz, #407/cuerpo/cuatro comentarios y CI revisados; sin evidencia independiente nueva. Sin AGENTS.md local. gastoInteligentePersonal.service.js mantiene horizonte futuro/compra estricta ya resueltos; no repetir r252/r253.

## Hallazgo y alcance

El adaptador persistido V81 seleccionaba campos conocidos y descartaba cualquier campo adicional. Una extensión futura podía conservar el hash de los campos antiguos, ser ignorada y recibir una lectura VERIFICADA con reglas incompletas. La cabeza también admitía campos desconocidos sin advertirlo. No se afirma que existan esos documentos en producción: es una brecha comprobable del lector.

Un bloque: guardas conservadoras de formato en adaptador, escritor, integridad, saldo y recibos/selector; diagnóstico de solo lectura que enumera las capacidades requeridas por una cadena concreta. No hay nueva ruta pública, UI, migración, colección, índice, rol ni modificación de caja. El servicio interno debe recibir un propietario autorizado del llamador; no introduce permisos administrativos ni permite acceso a otro dueño mediante HTTP.

## Plan y aceptación

1. Rechazar campos desconocidos de evento/cabeza antes de aceptar integridad, proyectar saldo o anexar/repetir un evento. Conservar todos los originales; no filtrar campos para volver verde, limpiar ni reparar. Errores genéricos sin exponer valores privados.
2. Mantener hashes/formatos ya soportados: cuatro tipos base con/sin contexto, restitución con/sin contexto y cierre contextual. Alias conocidos `id`/`userId` solo si duplican exactamente `eventId`/`usuarioId`; otro valor bloquea. Evidencia privada no puede sustituirse por compromiso público.
3. Diagnosticar cadena completa y C2 en una misma instantánea; filtrar por propietario, verificar cabeza/secuencia/hash/estado, devolver solo capacidades/conteos/cabeza observada. Vacío o génesis => SIN_EVIDENCIA de compatibilidad, nunca preparación productiva.
4. Informe acotado: máximo2000 eventos y8MiB. Contar y sumar `$bsonSize` dentro del snapshot antes de cargar filas, y comprobar tamaño UTF-8 del conjunto después. Exceso422 sin informe parcial. Fallos de conexión/lectura, formato, dueño o C2 => error, cerrar sesión siempre.
5. Contrastar cinco perfiles de CONTRATO, sin afirmar ejecución de binarios antiguos. Todo resultado mantiene `autorizaMigracion=false`, `autorizaDespliegue=false`, `certificaBinarioAnterior=false` y `certificaEstadoProductivo=false`.
6. Pruebas normales/fallos/capacidad y Mongo autorizado: ausencia de escrituras/BSON intacto, aislamiento, clave contextual ausente, campos futuros bloqueando integridad/saldo/recibo/replay y verificación sobre copia restaurada. CI exacto publicado antes de declarar el bloque verificado. Gates intactos.

## Formatos y matriz

`formatoLedgerV81.service.js` enumera campos persistidos actuales. Evento admite metadato `_id` y los campos canónicos/contextuales del modelo, más alias exactos. Cabeza admite `_id`, `usuarioId`, `version`, `hashActual` y metadatos reales Mongoose `createdAt`, `updatedAt`, `__v`. No se trata un campo futuro como metadato inocuo por su nombre. No modifica objetos ni calcula hashes nuevos sobre documentos desconocidos.

`compatibilidadLedgerV81.service.js`: `diagnosticar({usuarioId,cabeza,eventos},perfil)` es puro; `inspeccionar(usuarioId,{perfil})` usa la conexión existente, transacción de lectura snapshot/primary y solo count/aggregate/find. No abre conexiones, crea cabeza, genera eventos ni escribe reportes en DB. El resultado corresponde únicamente a la cabeza observada; reevaluar si cambia, sin autorización automática de despliegue.

| Perfil de contrato | Capacidades declaradas |
| --- | --- |
| BASE_V1 | BASE |
| RESTITUCION_V1 | BASE + RESTITUCION |
| RESTITUCION_CTX_V1 | Anteriores + CONTEXTO_RESTITUCION |
| CIERRE_RESTITUCION_V1 | Anteriores + CIERRE_RESTITUCION + CONTEXTO_CIERRE |
| ACTUAL_CTX_BASE_V1 | Anteriores + CONTEXTO_BASE |

Perfiles son contratos mínimos abstractos, **no versiones operativas certificadas ni equivalencias con un SHA antiguo**. El lector actual interpreta la cadena y compara requisitos con las capacidades declaradas. Falta ejecutar binarios/artefactos candidatos exactos en un entorno aislado, validar configuración/índices/permisos y contrastar la matriz completa de otros libros, copias y diarios. `COMPATIBLE_CONTRATO` no significa producción lista ni reversión segura. Futuras capacidades requieren revisión explícita del lector y pruebas, conservando datos.

## Validación de implementación

15 pruebas nuevas/82 dirigidas aprobadas. Módulo2627:2618 aprobadas/9 omitidas; ci:personal353:349 aprobadas/4 omitidas,0 fallos/canceladas. Sintaxis/diff-check aprobados. `--enforce` exit1 conservado por falta de permisos/anclas/cobertura completa; no se desactiva. Sin Mongo local.

Ensayo Mongo autorizado existente ampliado sobre los dos propietarios de la muestra de restituciones: perfiles actuales positivos, BASE_V1 incompatible, lectura sin clave contextual nueva y dueño vacío sin cabeza. Administrador solo de fixture sintético introduce temporalmente campo futuro en evento/cabeza; todos los lectores y replay deben rechazar sin corregir ni retirar el campo. Se restaura literalmente el BSON sintético de ensayo para no contaminar otras pruebas; no hay operación equivalente sobre producción. Comparar foto completa antes/después y otro dueño sin cambios. La copia restaurada vuelve a evaluar perfiles sobre los mismos14 eventos/2 cabezas, conservando originales/hashes y sin duplicación financiera. Resultado real del SHA publicado conservado en el checkpoint siguiente.

## Límites y siguiente paso

Este bloque protege lectura/diagnóstico del ledger V81, no prueba la matriz global ni migra otro libro. No valida credenciales ni roles productivos, identidad física, custodio/ancla externo, retención, backup independiente o RPO/RTO productivo. La cadena puede ser reescrita por quien controle DB/cabeza sin ancla independiente. Límites de bytes/filas son conservadores, no un ensayo a escala; rendimiento causal y dispositivos físicos/manual siguen pendientes. Dos moderadas dev sin resolver.

Siguiente: confirmar CI fuente y checkpoint; completar inventario contextual de vínculos/confirmaciones históricas y matriz de artefactos candidatos/binarios/diarios, con fuentes y escenarios aislados. No reescribir históricos ni retirar campos/contexto para retroceder de versión. #407 y criterios independientes/operativos siguen bloqueando fusión y Render. Tarea activa; sin main, Empresarial, Blushéa, datos reales ni nuevos servicios/cambios de plan.

## Checkpoint de publicación

Fuente155c26f6e155657782336421debed6be0960ea05/árbold1e5538d575124a9476a99f87abc05d2b0a84e9e publicada con lease y HEAD releído. CI48807809694/48807809720 success12/12 en intento1 del SHA exacto; sin repeticiones ni cambios de gates/cuotas/timeouts. CI módulo2618/9, núcleo85 y contratos61 aprobados. HTTP/Mongo112/112 confirma snapshot, agregado BSON, perfiles, lectura sin clave nueva, vacío sin evidencia y campos futuros en evento/cabeza que bloquean integridad/saldo/recibos/replay, conservando originales y aislamiento. Navegador/backend33/33 en113532ms de120000ms y Chromium12/12 (390/768/1440),0 fallos/canceladas. Copia68 colecciones/194 documentos/264046bytes;14 eventos/2 cabezas de restitución vuelven a evaluar perfiles al recuperar,18 propietarios/saldo cuentas41566minor intactos. Captura108ms/restauración1354ms/edad1472ms; custodiaIndependiente=false/rpoProduccion=false. No prueba estabilidad, escala ni compatibilidad de binarios antiguos. [Informe trazable](evidencias/COMPATIBILIDAD_LECTURA_R254.json). SHA/CI propia del checkpoint documental descendiente en historial/PR para evitar referencias circulares; no atribuir otra ejecución funcional a documentación. No fusión ni despliegue.
