# Instalación de revisión de origen: copia y destinos estables V81

Fecha: 2 de diciembre de 2026. Solo Finanzas Personales.

## Plan y estado inicial

HEAD remoto `1ecf6dc7962405fd3b879ca9ebe7062f04347e57`, árbol `84fd48f67116bb58ec4fe0d101970f389acda978`, verificado con fetch de objetos reales. PR #389 abierto/no integrado; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto/cuatro comentarios sin nueva evidencia independiente. Revisadas instrucciones del usuario,continuidad y pendientes;no hay AGENTS.md versionado en los directorios revisados.

REST Actions sin filtro de evento para HEAD:total_count0/workflow_runs[]. No demuestra causa ni equivale a CI verde. No se cambian workflows,gates,credenciales,permisos,historial ni estado PR para forzar preparación.

Un bloque seleccionado:planRecuperacionRevisionOrigen/recuperarRevisionOrigen. Fijar paquete/plan antes del hash y comprobar el destino completo antes de cada escritura de instalación,incluidos páginas,cierres explícitos,copia original y pendientes.

## Comportamiento y aceptación

1. Copiar paquete/plan antes de la validación asíncrona. Hash,datos instalados y copia original corresponden al mismo paquete fijado.
2. Capturar al entrar raíz de recibos,pendientes,revisión y marca de instalación;revalidarlos tras las esperas. Un destino nuevo o diferente no se reemplaza.
3. Mantener un conjunto de valores esperados para marca,raíz,pendientes,copia original,páginas y decisiones de cierre. Cada escritura comprueba todas las claves observadas y verifica su lectura posterior.
4. Escribir INCIERTA antes de instalar. Guardar originales solo si ausentes;los preexistentes deben coincidir literalmente. Al cambiar otra clave,se interrumpe sin limpiar ni sobreescribir el cambio externo.
5. Verificar integridad del registro completo y destinos antes de INSTALADA. Reintentar la misma instalación parcial conserva páginas,cierres y copia original. Reimportar una copia instalada no reabre verificaciones ni pendientes ya resueltos.
6. Recibos recuperados requieren GET propio;404 conserva pendiente y bloqueo. Una copia ni un cierre explícito constituyen saldo actual o permiso de gasto.
7. Mantener cifrado AES256GCM/PBKDF2 600000iteraciones,límites y aislamiento. Cache personal a20261202-instalacion-revision-control-v81,mismo orden de scripts.

## Evidencias

Archivo nuevo `test/finanzas-personales/instalacionRevisionOrigenConcurrente.test.js`:29/29aprobados. Regresión inicial20casos:7fallaban/13aprobados. Copia de ensayo contiene página archivada,recibo activo,cierre explícito sin aplicar y solicitud aún pendiente.

Cubre mutación de paquete/plan,pendientes concurrentes durante hash/marca/copia/página/cierre/raíz,cambios en marca/página/cierre/copia después de guardar raíz,marca ajena durante hash,escritura ignorada y cuota en seis destinos,fallo de marca final,reintento exacto y preservación de originales.

Integra módulo real de interfaz+cifrado+control con DOM/API sintéticos:fallo al instalar pendientes conservaINCIERTA;reintento explícito mantiene originales;0API al importar;dosGET verifican recibos y unGET404 mantiene la tercera solicitud;0POST;reimportar conserva la verificación posterior y el pendiente no resuelto. No es Chromium ni backend productivo ni backup independiente operativo.

Regresiones existentes de copia,archivo,recuperación,legado,cierres,UI y rutas:51/51aprobados. Compatibilidad HTML/cache/reintentosGET11/11. ci:personal353/349aprobados/4omisiones locales;cero fallos/cancelaciones;sintaxis y git diff--check aprobados. Módulo final1548casos/1539aprobados/9omisiones locales,cero fallos/cancelaciones.

## Límites, CI y reanudación

Bloque implementado/publicado pendiente de CI exacta:tres ejecuciones/13jobs personales-gate,110Mongo/33Chromium sin cancelaciones,incluido archivo/capacidad. No contarlo completo hasta comprobar SHA remoto. Las guardas locales no son CAS transaccional entre documentos ni protección contra JavaScript malicioso del perfil. Ante un cambio externo se conservan las evidencias;no se borran datos para desbloquear.

Al retomar:HEAD/CI y este informe+continuidad+matriz. Revisar planes/archivado de ambos registros (argumentos estables,pendientes/marcas/páginas concurrentes y relectura antes de liberar capacidad),luego exportación/copia y matriz. No repetir instaladores/confirmadores ya cubiertos sin evidencia nueva. gastoInteligentePersonal mantiene condiciones estrictas de saldo/obligaciones/fecha futura e importe de ingreso;no se modifica en este bloque.

#407/release requieren evidencia real:custodio independiente/anclajes,backup durable independiente con retención/acceso/credenciales separados,restauración aislada yRPO/RTO,roles/índices/configuración/migración operativos,dispositivos/Safari/carga/revisión independiente e informe final. Sin merge a feature,sin Render,sin main/Empresarial/Blushéa,sin datos reales ni costos nuevos. Tarea activa.


## SHA y checkpoint recuperable

Código `b0f023acb427449149860c274b2992f9b23874d9`, árbol `82d34785b26e8494fa18ac018b01b54f85a99a27`, padre `1ecf6dc7962405fd3b879ca9ebe7062f04347e57`. Publicado con expected_sha exacto y force:false;árbol remoto cotejado con git write-tree. RESTActions sin filtro de evento tras publicar:total_count0/workflow_runs[]. CI propia pendiente,causa no demostrada;no atribuir resultados de ancestros. Verificar también HEAD documental al retomar. Requisito exacto:tres ejecuciones/13jobs personales-gate,110Mongo/33Chromium sin cancelaciones para SHA vigente. Capacidades actuales sin dispatch;no se fuerzan eventos mediante estadoPR ni se reducen gates. Siguiente planes/archivado de ambos registros con argumentos fijados y destino concurrente,luego exportación/copia/matriz. Sin integración/Render;tarea activa.
