# Metas, borradores y revisión de ingresos: conservación del control V81

Fecha: 2 de diciembre de 2026. Solo Finanzas Personales.

## Punto de partida y plan

HEAD remoto verificado `c6dbdf2550722bf4c61c07a51859f07550d55ace`, árbol `fc7282d31c3ebf64c7c74f1bafc1d40182d63b53`. PR #389 abierto/no integrado; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto con cuatro comentarios, sin evidencia independiente nueva. No hay AGENTS.md versionado en los directorios revisados; se aplican instrucciones del usuario y continuidad/matriz/informe r146.

Un bloque seleccionado: evitar que confirmarRevisionTrabajo, confirmarCreacionMeta, confirmarCicloMeta y confirmarCicloBorrador pierdan solicitudes externas al cerrar sus pendientes. Origen y escritores de copias se revisarán después, sin fingir cobertura de este cambio.

## Implementación y aceptación

Los cuatro confirmadores reutilizan resolverControlConfirmado. La raíz persistida se coteja con la vista antes de retirar la referencia propia; una incorporación externa, pérdida de otra clave, raíz dañada/ausente o fallo de lectura conserva los originales y bloquea asesoría. La convergencia entre instancias solo acepta la resolución de la misma clave cuando las demás referencias siguen idénticas. No se incorpora ni repara una raíz externa.

La revisión de trabajo copia recibo y cuerpo antes de validar/hash. La resolución comprueba sesión vigente después de la espera, y ya no permite devolver éxito desde caché vacía si apareció un pendiente externo. Mantiene la confirmación idempotente con control coherente vacío. Validación financiera, propietario, huella, estado histórico y límites del recibo no cambian. Los tres cierres síncronos aceptan comprobación opcional de vigencia, conservando sus contratos previos.

Una escritura ignorada o cuota mantiene la solicitud pendiente y el bloqueo. Una operación activa, recibo cruzado o usuario distinto no confirma. No hay POST añadido, limpieza, restauración destructiva ni escritura de fuentes financieras. Cache personal actualizado a20261202-metas-revision-control-v81, con orden y aislamiento de scripts intactos.

## Evidencias

- Regresión inicial37casos:26fallaban/11aprobados. Se reproduce pérdida de referencias, falta de lectura y confirmación de revisión desde caché vacía. La protección ante cuota y otros casos ya existentes se conserva.
- Archivo nuevo `test/finanzas-personales/confirmadoresMetasRevisionControl.test.js`:40/40 aprobados. Incluye raíz externa, raíz corrupta/ausente, pérdida de otras claves, lectura fallida, cuota/escritura ignorada, aislamiento, sesión, actividad, convergencia y cambios durante hash.
- Tres pruebas montan los módulos reales de metas y ciclo de borrador con DOM/API de ensayo:GET propio con conflicto conserva raíz literal; recarga del control y segundo GET resuelven solo clave propia; ceroPOST y permanece otra referencia. Son pruebas de integración de código de interfaz, no navegador ni backend real.
- Módulo final1449casos/1440aprobados/9omisiones locales;ci:personal353/349aprobados/4omisiones;cero fallos/cancelaciones. Compatibilidad HTML/cache y reintentos GET11/11. Sintaxis y git diff--check aprobados. No se alteran gates.

## CI y límites

Consulta fresca del wrapper PR para HEAD c6dbdf devuelve workflow_runs:[]. También se consultó el inventario REST de Actions sin filtro de evento:actions/runs?head_sha=c6dbdf2550722bf4c61c07a51859f07550d55ace&per_page=100 devuelve total_count:0. La ausencia no es CI verde ni tiene causa demostrada. Las herramientas disponibles no ofrecen dispatch y no se cambian credenciales/permisos para sustituirlo.

REST de #389 devuelve mergeable:false,mergeable_state:dirty para esos mismos refs. La comprobación local de objetos reales recién obtenidos por fetch, git merge-tree --write-tree base652126a/c6dbdf, termina0 y devuelve exactamente fc7282d sin conflictos de contenido. Se conserva la discrepancia como límite del estado GitHub; no se inventa causa ni se cambia historial/base para forzar preparación.

Este bloque queda implementado y publicado pendiente de CI del SHA exacto. Para contarlo completo:las tres ejecuciones/13jobs personales-gate, Mongo110/110 y Chromium33/33 sin cancelaciones, incluyendo los casos nuevos y archivo/capacidad r145. Las pruebas sintéticas no certifican producción ni protegen contra JavaScript malicioso en el perfil. El control local no es un CAS transaccional entre documentos.

## Siguiente paso y release

Verificar HEAD y CI reales al retomar; si no hay ejecución, conservar bloqueo y avanzar en confirmarOrigenCobro/confirmarRevisionOrigen y sus archivos de recibos. Mantener originales, páginas, recuperación y acuses idempotentes. Después revisar escritores de copias y matriz. El servicio gastoInteligentePersonal ya exige saldo conciliado, obligaciones y fecha futura válida con importe del ingreso; este bloque no cambia esas condiciones.

#407 y despliegue siguen pendientes de evidencias reales: custodio independiente/anclajes;backup independiente durable,retención,acceso y credenciales separados;restauración aislada conRPO/RTO;roles/índices/configuración/migración operativos;dispositivos/Safari/carga/revisión independiente e informe final. Sin merge a feature,sin Render,sin main/Empresarial/Blushéa,sin datos reales ni costos nuevos. Tarea activa.


## Checkpoint de publicación

Código `63761d5f9876c03eb451aa41acd02bc64625674a`, árbol `994f2314d0d4160fc1bcb05b253983f2bb126577`, padre `c6dbdf2550722bf4c61c07a51859f07550d55ace`. Publicado en integración con expected_sha exacto,force:false;árbol remoto igual a git write-tree. Consulta REST Actions sin filtro de evento tras publicar:total_count0/workflow_runs[]. CI propia pendiente, sin atribuir resultados de ancestros. Cotejar también HEAD documental al retomar. El requisito exacto sigue siendo CI13jobs/110Mongo/33Chromium del SHA vigente, sin cancelar casos ni relajar gates. No hay integración ni Render. Siguiente bloque independiente:origen/revisión específica conservando recibos/páginas y pruebas de fallo;la tarea continúa activa.
