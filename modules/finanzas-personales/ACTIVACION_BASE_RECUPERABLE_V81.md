# Activación recuperable de copia base V81 — r271

Entrada verificada: `87b1b254eca055dd9be48f5c78e5a236ac79f85a`, árbol `def7a0eeb9347dcd57f98ce1c5aa823b491bfb46`, CI49000679930 success4/4. PR389 abierto hacia feature/finanzas-personales, base652126a03f19fbec3c529cad1e84bff11cd3699e intacta. #407/cuerpo/cuatro comentarios revisados; bloqueo independiente sigue abierto. Instrucciones, README, continuidad, matriz y gastoInteligentePersonal revisados; próximo ingreso futuro y compra estricta ya implementados, sin repetirlos.

## Bloque y criterios de aceptación

Un bloque: instalar y revalidar evidencias base de una copia en cuarentena, por confirmación explícita, sin registrar dinero. Requiere todas sus referencias con recibo propio cotejado en esta instancia y el mismo JWT; máximo100 referencias para el catálogo activo. No instala copias con referencias sin recibo ni trunca las101–200 que puede conservar la cuarentena.404 no demuestra rechazo definitivo.

- Conserva paquete original, marca de cuarentena y recibos cotejados sin reemplazarlos. Vuelve a validar propietario, esquema, cuerpo, centavos textuales, hash C1 y sobre original. No toma un hash local por firma externa.
- La instalación pertenece al controlador del estado financiero. Construye un plan determinístico con huella, exige destino base vacío y verifica origen/destino/sesión/revisión antes y después de cada escritura. Marca INCIERTA separada antes de escribir; acuse INSTALADA separado al completar. Ambas constancias se conservan. No hay transacción atómica entre claves del navegador.
- Solo escribe copias individuales ausentes, catálogo ausente y control vacío `[]`; todos los eventos importados deben tener recibo propio confirmado. Si faltaba copia individual en el archivo pero había sobre en catálogo, crea esa copia desde el sobre y conserva la ausencia original en el paquete. No modifica MongoDB, saldos, movimientos o pagos.
- Si falla cuota, escritura/readback o sesión, conserva originales y el bloqueo. Reintento solo admite raíces parciales exactamente iguales al mismo plan; destino o constancia contradictorios no se sustituyen. Sin constancia de instalación no se reconstruye desde un acuse aislado.
- Recargar, salir, cambiar JWT o fallar un nuevo cotejo revoca adopción en memoria y exige consultar recibos propios por acción explícita y revalidar. Constancia alterada o ausente bloquea adopción; el acuse ausente solo puede completarse como reanudación del mismo plan con marca INCIERTA original y raíces cotejadas, sin sustituir contradicciones. La revalidación no reescribe; admite entradas legítimas añadidas al catálogo y conserva pendientes nuevos, con sus bloqueos normales.
- Activación no autoriza gasto ni acredita saldo actual. Invalida Disponible Hoy antes de intentarla. Cualquier recomendación posterior exige lectura actual consistente y todos los demás gates. Mantiene marcas y evidencia originales incluso después de activar.

## Validación y evidencia

Pruebas unitarias de éxito/confirmación/cancelación, sobres literales, cuota en cada fase, escritura ignorada, origen/destino alterados, concurrencia, recarga, pendientes/entradas posteriores, propietario ajeno, JWT/limpieza de sesión y límites100/101. Se mantienen todas las regresiones anteriores de cuarentena/cifrado/cierres.

Integraciones del lote previstas únicamente sobre fixture Mongo autorizado existente, sin iniciar Mongo local: dos recibos propios reales, cuota parcial y reanudación, repetición y revalidación tras recarga, huellas BSON de ledger/caja intactas y cero POST añadidos. Otra copia con intención404 debe seguir bloqueada. Chromium390/768/1440 sobre UI real, red interceptada: confirmación, cancelación, cuota, catálogo visible, recarga/cotejo nuevo, logout y desborde. Los resultados efectivos y SHA exacto se incorporan al checkpoint tras CI; pruebas omitidas locales no sustituyen esas integraciones.

## Límites y siguiente paso

La descarga base posterior incluye raíces activas, no marcas de cuarentena/instalación ni cotejos de sesión: conserva también el archivo cifrado original utilizado. No es restauración completa de MongoDB ni backup independiente. sessionStorage puede perderse al cerrar/limpiar pestaña; conservar archivo cifrado y frase aparte. No protección frente a XSS/control completo del navegador ni certificación externa. La adopción es local y temporal, no un privilegio de servidor ni prueba de estado financiero actual. No se hacen GET/POST automáticos al activar: consultas por referencia a ritmo explícito y sin aumentar cuotas.

Cotas existentes sin ampliar:100 control/100 catálogo/4MiB catálogo/200 referencias en copia/plano8MiB/cifrado12MiB. Las copias más grandes quedan íntegras y bloqueadas, sin pérdida por truncamiento. Requieren archivo paginado y capacidad verificada antes de ampliar alcance. Referencias sin recibo requieren resolución explícita verificable que impida registros tardíos; no reenviar con ID nuevo ni cerrar por un404.

#407, custodia/anclas independientes reales, copias completas/retención/accesos/llaves/RPO-RTO productivos, roles Mongo e índices productivos, cobertura/migración/compatibilidad/carga, auditoría externa y aprobación manual/dispositivos/Safari siguen pendientes. Sin merge/Render/main/Empresarial/Blushéa/datos reales/costos. No se desactivan gates ni se aumentan timeouts.

Siguiente: verificar HEAD/#389/#407/CI y evidencia versionada; resolver intenciones sin recibo mediante protocolo explícito verificable y ampliar archivo/capacidad sin truncar originales. Obtener evidencia operativa independiente para la liberación final.

## Evidencia confirmada

Fuente `b0f9dfa57e47f96162521faab4d63ccbdc2be732`, CI49006772739/49006772760 success12/12 intento1.29 nuevas y2998 aprobadas/9 omitidas/0 fallos locales; Mongo117/117, backend33/33 y Chromium17/17 con390/768/1440 aprobados. [SHA, resultados, artefacto y límites](evidencias/ACTIVACION_BASE_RECUPERABLE_R271.json). --enforce sigue exit1 y #407 abierto; sin merge/Render.
