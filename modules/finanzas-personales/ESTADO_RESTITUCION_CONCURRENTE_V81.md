# Restituciones V81: estado coherente antes de HTTP y escritura — r249

11 de diciembre de 2026, Colombia. Un bloque de protección de recuperación/reintento, sin cambios de modelos, rutas financieras, índices, permisos ni caja.

## Entrada, hallazgo y prioridad

HEAD remoto38c191a97305927bde1f343e0673602204ecfa2b/árbol0ad7193cbcb5b17b467113091868631db6199da4 igual al índice local; CI48737597116 success. PR389 abierto/no fusionado, base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e intacta; #407 abierto, cuerpo y cuatro comentarios releídos, sin evidencia independiente nueva. README raíz/módulo, continuidad, matriz y contratos r247/r248 revisados; sin AGENTS.md local. gastoInteligentePersonal.service.js conserva fechas futuras/autorización estricta; no repetir trabajo resuelto.

Se difiere cierre no aplicado/archivo para corregir un fallo reproducible del nuevo diario. Regresión inicial: siete casos, seis fallos y uno aprobado. Reenviar podía invocar POST y resolver podía invocar GET con marca INCIERTA después de conservar el diario activo. confirmar podía conservar un recibo que el llamador modificó mientras se calculaba su hash; un cambio de la copia original se detectaba después de escribir la confirmación. La planificación también leía un paquete mutable después de esperar.

## Contrato y criterios de aceptación

- Recibo, paquete y plan quedan copiados antes del primer await de sus operaciones. Las mutaciones posteriores del objeto externo no modifican el contenido validado o instalado.
- Antes de confirmar, verificar recibo nuevo, diario completo y procedencia. Conservar fotografía del diario, marca y copia original; volver a comprobarla antes de escribir. Cambio ajeno, fuente alterada, otro recibo corrupto o sesión vencida rechazan sin sobreponer los bytes observados.
- Resolver exige diario/procedencia instalados y verificados antes del GET. Un cambio del diario durante la respuesta no cierra el pendiente. No aplica automáticamente recibos importados.
- Reenviar exige verificación previa a la confirmación explícita y nueva verificación antes de invocar API, con la misma solicitud pendiente/cuerpo/ID. Instalación incierta o fuente cambiada impiden llamadas HTTP. La ruta conserva autenticación/idempotencia/transacción propias; ningún bloqueo local las reemplaza.
- Eventos storage de la copia original del propietario invalidan selección/Disponible Hoy y revalidan; otra cuenta no modifica la vista. No se envía ninguna llamada por el evento.
- Recuperar con el mismo archivo reanuda las etapas conservadas, después permite GET propio. No limpiar, borrar, reemplazar otro diario, cambiar estados financieros ni fabricar confirmaciones.

El Web Lock existente sigue protegiendo las operaciones del diario entre pestañas cooperantes. Las fotografías locales no son una transacción de base de datos ni protección contra código con control del mismo origen o del equipo.

## Validación y reproducción

Doce pruebas nuevas,37 dirigidas con r247/r248: todas aprobadas,0 fallos (1490ms). Incluyen instalación parcial, consulta/reintento sin API, cambio de marca/copia/diario durante hash, recibo/plan/paquete externos mutables, otro recibo corrupto, sesión vencida y evento storage aislado. Local ci:personal349 aprobadas/4 omitidas/0 fallos (3023ms). Módulo2538 aprobadas/9 omitidas/0 fallos (26774ms). Fuenteee7d8f39dd976ecf7dc9d6f9ef16cbc12940ed70/árbol1ee5b7544893c4d28863fd5a8518d38f1efdb7db; CI48739791733/48739791744 success12/12. MóduloCI2538/9/0, núcleo85/85 y contratos61/61; Mongo111/111 (75818ms), navegador/backend33/33 (94860ms/120000ms), Chromium9/9 (10872ms). Los escenarios nuevos de interrupción/sinHTTP/reanudación aprobaron en HTTP/Mongo y390/768/1440. Muestra sintética68 colecciones/189 documentos intacta; restauración1043ms/245150bytes, custodiaIndependiente=false/rpoProduccion=false. Evidencia: [evidencias/ESTADO_RESTITUCION_CONCURRENTE_R249.json](evidencias/ESTADO_RESTITUCION_CONCURRENTE_R249.json).

```bash
node --test test/finanzas-personales/restitucionV81EstadoConcurrente.test.js test/finanzas-personales/copiaRestitucionV81.test.js test/finanzas-personales/restitucionV81Interfaz.test.js
node --test test/finanzas-personales/*.test.js
npm run ci:personal
node scripts/gruk-personal-ledger-mutability-audit.js --enforce
```

HTTP/Mongo autorizado: helper real interrumpe instalación tras escritura3, intenta GET/reenvío en UI sin ninguna llamada a API, conserva literal, reanuda con copia idéntica y recupera recibo contextual por GET sin POST. Chromium: inyecta fallo después de persistir diario, verifica marca INCIERTA, clic en reintento y consulta sin POST/GET, conserva originales y reanuda el mismo archivo en390/768/1440. Se ejecutan en CI efímera autorizada, no Mongo local ni datos productivos. No se eliminan casos, gates ni amplían timeouts. Chromium local ausente no cuenta como ejecución funcional.

## Límites y siguiente paso

Este lote no resuelve cierre no aplicado auditable (404 no prueba rechazo definitivo), archivo por páginas/capacidad100, cifrado del almacenamiento activo, cobertura contextual restante V81, aceptación visual manual/dispositivos físicos ni estabilidad/carga. Exportación cifrada no prueba custodia independiente real, retención, acceso separado o recuperación garantizada.

#407, custodio/anclas y copias independientes reales, retención/accesos/llaves/RPO-RTO, roles/índices productivos, migración/compatibilidad/carga/auditoría independiente y dos moderadas dev siguen pendientes. --enforce conserva exit1. Sin merge a feature, Render, main, Empresarial, Blushéa, datos reales ni costos. Tarea activa.

Siguiente: confirmar CI propia del checkpoint documental; después cierre no aplicado auditable y archivo explícito preservando originales, cobertura contextual restante y aceptación visual/dispositivos, luego cuentas/recibos/migración/carga/matriz.
