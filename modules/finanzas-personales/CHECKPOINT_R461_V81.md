# R461 — cobertura temporal del perfil y CPU compartida

2026-12-31. Fuente verificada 94d8be0cf5e9f5e0f84f065c7862a4a489e858b0; PR #389 abierto, base feature/finanzas-personales 1bc33d8518ef7f3d319f98126cbc87540a47fba4; #407 abierto. CI de fuente: Seguridad push 52926169037, Seguridad PR 52926177092, Gate 52926177184, V81 PR 52926177116 (8/8), todos success. V81 push no activado por rutas documentales. Instrucciones y checkpoint R460 revisados; sin AGENTS.md adicional en checkout.

Cero bloques funcionales implementados: se documenta una limitación demostrada del experimento existente, sin presentarla como optimización. No se cambian cálculos, escenarios, límites ni código.

## Evidencia nueva

Job mongo-privileges-v81 163857715991 del workflow 52926177116, SHA fuente exacto. El profiler de muestreo existente arranca antes del ensayo y corta a 30007930 us, 27615 muestras. Su hoja INACTIVO pesa 18189773 us de 30006785 us; estos pesos NO son CPU de proceso. ARCHIVO_DIARIO_MANUAL_CAPACIDAD comienza a 70892.880272 ms y acaba a 81046.894368 ms del ensayo: fuera de la ventana inicial. No es válido usar la inactividad V8 de los primeros 30 segundos como explicación del costo de archivo.

Contadores del proceso al inicio/fin del caso: 54466299 y 65289434 us de CPU; diferencia 10823135 us, frente a 10154.014096 ms de pared. Incluyen hilos nativos, observador y trabajo de otro caso concurrente; no son CPU exclusiva del caso ni de Chromium/Mongo hijos. El solapamiento y ámbitos distintos impiden sumar o atribuir estas magnitudes a Home/Resumen o bcrypt. El caso conserva 100 registros originales, consultas, exportación/recuperación cifrada, aislamiento, cambios de sesión y respuesta perdida; no se retira ninguna aserción para ahorrar tiempo.

## Criterio y siguiente paso concreto

Cumplido: inspección del escenario real y demostración de que el perfil inicial no cubre el intervalo de interés. No cumplido: causa raíz ni mejora de latencia. La evidencia JSON conserva el DTO del profiler y contadores; no contiene datos de usuarios reales. Siguiente experimento: alinear la ventana del profiler existente con el inicio/fin real del caso de archivo, manteniendo un intervalo acotado y distinguiendo CPU del proceso de pesos V8. Antes de implementar, verificar que el mecanismo no altera el escenario protegido, no admite destinos productivos, no relaja fallos y se drena incluso ante timeout; probar comienzo tardío, cierre y fallo del profiler. No añadir otro instrumento nominal ni atribuir CPU por duración de callbacks. Sólo después decidir una optimización funcional con A/B sintético equivalente.

## Continuidad y límites

Publicar exclusivamente con lease sobre fuente verificada; cotejar archivos completos y CI del SHA documental, registrar enlaces posteriores en PR. No heredar CI del padre. Mantener 120s, concurrencia 2, bcrypt y 48 identidades. No main, Empresarial, Blushéa ni datos reales. Sin merge a feature o despliegue Render. #407 sigue pendiente de custodio independiente real/recibos, roles e índices efectivos productivos, respaldo independiente/retención/acceso y restauración aislada autorizada con RPO/RTO medidos, aceptación operativa/dispositivos y compatibilidad global. No se certifica seguridad, recuperación o capacidad de producción.
