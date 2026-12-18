# Comprobante de recuperación accesible al propietario — r300

18 de diciembre de 2026, Colombia. Solo Finanzas Personales. Entrada `fd353d2c75cd61231c06f18f9a503d62a76128c8`, árbol `94be406c2908554c555f41c58d05659df50ecf2b`; PR389 abierto/sin fusionar, base feature/finanzas-personales/652126a03f19fbec3c529cad1e84bff11cd3699e. CI de entrada50366473773 success. #407 es issue abierto/cuatro comentarios históricos; no nueva evidencia independiente. Se revisaron instrucciones suministradas, continuidad, matriz, informe r299 y servicio de gasto inteligente: fecha futura verificable, importe del ingreso, saldo conciliado y obligaciones confirmadas siguen siendo exigidos, sin cambios repetidos. No AGENTS.md físico encontrado.

## Bloque completo seleccionado

Interfaz para API de comprobantes r299. Tras recuperar explícitamente una preparación, el UUID devuelto selecciona el panel propio sin leer datos ni modificar storage. El usuario consulta el UUID, descarga desde el intento local una copia cifrada confirmada o abre un archivo en revisión. Se muestran decisión y acuse originales con textContent; null se presenta como ausencia de acuse, sin presumir éxito o fracaso financiero. Fecha declarada por cliente, no hora certificada. No saldo, autorización de gasto, historial completo ni custodia independiente.

La frase tiene campo propio de16..256 y se retira de la UI al iniciar cada acción; no se imprime en avisos ni logs. El componente tiene bloqueo de doble clic y revisión/sesión/UUID/identidad de archivo antes y después de cada await. Logout, cambio de selección, archivo o Limpiar vista descartan respuestas/descargas tardías. Una operación anterior no desbloquea otra nueva. Limpiar solo borra la vista y sus campos, no los originales guardados ni el archivo descargado; no equivale a borrado seguro de memoria ni cancela criptografía nativa ya iniciada.

Apertura exige un solo archivo válido de1byte..12MiB y delega contrato/owner/cifrado a la API r299. No instala ni restaura fuentes, activa controles, registra dinero o hace GET/POST. Descargar desde una copia abierta en otro dispositivo requiere que el intento original exista allí: esta UI no reimporta ni indexa comprobantes. Se conserva el archivo original aparte. No enumera sessionStorage, inventa índices ni migra diarios antiguos.

El montaje de la aplicación usa una fábrica separada sin API HTTP y cuyo control lanza si se intenta usar; no comparte el formulario de otras copias. Selección al terminar adopción y limpieza de sesión quedan integradas; versiones de caché actualizadas para HTML/app/componentes compatibles. No dependencias ni servicios nuevos.

| Aceptación | Prueba prevista/implementada | Límite |
| --- | --- | --- |
| Consulta propia y originales literales | API real local, UUID seleccionado tras recuperación, texto sin HTML | No historial completo ni prueba del saldo actual |
| Copia y apertura | Cifrado real, descarga confirmada, frase errada rechazada, apertura en destino vacío sin instalar | UUID/archivo/frase aparte; no respaldo de MongoDB |
| Fallos y privacidad | Otro dueño, UUID/archivo/frase inválidos, tamaño, múltiples archivos, mensaje genérico, frase borrada | No certificación externa de dispositivo |
| Concurrencia UI | Doble clic, cancelación, logout, archivo cambiado durante text y operación vieja contra selección nueva | Descarta resultados; no presume abortar WebCrypto |
| Integración | Chromium390/768/1440: controles reales, descarga, reapertura, fuentes literales y0GET/POST; backend autorizado en CI | Red interceptada en recorrido UI nuevo; físico/Safari/manual pendientes |

21 pruebas dirigidas21/21 (845.066231ms). Suite local3895:3886 aprobadas/9 omitidas/0 fallos/0 canceladas (139186.430491ms); ci:personal349 aprobadas/4 omitidas/0 fallos (2364.065189ms). --enforce termina1 por evidencias reales pendientes, sin patrones inspeccionados de mutación. CI del SHA publicado y capturas se registran en el checkpoint final. No bajar gates, cuotas, esperas o timeouts. Rendimiento máximo r299 sigue pendiente, no se declara corregido por este cambio de interfaz.

## Inspección del indicador dirty de PR389

Lectura REST fresca sobre el HEAD de entrada: mergeable=false, mergeable_state=dirty, rebaseable=false. Sin embargo compare base652126a03f19fbec3c529cad1e84bff11cd3699e...fd353d2c75cd61231c06f18f9a503d62a76128c8 devuelve status=ahead, ahead_by=863, behind_by=0 y merge_base_commit igual a esa base. La comparación devuelve solo300 archivos en su primera página; no se presenta como auditoría integral del diff.

Ensayo local acotado, Git2.56.1: `git merge-tree --write-tree --merge-base=652126a03f19fbec3c529cad1e84bff11cd3699e 652126a03f19fbec3c529cad1e84bff11cd3699e 94be406c2908554c555f41c58d05659df50ecf2b` terminó0 y devolvió exactamente94be406c2908554c555f41c58d05659df50ecf2b, sin rutas de conflicto. Usa el árbol exacto de entrada y base explícita informada por GitHub; no reconstruye ni certifica la política interna de merge del servicio. No modifica refs, index, working tree, feature ni main. No se ejecutó merge/rebase real ni se intentó actualizar la base para forzar el indicador.

Por tanto r299 documentó correctamente el indicador pero **no hay rutas de conflicto demostradas que justifiquen cambios de código**. Queda una discrepancia de metadatos de integración que debe volver a comprobarse; causa no determinada. No afirmar que se resolvió ni que GitHub aceptará una integración. #407 y aceptación final siguen impidiendo integrar/desplegar aunque el árbol sea compatible. Se avanzó en este bloque independiente de UI.

## Siguiente recuperable y liberación

Publicar con HEAD/base comprobados y expected_sha/force=false, CI exacta, informe/capturas/evidencias/SHA versionados. Luego índice recuperable de intentos nuevos sin perder intentos antiguos no indexados ni inventar historial completo; medir y optimizar capacidad100 sin bajar guardas o aserciones, y seguir la discrepancia dirty con evidencias. No cambiar main, Empresarial o Blushéa para simular integración.

Liberación pendiente: #407/--enforce1, custodio/anclas/backups independientes con retención/accesos/llaves/restauración aislada y RPO-RTO reales, permisos/índices/validadores MongoDB/admin-app separados, migración/carga/compatibilidad/dispositivos/auditoría externa e informe final. npm desarrollo2moderadas pendientes; no nuevas dependencias. Salud/live/configuración actuales Render no revalidados; último contexto sin workspace confirmado. Sin merge/Render/datos reales/borrados/restauración productiva/costos nuevos. Tarea activa.

## Fallo de CI inicial y corrección del ensayo

Fuente inicial4d812b8d3594ab2526cbbacf786fc8ba190fab9a: browser155416450883/run50376418553 terminó17/18 aprobadas,1 fallo,0 canceladas/omitidas (101778.090629ms). El recorrido nuevo390px sí completó consulta/cancelación/descarga/reapertura/fuentes literales. Después falló espera30000ms en rotacion-preparada-v2.browser-helper.cjs:19:271: esperaba rechazo de activación sin GET, pero el nuevo subrecorrido había dejado el diálogo sintético en modo cancelar. No acredita el caso esperado ni768/1440px. Se corrige el modo de confirmación del fixture antes de la activación confirmada que debe rechazar falta de GET; permanecen todos los controles, aserciones, cuotas y timeouts. No cambia la aplicación ni cuenta como otro bloque. Verificar nueva fuente completa en CI y conservar este fallo como evidencia.

## Revisión visual del mismo bloque

La fuente20da9f30d302ff0aa21b323d24b3297c182850ac aprobó Chromium18/18 y el recorrido nuevo en390/768/1440, con capturas y hashes cotejados. La revisión visual mostró etiquetas contiguas al botón anterior en anchos medianos/grandes. Se agrega CSS limitado al panel para separar etiquetas/acciones y limitar campos al ancho disponible, más comprobación geométrica de esas dos etiquetas sin quitar aserciones previas. No cambia datos, lógica, límites ni cuenta como otro bloque. Verificar el SHA final y sus nuevas capturas; las capturas anteriores no se presentan como aceptación del CSS final.
