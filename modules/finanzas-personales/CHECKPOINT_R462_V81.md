# R462 — ventana de perfil alineada con archivo

Fecha 2026-12-31. Fuente verificada 4920b87625e8af878c37d1d0b1c1de41aca612b2; PR #389 abierto sobre feature/finanzas-personales, base 1bc33d8518ef7f3d319f98126cbc87540a47fba4. #407 abierto. CI fuente aprobado: 52933376363, 52933384949 (V81 PR 8/8), 52933384951, 52933384815. Instrucciones y R461 revisados; sin AGENTS.md adicional en checkout.

## Bloque y aceptación

Extender el profiler existente, sin añadir otro medidor: modo optin FP_BROWSER_PERFIL_CASO=ARCHIVO_DIARIO_MANUAL_CAPACIDAD espera entrada al caso antes de iniciar V8, conserva corte máximo de 30s, cierra al terminar o abortar y rechaza otro nombre. El modo inicial anterior permanece disponible sin esta variable. La validación de destino sintético y NODE_ENV=test ocurre antes de iniciar ambos modos. Criterios: inicio tardío real, publicación única, cierre idempotente, aborto, caso ausente bloqueante, aserción original conservada y fallo del profiler bloqueante; integración y CI exacto posteriores deben verificarse.

La integración está en el helper de diagnóstico y la precarga ya existentes; no cambia un byte del escenario backend-recuperacion.browser.cjs ni sus goldens. Workflow personal activa sólo el modo dirigido en el paso que ya tenía profiling. Concurrencia2, 120s, bcrypt y48 identidades intactos. No código financiero, dependencias, datos reales ni servicios Render modificados.

## Validación local

Node 20.20.2. Primera ejecución dirigida: 35 aprobadas/2 fallos por NODE_TEST_CONTEXT heredado por el padre del fixture nativo; se excluyó ese contexto al crear el runner, igual al harness existente. Dirigidas finales: 37/37, 0 omisiones, 2053.301752 ms. Suite completa: 5204 pruebas, 5195 aprobadas, 0 fallos, 9 omitidas; 174438.200214 ms. git diff --check correcto. Instalación npm ci --ignore-scripts --no-audit --no-fund (243 paquetes), sin modificar lock/manifest.

La captura dirigida siempre declara abarcaTodoEnsayo=false y atribuyeCaso=false: puede solaparse otro escenario y contener hilos/observador. No acredita CPU exclusiva ni una mejora de latencia. Si falta el caso, se publica CASO_PERFIL_NO_EJECUTADO y la precarga marca salida fallida; un aborto no convierte el ensayo en aprobado. El corte de30s y fallback de proceso reutilizan el publicador existente. CI del SHA nuevo pendiente de observar, sin heredar verde del padre; resultados/enlaces posteriores quedan en PR.

## Siguiente paso y límites

Examinar el DTO dirigido y su ventana CPU en el job mongo-privileges-v81 del nuevo SHA; contrastar categorías V8 con contadores de proceso y fases. No atribuir espera/CPU a Home, Resumen o bcrypt sólo por coincidencia temporal. Una optimización requiere hipótesis y A/B sintético equivalente, escenarios y límites intactos. Este bloque implementa medición alineada, NO remediación demostrada de rendimiento.

Sin merge a feature ni despliegue Render hasta completar aceptación global. #407 pendiente de custodio independiente real/recibos, roles e índices/validadores productivos y separación administrativa, respaldo independiente con retención/acceso y restauración aislada autorizada con RPO/RTO, aceptación operativa/dispositivos y compatibilidad global. No main, Empresarial, Blushéa ni facturación. No garantías de seguridad o recuperación.
