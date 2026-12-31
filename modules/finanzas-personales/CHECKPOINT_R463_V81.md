# R463 — causas de cierre verificables del perfil dirigido

2026-12-31. Fuente/HEAD verificado 9a3fc28d559c3461f33ab5f0dec727acc2fd113a; PR #389 abierto, sin merge, rama integration/fp-hormiga-clasificacion-credito-v81 hacia feature/finanzas-personales, base1bc33d8518ef7f3d319f98126cbc87540a47fba4. #407 abierto, actualizado2026-10-21, sin nueva evidencia operativa. Instrucciones y R462 revisados; sin AGENTS.md adicional en checkout.

## Estado y bloque

CI fuente verde: 52942773090, 52942773141, 52942779712, 52942779760 y52942779792; ambos V81 8/8. R462 produjo captura dirigida real de13634503us en job163912878440, pero el cierre manual reutilizaba el rótulo BUCLE_VACIO. Ese rótulo no correspondía al evento real y el extractor sólo aceptaba VENTANA_30S.

Implementado: publicador acepta causas acotadas; controlador transmite FIN_CASO, ERROR_CASO, ABORTO_CASO o FIN_PROCESO. Primera causa de cierre gana, incluso si timer y finally compiten. VENTANA_30S mantiene prioridad cuando corta antes; modo histórico sin argumento conserva BUCLE_VACIO. Motivos ajenos se rechazan antes de cerrar/publicar. Precarga y señal de aborto pasan su motivo explícito. Extractor acepta FIN_CASO sólo con caso ARCHIVO_DIARIO_MANUAL_CAPACIDAD y atribuyeCaso=false; conserva identidad y rechaza aborto/error/cierre de proceso/caso ambiguo como fin normal. SHA, ámbito, CPU coherente y demás flags siguen siendo obligatorios. No se modifica el escenario backend protegido, goldens, workflow, cálculos, dependencias, límite120s, concurrencia2, bcrypt o48 identidades.

## Criterios y evidencia

Aceptación: distinguir motivos verdaderos sin duplicar publicación; mantener compatibilidad histórica y prioridad del temporizador; conservar fallo original; rechazar perfiles incompletos para consumo normal; integrar en precarga/diagnóstico/extractor; observar CI del SHA publicado y comprobar DTO real.

Node20.20.2: dirigidas iniciales46/46, 0 omisiones,1691.364347ms. Tras integrar extractor:51/51,0 omisiones,2685.556553ms. Suite completa5215 pruebas,5206 aprobadas,0 fallos,9 omitidas,159340.880635ms. Pruebas incluyen precarga nativa exitosa/fallida, reloj de cierre, idempotencia, competencia timer/finally, cierre durante cuerpo y motivos inválidos. Instalación npm ci --ignore-scripts --no-audit --no-fund243 paquetes, sin cambios en lock/manifest. La ampliación final del extractor se cubrió con las51 dirigidas y quedó incluida en los5215 casos de la suite. CI nuevo pendiente: no heredar verde del padre; enlaces y DTO posteriores se conservan en PR.

## Continuidad y límites

Publicar sólo con lease, cotejar blobs completos, verificar todos los workflows activados para SHA exacto. Siguiente: extraer DTO FIN_CASO con extractor estricto y comparar ventana CPU/categorías sin sumar pilas ni confundir pesos V8 con CPU o atribuir exclusividad a un caso concurrente. No hay optimización de latencia demostrada. Se debe aislar hipótesis BSON/Node/esperas con experimento sintético equivalente antes de cambiar servicios financieros.

Sin merge a feature ni despliegue Render. #407 pendiente de custodio independiente real/recibos, roles/índices/validadores productivos y separación administrativa, respaldo independiente con retención/acceso y restauración aislada autorizada con RPO/RTO medidos, aceptación operativa/dispositivos y compatibilidad global. No main, Empresarial, Blushéa, datos reales o facturación. No se certifica seguridad, recuperación ni capacidad de producción.
