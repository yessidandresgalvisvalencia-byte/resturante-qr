# Ahorro y traspasos: cuentas explícitas — r155

2 de diciembre de 2026, Colombia. Padre real `9d82157d339e5de405fb3c8ff057ad0c96c978b1`, árbol `1e86dc65b4b96817d2fb8e489d0c8c927526c0a2`. Base `feature/finanzas-personales`: `652126a03f19fbec3c529cad1e84bff11cd3699e`. [PR389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin integrar; [407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) es issue, sigue abierto con cuatro comentarios. Se revisaron instrucciones disponibles, matriz y checkpoint r154; no hay AGENTS.md versionado encontrado en este checkout. Alcance exclusivamente personal.

## Hallazgo y bloque seleccionado

Al contrastar ahorro/metas con código real apareció un camino financiero existente: `AHORRO_ACTIVO`/`TRANSFERENCIA_PROPIA` en aprobación conversacional. El parser escogía origen/destino por orden fijo del catálogo; “de Daviplata a Nequi” podía invertirse. Ahorro sin cuentas quedaba LISTO; la aprobación usaba EFECTIVO por defecto y podía crear AHORRO/destino automáticamente. Una meta declarada tampoco constituye una reserva financiera.

Un bloque candidato implementado de identificación/aprobación segura y presentación; aceptación remota pendiente. No se cuenta como cierre completo del ahorro ni de #407.

## Criterios implementados

1. C1 extrae dirección expresada con preposiciones, no orden de catálogo. Dos menciones distintas y dirección explícita; faltantes, cuentas repetidas o terceras cuentas quedan en revisión. Ahorro no inventa origen/destino; ayer/mañana conservan fecha civil. Vocabulario reconocido acotado, no intenta adivinar bancos o cuentas desconocidos.
2. C2 exige nombres explícitos del original y entero seguro positivo, sin defaults. En snapshot propio acotado a500 cuentas, resuelve nombre normalizado NFKC/mayúsculas/espacios solo si único; exige IDs, propietario, activa, COP, saldos seguros, fondos suficientes y destino sin overflow BigInt. Cuenta inexistente requiere su flujo de alta; no se crea por aprobar un traspaso.
3. Verifica ciclo de ambas cuentas antes de escribir. Conserva débito/crédito atómicos existentes, invalidación de conciliación, outbox y recibo de aprobación. Aprobación usa el item original sin coerciones de Mongoose. No genera ingreso/gasto para representar un traspaso.
4. Antes de leer cuentas, contrasta dirección/tipo/importe con el texto original y su segmentación compartida con captura. Borrador antiguo invertido, fuente ausente/ambigua o dos traspasos indistinguibles se bloquean sin reescribirlo. Los recibos previos se resuelven por su rama histórica de replay antes de esta validación nueva; no se reinterpretan operaciones ya confirmadas.
5. Interfaz muestra origen/destino y razón de revisión escapados antes de aprobar; respuesta de otra sesión no se presenta. Advierte que un traspaso no acredita reserva para una meta. Caché personal `20261202-traspaso-explicito-v81`; demás productos sin cambios.

Código principal: `services/cuentasTraspasoConversacionalPersonal.service.js`, `interpreteFinanciero.service.js`, `aprobacionConversacional.service.js`, `public/finanzas-personales.js`. Integración de snapshot/rutas de aprobación existente conservada; sin esquema, colección, privilegio, dependencia, migración ni reparación nuevos.

## Evidencia y límites

Reproducción contra el archivo del padre descargado por git, compilado aislado: fallan los cuatro criterios esperados (Daviplata→Nequi, Bancolombia→Nequi, ahorro sin cuentas y mención sin dirección). No se usó HEAD antiguo como base. `test/finanzas-personales/cuentasTraspasoConversacional.test.js`:16 casos nuevos sobre parser, contrato original, selección, capacidad, dueño/ambigüedad, límites monetarios, snapshot/ciclos, función real de aprobación y función real de UI/sesión.

| Verificación definitiva | Resultado |
| --- | --- |
| Nuevos casos + fecha de hechos + core personal | 102/102 aprobados;16 nuevos |
| `node --test test/finanzas-personales/*.test.js` | 1617 total;1608 aprobados;9 omitidos por integración local no configurada;0 fallos/cancelaciones |
| `npm run ci:personal` | 353 total;349 aprobados;4 omitidos;0 fallos/cancelaciones |
| HTML/cache/aislamiento/reintento de lectura Render | 11/11 aprobados |
| Sintaxis archivos cambiados y diff--check | Aprobados |

Un primer ensayo de módulo tuvo1 fallo por cargar el modelo Cuenta al importar el parser en una prueba de reloj aislada. Se corrigió cargándolo solo al resolver cuentas; no se cambió la aserción ni se omitió la prueba. Las cifras definitivas son posteriores a esa corrección y a la validación de procedencia.

Se amplió el helper real autorizado `test/finanzas-personales/helpers/transferenciasConversacionalesAutorizadas.js`: cuenta ahorro explícita existente; rechazo de origen/destino ausentes, cuenta ajena, nombre ambiguo, dirección histórica invertida y fuente ausente; snapshot intacto; recibo/replay/consulta tras respuesta perdida, rollback y carrera conservando total. Marcador `FP_TRASPASO_CUENTAS_EXPLICITAS_MONGO`. Es código de prueba integrado al caso de Mongo existente, **no evidencia de ejecución nueva** mientras Actions no lo ejecute. Las pruebas locales de función/UI usan modelos/transporte sustituidos; no acreditan Mongo autorizado ni navegador real.

No se implementa con este bloque una reserva de dinero para metas. Las cuentas y saldos siguen siendo registros, no saldos bancarios garantizados. El traspaso conserva total y obliga a conciliar; no acredita fondos segregados ni disminuye Disponible Hoy como ahorro protegido. El evento outbox y recibo existentes no sustituyen una cadena financiera append-only de traspasos: ese alcance requiere revisión específica, sin backfill ni mutar originales. No se declara certificación externa ni escala de un millón.

## Liberación y siguiente paso recuperable

REST Actions sin filtro de evento devuelve cero ejecuciones para el padre al reanudar. CI propia de este lote debe verificarse; no hereda verde de ancestros. Git merge-tree del padre con base devuelve el árbol del padre, sin conflictos de contenido; API sigue mergeable=false. No se resuelve esa discrepancia reescribiendo historia o cambiando base/estado del PR.

1. Reabrir instrucciones, este informe, matriz y último HEAD real; revisar PR389/issue407 y Actions de cada SHA publicado. Publicación solo con expected_sha fresco, force=false y árbol local/remoto coincidente.
2. Exigir CI exacta: tres workflows/13 jobs; Mongo110/110 incluyendo marcador nuevo, Chromium33/33 sin fallos/omisiones/cancelaciones. No se incrementaron timeout/cuotas ni se desactivaron gates.
3. Próximo bloque independiente: revisar trazabilidad financiera durable de traspasos/ahorro. Reproducir si recibo + outbox permiten detectar ausencia/adulteración del movimiento de ambas cuentas; diseñar evento append-only versionado y vínculo atómico con recibo/caja, preservando semántica histórica sin inferir ni migrar automáticamente. Solo después integrar reservas/aportes/retiros de metas sin duplicar caja o Disponible Hoy.
4. Permanecen pendientes reales de #407: custodio/anclas/revisión independientes, backup durable independiente con retención/accesos/credenciales separadas, restauración operacional aislada/RPO-RTO reales, Mongo insert-only/índices/migración/configuración operativos, dispositivos/Safari/carga/seguridad/compatibilidad y verificación final trazable.

Sin merge a feature, sin Render parcial, sin main/Empresarial/Blushéa, datos reales, costos o servicios nuevos. Tarea activa; hay trabajo independiente disponible aunque CI y evidencia operacional estén pendientes.

## Checkpoint publicado r155

Código `cc72101d9c4edfc20cf6246a3fedada47cf31d54`, árbol local/remoto `2af65e7d004c1d8b04070825ae52be70efb25d84`, padre `9d82157d339e5de405fb3c8ff057ad0c96c978b1`. Publicación con expected_sha exacto y force=false. La primera lectura de PR tras mover la referencia aún no reflejaba el commit; se detuvo la secuencia y se cotejaron PR y REST git/ref, ambos confirmaron cc72101d. No se repitió ni forzó la escritura.

Actions REST sin filtro para cc72101d devuelve total_count0 después de publicar: **CI pendiente**. No se atribuye ejecución Mongo/Chromium nueva ni cierre del bloque remoto. Este checkpoint documental descendiente requiere CI propia también. Base intacta; sin merge ni Render. Retomar los pasos anteriores sobre HEAD real y evidencia append-only de traspasos; tarea activa.
