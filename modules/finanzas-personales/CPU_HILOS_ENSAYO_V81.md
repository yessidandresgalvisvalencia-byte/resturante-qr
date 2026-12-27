# CPU de hilos del ensayo personal — r364

26-dic-2026 Colombia. Entrada remota `6a6ad66e22aee58249496b7b932fba38040b1386`, árbol `85fd2573d781401b62f10801c0ddc2290e857faf`; base feature/finanzas-personales `1bc33d8518ef7f3d319f98126cbc87540a47fba4`, PR389 abierto/#407 abierto. CI de entrada: V8152027105440, Gate52027105421, Seguridad52027105490/52027097983,17/17/intento1. Instrucciones revisadas, no AGENTS.md físico encontrado. Próximo ingreso/compra estricta de gastoInteligentePersonal.service.js releídos: no se repite desarrollo ya cerrado.

## Bloque y aceptación

Un bloque diagnóstico para la inestabilidad temporal registrada en [TIMEOUT_CHECKPOINT_R363.json](evidencias/TIMEOUT_CHECKPOINT_R363.json). La CPU de proceso agregada no separa el hilo principal de otros hilos. Añadir observación read-only de los hilos propios presentes en dos lecturas, sin inferir consumo exclusivo de bcrypt, de un callback o de procesos hijos. No modifica asesoría/caja/datos/autenticación ni garantiza corregido el timeout.

Fuente primaria: [documentación Linux de procfs](https://docs.kernel.org/filesystems/proc.html), consultada26-dic-2026: self, campos de stat (utime/stime/start_time), directorios de tareas y límites de identidad/lectura. Se leen exclusivamente /proc/self/task/<tid>/stat; no cmdline/environ/mem, procesos ajenos, escritura o privilegios adicionales. Enumeración máxima128 hilos y entrada stat16KiB. Parser soporta espacios/paréntesis en comm, valida identidad/estado/campos, conserva contadores BigInt. No se exportan tid, pid, nombres, rutas o errores internos. Los ticks se serializan como cadenas decimales, sin asumir frecuencia ni convertirlos a microsegundos.

Cada lectura compara con la anterior: agrupa principal y otros sólo si tid y start_time coinciden. Nuevos/desaparecidos/reutilizados quedan contados y excluidos del delta, no imputados como CPU cero completa. Snapshot no atómico; una aparición y desaparición entre lecturas puede no observarse. Intervalo/tiempo de lectura son medidas del observador e incluyen trabajo de medición; no CPU exclusiva ni SLO. No sumar con microsegundos de proceso o pesos V8 de otra ventana. No acredita independencia, custodia ni producción.

Aceptación: diferencias exactas de contadores grandes; rechazo de campos corruptos, retrocesos de CPU/reloj, pérdida/reinicio de principal, IO/plataforma/capacidad/listados inválidos; cierre idempotente y whitelist; integración con observador existente y fallo cerrado del diagnóstico; lectura Linux real de worker propio. Optin FP_BROWSER_HILOS_DIAGNOSTICO=1 sólo en el paso backend autorizado, junto al observador actual. Si optin falla, el diagnóstico no declara cobertura completa. Fuera de optin, salida anterior conservada. Sin timers propios/subprocesos/servicios/costos nuevos.

El archivo backend protegido, normalizador, casos32/33 TAP, concurrencia2,48 altas/bcrypt12 y límites120000/180000ms se conservan. Ningún gate se retira, cambia a continue-on-error o se amplía. Sólo se agrega una variable al paso existente; mantener ocho jobs V81 y checks generales.

## Validación y evidencia

28 pruebas nuevas. Primera dirigida63:62 aprobadas/1 fallo por estado stat omitido; se añade validación, no se elimina caso. Final68/68 con recursos/diagnóstico/medición HTTP existentes,0 fallos/omisiones/cancelaciones,451.436006ms. Worker Linux propio observado con CPU de otros hilos positiva; worker terminado y observador cerrado en finally. Prueba no atribuye ese coste a bcrypt. Sintaxis/diff/contratos y CI completo del SHA publicado pendientes al preparar este documento. No llamar aprobación local a ejecución contra Mongo real: se verificará en CI.

Publicar sólo integración con lease/force:false, padre real/árbol iguales; releer PR389 y base antes de mover ref. Cierre debe registrar SHA/árbol, runs/jobs exactos y observación saneada de hilos del backend nativo. Si falla CI, conservar fallo y diagnosticar sin reintentos para buscar verde. Checkpoint posterior necesita sus propios checks, incluido PR V81.

## Siguiente paso y límites

Contrastar intervalos de CPU principal/otros y conteos con fases/HTTP en el ensayo actual. Una ejecución verde no demuestra causa del timeout corregida; el nativo sólo mide hilos de Node, no Mongo/Chromium hijos ni CPU exclusiva de bcrypt. Mantener estabilidad pendiente hasta evidencia suficiente; no atribuir regresión/mejora causal por comparación de runners distintos.

#407/operación: custodio independiente real, copias durables independientes/retención/acceso/claves separados, roles/índices efectivos productivos, restauración aislada/RPO-RTO, históricos/migración y aceptación de dispositivos siguen pendientes. Render requiere workspace confirmado para inspección; no seleccionar arbitrariamente, no consultar credenciales ni desplegar versiones parciales. No merge hacia feature/main, cambios Empresarial/Blushéa, datos reales ni servicios/costos nuevos. Tarea activa; continuidad sujeta a entorno/servicio.
