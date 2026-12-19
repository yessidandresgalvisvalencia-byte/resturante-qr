# Fallos de escritura local y cuota nativa de referencias V81 — r307

19-dic-2026 Colombia. Solo Personal. Entrada/HEAD real9b3297027d2ea6d4ad0d6f81493037d71df53902/árbol3ae3f97a1bc3d719b45be242fc5e3bfe365b661c; basefeature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e. PR389 abierto y CI de entrada50457434488 success; #407 issue abierto/cuatro comentarios históricos sin evidencia independiente nueva. Instrucciones suministradas, continuidad/matriz/pendientes/CI y gasto inteligente revisados: próximo ingreso, conciliación y obligaciones ya tienen validación estricta, no se repite. Sin AGENTS.md físico encontrado.

## Bloque y aceptación

Conservar referencias, copias planas separadas, archivo cifrado único y versiones cifradas verifica cada escritura local inmediata sin alterar el adaptador original. Mantiene identidad para mutex existente, orden de puntero/original/índice y comprobaciones posteriores de estabilidad. No cambia adopción, rotación, fuentes activas ni operaciones financieras. No sustituye permisos de MongoDB o custodia independiente.

Errores seguros sin claves/frases/mensajes internos/cause: CUOTA_LOCAL_AGOTADA para nombres nativos QuotaExceededError/NS_ERROR_DOM_QUOTA_REACHED; ESCRITURA_LOCAL_NO_DISPONIBLE para otros fallos al escribir; ESCRITURA_LOCAL_SIN_VERIFICAR si falla lectura posterior; ESCRITURA_LOCAL_NO_CONFIRMADA si lectura difiere. Se conserva lo durable, no se borra ni hace rollback destructivo. Sesión inválida/conflictos de fuente mantienen rechazo genérico, sin inventar error de cuota. No se renombra cada error de toda la aplicación ni se garantiza distinguir causas después de adaptadores que sanitizan errores.

UI de comprobantes distingue cuota, escritura no confirmada y SecurityError de acceso local. Explica posible pendiente, descargar solo lo verificable y guardar archivo/frase aparte; no propone borrar datos para liberar espacio. Listar/abrir antes de retomar mismo archivo/UUID. No afirma que el guardado fue íntegro, que no quedó nada durable o que registrar dinero tuvo éxito. Frase retirada y errores tardíos de otra sesión descartados; se conservan controles de doble clic/revisión/archivo/sesión. Recursos CP/UI versionados juntos, sin cambiar otros contratos de caché.

| Criterio | Evidencia requerida |
| --- | --- |
| Sanitización | Cuota nativa/legacy y errores de permiso/internos no revelan mensajes, causa, claves ni frase |
| Preservación | Antes/después de cada escritura, rechazo sin borrar lo durable; lectura/exportación de pendiente y retoma mismo archivo |
| Verificación | Escritura ignorada o lectura posterior bloqueada no devuelven éxito |
| Concurrencia | Mismo adaptador entre instancias conserva mutex por usuario; replay sin writes |
| UI | Guías por código/acceso, sin frase/error interno, botones liberados; cuota tardía no pisa otra sesión |
| Capacidad nativa |100 referencias en sessionStorage real de Chromium;101 rechazado sin writes/originales alterados; exportación cifrada real |
| Cuota nativa | Storage.prototype sin parche, relleno sintético hasta QuotaExceededError real, espacio solo para puntero; UI muestra cuota y conserva pendiente literal |
| Recuperación nativa | Recarga con cuota, lista/abre/descarga pendiente sin writes; espacio posterior por ajuste del relleno del arnés permite mismo archivo/replay, fuentes intactas/logout |
| Integración HTTP/JWT/Mongo | Cuota simulada explícita de metadatos, código seguro/pendiente/descarga/retoma/replay y otro dueño; BSON intacto y0HTTP financiero añadido |

Diez tests API y seis UI nuevos (16);60/60 dirigidos (5008.776458ms). Regresión inicial116/116 (14059.241953ms) de referencias/copias/archivo/versiones/UI existentes, antes de añadir nuevos casos. Map100 observado2945.544894ms/13765bytes de índice es ensayo previo de Map, no cuota real. Suite amplia4021:4012aprobadas/9omitidas/0fallos-cancelaciones (222432.965416ms); ci:personal349/4omitidas/0fallos (6052.783434ms). CI exacta con prueba nativa pendiente hasta checkpoint; no se afirma aprobación anticipada. --enforce conserva salida1.

## Ensayo nativo preparado y límites

Contexto Chromium390px nuevo, origen localhost/red interceptada y datos sintéticos:101 decisiones/acuse CLIENTE_LOCAL válidos como metadatos, no eventos financieros ni historia real. API pública con WebCrypto y sessionStorage real conserva100 referencias; no utiliza Map como destino ni parchea Storage.prototype. Compara todos los originales y rechazo101 sin cambios; exporta copia de100.

Solo el arnés llena FP_NATIVE_QUOTA_FILL hasta el error nativo y reduce ese relleno para reservar primero un archivo: puntero cabe, original no. No altera ni borra fuentes personales. La aplicación no libera espacio automáticamente. Recarga/lista/abre/descarga pendiente con almacenamiento todavía limitado; después solo el arnés reduce nuevamente su relleno sintético para permitir original/índice. El usuario confirma mismo archivo y replay no escribe. Se comparan fuentes/copias antes/después y tras logout. GET de arranque/recarga del HTML se distinguen de cero GET/POST añadidos por estos flujos. Captura de aviso y métricas reales se incorporarán al checkpoint si el ensayo aprueba.

Este ensayo no demuestra cuota disponible de cada dispositivo, otros navegadores, modo privado, almacenamiento durable, SLO ni garantía de recuperación. No modifica producción, no borra ni restaura información real y no inventa dinero. Las copias previas pueden permanecer planas; archivos/frases externos separados siguen necesarios. Backend/JWT/Mongo usa cuota simulada local; no confundirla con el ensayo nativo ni una falla de MongoDB.

#407/--enforce1: custodio/anclas reales, backups completos independientes-retención-acceso-claves separados-restauración aislada-RPO/RTO, roles/índices/validadores/migración/compatibilidad/dispositivos y aceptación productiva pendientes. Presupuestos180000/120000ms/concurrencia2/cuotas/casos/gates intactos. npm previo0producción/2moderadas desarrollo; verificar nuevo CI. Dirty sin conflictos demostrados, no forzar merge/rebase.

Siguiente: verificar CI exacta/ensayo nativo y documentar evidencia, perfilado causal del presupuesto y política de claves/retención con consentimiento; obtener evidencia externa real de #407. Tarea activa. Sin merge/Render/main/Empresarial/Blushéa, datos reales ni costos/servicios nuevos.
