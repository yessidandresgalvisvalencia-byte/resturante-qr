# Copia cifrada recuperable del diario de restituciones — r248

11 de diciembre de 2026, Colombia. Un bloque integrado de copia/recuperación del diario local V81, no una copia productiva de MongoDB ni custodia externa acreditada.

## Entrada y alcance

HEAD63c346869050dc3be23a9dc126b4a06634612d19/árbol56e2bfb91ab66e697a2bb57879cf6193dc8e1a55 igual al índice. PR #389 abierto/no fusionado, base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e intacta. CI48734741664 success. #407 abierto, cuerpo/cuatro comentarios leídos sin evidencia independiente nueva. README raíz/módulo y matriz/checkpoint r247 revisados; sin AGENTS.md local. gastoInteligentePersonal.service.js mantiene validación de Home y horizonte futuro ya resueltos; sin repetir ese trabajo.

Se prioriza que intenciones y recibos no dependan únicamente del perfil del navegador. Se añaden exportación cifrada y recuperación explícita para el mismo propietario, conservando el original y sin POST financiero. No modifica ledger/modelos/índices/roles ni producción.

## Contrato y aceptación

Reutiliza finanzas-personales-diario-portable.js sin cambiar su criptografía: AES-256-GCM, sal16 bytes/IV12 bytes aleatorios, PBKDF2-SHA256600000 iteraciones, AAD de versión y frase16–256 caracteres. Límite8 MiB de plano y12 MiB de archivo cifrado; se rechazan tamaños/formatos no admitidos. El paquete interno es exclusivo FP_RESTITUCION_DIARIO_V1 con propietario, diarioOriginal literal y procedencia opcional; no se acepta un paquete de otro diario o dueño.

Exporta entradas completas PENDIENTE/CONFIRMADA, cuerpos e IDs exactos y recibos. No reserializa el diarioOriginal como un historial diferente: se conserva su literal como campo del paquete. Exportar un diario recuperado incluye su paquete de procedencia exacto/huella; se verifica la cadena de procedencia, acotada a8 enlaces y límites de archivo. La descarga no prueba que el archivo se guardó en un medio duradero ni la custodia del proveedor. Frase y archivo de origen no se guardan como credenciales: la frase de los controles se limpia al iniciar la operación y al cambiar sesión; no puede recuperarse si se pierde.

Antes de instalar: descifrar/validar dueño/producto/solicitudes/recibos/capacidad, mostrar cantidad de recibos previos y pendientes, exigir confirmación y Web Lock por propietario. Solo se admite destino vacío o reanudación de la misma copia. No sustituye ni fusiona otro diario existente. Archivo alterado/frase errónea/dueño ajeno/plan obsoleto/sesión cambiada/cancelación no instalan datos.

Instalación local recuperable: marca INCIERTA primero; conservar paquete original en clave por huella sin sobrescribirlo; instalar solicitudes exactas; marcar INSTALADA al comprobar lecturas. Fallos entre escrituras conservan la evidencia ya escrita y el bloqueo; reintentar con el mismo archivo reanuda etapas, no crea otra historia. Marca instalada sin diario activo o fuente alterada falla cerrada, sin reinicialización automática; conservar archivo y recuperar en otro perfil vacío si es necesaria revisión.

Toda entrada importada queda PENDIENTE, aunque el archivo incluyera un recibo CONFIRMADA. Ese recibo original queda íntegro en el paquete conservado. Importar/entrar no consulta automáticamente ni envía POST: se requiere GET propio explícito para cada solicitud antes de liberar su referencia.404 conserva el pendiente. Otra intención ya pendiente en el control general no se elimina. Reimportar la misma copia conserva verificaciones y solicitudes nuevas posteriores, sin resetear a PENDIENTE ni reescribir el diario activo.

UI: controles de frase/archivo/descarga/revisión en Patrimonio, mensajes claros, frase borrada sin afectar motivos o solicitudes, operaciones aisladas por sesión y exclusión entre pestañas. Cambios de marca invalidan autorización de gasto. Si el módulo no carga y existe marca aun sin diario activo, la aplicación bloquea otras intenciones. No hay limpieza automática ni traslado de saldo por restaurar la copia.

| Caso | Evidencia verificada |
| --- | --- |
| Criptografía/formato | Dos exportaciones distintas del mismo origen; frase errónea/tampering/otro dueño/producto rechazados antes de instalar. |
| Recuperación | Original literal, cuerpos/IDs/recibos/procedencia íntegros; todas las entradas por verificar mediante GET. |
| Interrupción | Fallo tras cada una de cuatro escrituras; misma copia reanuda, conserva fuente y no duplica historial. |
| Concurrencia/estado | Plan/sesión/destino cambiado no reemplazan datos; reimportar conserva recibos contrastados e intención posterior; marca sin diario bloquea. |
| Interfaz | Descargar/abrir/consentir; cancelación sin cambio, instalación sin API, GET explícito, otro pendiente intacto. |
| Mongo autorizado | Copia AES real de recibo contextual y controlador recuperado mediante GET real, sin POST ni cambios BSON/caja. |
| Chromium | En390/768/1440 px: descarga real, apertura en otra vista vacía, instalación sin GET/POST, GET explícito y reimportación conservadora; origen intacto. |

13 pruebas nuevas/25 dirigidas con r247 aprobadas. Local módulo2526 aprobadas/9 omitidas/0 fallos (26243ms), ci:personal349/4/0 (3314ms). Fuente728bceabb27cdbadeb6da42ede3875e23fea3fd8/árboldae7d029c051d13770bcfbd15ec7d31b32100c04: CI48736621332 y48736621432 success12/12. MóduloCI2526/9/0, núcleo85/85 y contratos61/61; Mongo111/111 (100010ms), navegador/backend33/33 (110217ms/120000ms), Chromium aislado9/9 (10303ms). Descarga real y recuperación en otra vista390/768/1440 sin GET/POST al instalar; GET explícito y reimportación conservadora aprobados. Controlador HTTP/Mongo real verifica recibo contextual tras importar sin POST. Muestra sintética68 colecciones/189 documentos intacta; restauración aislada1300ms/245150bytes, custodiaIndependiente=false y rpoProduccion=false. Evidencia trazable: [evidencias/COPIA_RESTITUCION_LEDGER_R248.json](evidencias/COPIA_RESTITUCION_LEDGER_R248.json). Chromium local sigue sin ejecutable, no se cuenta como integración aprobada fuera de CI.

## Límites y siguiente paso

El archivo exportado está cifrado; el diario activo y paquetes de procedencia en localStorage no se convierten en almacenamiento cifrado. No prueba resistencia a XSS/equipo comprometido, recuperación ante borrado manual ni custodia/retención/acceso/llaves de producción. La frase se mantiene temporalmente en memoria durante el proceso; no se garantiza borrado de memoria de JavaScript. Sesión local/archivo no sustituyen autenticación del servidor: GET con JWT vigente sigue obligatorio.

No incluye archivo por páginas para superar100 entradas ni cierre explícito no aplicado de intenciones sin recibo; no borrar datos para eludirlos. La capacidad/tamaño/profundidad excedidos requieren revisión y conservar las copias. Los artefactos sintéticos de CI tienen retención limitada; no sustituyen copias independientes reales ni auditoría externa.

#407/custodio y anclas independientes, copias Mongo externas/retención/accesos/llaves/RPO-RTO, roles/índices productivos, cobertura contextual restante V81, migración/carga/compatibilidad y aceptación manual visual/dispositivos físicos siguen pendientes. Rendimiento estable no probado; conservar gates/timeouts/casos. Dos moderadas dev pendientes; --enforce conserva exit1. Sin merge/Render/main/Empresarial/Blushéa, datos reales ni costos.

Siguiente: confirmar CI propia del checkpoint documental; cierre no aplicado auditable, archivo explícito del diario sin perder originales, cobertura contextual V81 restante y aceptación visual/dispositivos; después ciclos de cuentas/recibos/migración/carga/matriz. Tarea activa.

## Revisión posterior r249

La revisión detectó y corrigió bypass local de consulta/reintento con instalación INCIERTA y verificaciones de origen posteriores a una escritura. La evidencia r248 anterior permanece histórica; el contrato fortalecido y regresiones actuales están en [ESTADO_RESTITUCION_CONCURRENTE_V81.md](ESTADO_RESTITUCION_CONCURRENTE_V81.md). No equivale a cierre no aplicado, archivo por páginas o aprobación productiva.
