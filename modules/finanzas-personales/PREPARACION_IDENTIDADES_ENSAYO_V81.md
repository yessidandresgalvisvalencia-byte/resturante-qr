# Preparación acotada de identidades del ensayo — r239

10 de diciembre de 2026, Colombia. Un bloque del ensayo de navegador; no cambia autenticación ni lógica financiera productiva.

## Resultado verificado

Fuente629a1e5fa09b55c14368f122c7c1f60b218db1c1, árbol815ad5f6e0e0e85d954ad4105c547b35be74b335. CI48675786107/48675786115 success, doce jobs verdes en primer intento. Mongo111/111, navegador/backend33/33 y aislado5/5; núcleo85/85, contratos seguridad61/61; módulo2449/9 omitidas. Evidencia: evidencias/PREPARACION_IDENTIDADES_R239.json.

FP_BROWSER_IDENTIDADES:48 preparadas/48 consumidas, máximo2 en vuelo/0 restantes, altas HTTP reales y bcrypt12. Preparación5985.310617ms incluida dentro del test de108659.165955ms, límite120000ms conservado. Misma cantidad de registros48 y logins79; HOME/RESUMEN/PATRIMONIO180 cada uno. Observador del SHA:5243 solicitudes terminadas/0 pendientes, máximo13. La duración anterior119920.165722ms y la actual108659.165955ms pertenecen a corridas diferentes: no aíslan el efecto causal ni acreditan estabilidad futura o rendimiento productivo.

Regresión de respaldo:68 colecciones/135 documentos/11 propietarios intactos, restauración2558ms, custodiaIndependiente=false/rpoProduccion=false. Auditoría de producción0 vulnerabilidades, dos moderadas dev pendientes. Gate --enforce sigue exit1 por evidencia productiva faltante; no modificado. Sin merge/Render/datos reales/costos. Descendiente documental requiere CI propia.

## Entrada y diagnóstico

PR #389 abierto/no fusionado; integración integration/fp-hormiga-clasificacion-credito-v81, HEADbd1d4fcc3ad7160d56ab0467d050221d20bd078b, árbol4a9c80745caa5561a0f0788e903563abff671b5b igual al índice. Base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e intacta. CI propia de entrada48668055567 success. #407 es incidencia abierta; cuerpo/cuatro comentarios revisados sin nueva evidencia independiente. Instrucciones/README raíz y módulo/matriz/checkpoint releídos; sin AGENTS.md local.

El ensayo anterior pasó33/33 en119920ms bajo120000ms: margen muy reducido. Medición agregada del SHA09e85d7:48 altas HTTP,14134ms de suma de latencias de registro,79 logins y5249 solicitudes. Esa suma no equivale a CPU ni demuestra cuánto se puede ahorrar. Las identidades se registraban cuando cada escenario las pedía, intercalando preparación con navegación. Se separa la preparación independiente de48 identidades sintéticas mediante los mismos endpoints reales con máximo dos altas simultáneas; se mide el resultado antes de atribuir una mejora.

No se simula registro, token, login ni servidor. Se conserva bcrypt12 y se comprueba el número real de rondas en cada identidad creada. El navegador sigue iniciando sesión por UI en los mismos casos, con sus cookies/token/Socket.IO/rutas/Mongo/roles reales. Se conservan todas las aserciones financieras, de aislamiento, fallos/respuesta perdida y recuperación. Mismos33 casos, límite120s/job8min, medición y gates; sin caché financiera, omisiones nuevas ni reintentos automáticos.

## Plan y criterios

| Caso | Criterio de aceptación |
| --- | --- |
| Preparación | Exactamente48 POST /auth/registro reales, cada uno201 y hash almacenado de12 rondas. Concurrencia máxima2. Se exige consumo48/48 al concluir todos los escenarios; exceso o sobrantes fallan. Si cambia el número requerido, actualizar el manifiesto explícitamente tras revisar el escenario. |
| Propiedad | IDs, emails normalizados y tokens distintos; credenciales completas. Cada identidad se entrega una vez en orden de solicitud, aunque las altas terminen en otro orden. La copia entregada pertenece solo al escenario que la consume. |
| Fallo | Primer rechazo real conservado, incluso rechazo sin objeto Error. No iniciar nuevas altas después de observarlo; drenar las ya iniciadas y rechazar todo el lote. Nunca devolver lote parcial ni reintentar ocultamente. |
| Cancelación | Cancelada antes de empezar: cero altas. Durante alta: esperar las ya iniciadas, con fetch vinculado a la señal del ensayo. Después de preparar: no entregar más identidades. Cierre de recursos existente conservado. |
| Privacidad | Informe agregado con cantidades, máximo en vuelo y duración. Sin ID/email/contraseña/token/hash ni rutas con identidad; credenciales solo en memoria del fixture. No modifica logs productivos. |
| Integración | CI exacta verde,33/33 navegador/backend y5/5 aislado; Mongo111/111 y respaldo ampliado intacto. Comparar duración observada y número real de registros/logins; no afirmar estabilidad ni mejora causal con una sola corrida. |

Ocho pruebas dirigidas aprobadas: concurrencia/orden/unicidad, rechazo con drenaje, cancelación antes/durante/después, campos inválidos/duplicados, límites y agotamiento/consumo incompleto; reporte sin credenciales. Sintaxis aprobada. Suite local2449 aprobadas/9 omitidas/0 fallos (27598ms); ci:personal349/4/0 (1729ms), sintaxis/diff-check aprobados. CI exacta e integración física aprobadas en el SHA fuente anterior. Gate --enforce conserva exit1 por permisos/anclajes/cobertura productivos no acreditados; no se altera.

## Límites y siguiente paso

Solo son identidades sintéticas en la base efímera autenticada del CI existente. No se inicia Mongo local ni se toca información real. Preparar antes cambia la distribución temporal del trabajo; no prueba capacidad de producción ni rendimiento de autenticación bajo carga real. Mantener48 identidades exige actualizar el conteo si se agrega/quita un escenario; se falla explícitamente para evitar omitir altas o reutilizar propietarios.

Siguiente: comprobar CI propia del checkpoint, seguir medición del margen, revisar cuatro esperas networkidle mediante estado completo verificable y lecturas180 HOME/RESUMEN/PATRIMONIO sin debilitar coherencia. Continuar conciliación histórica/matriz y moderadas dev. #407/custodio/anclas independientes, respaldo externo/retención/accesos/llaves/restauración operativa/RPO-RTO, roles/índices productivos, migración completa, dispositivos/carga/compatibilidad/auditoría independiente siguen pendientes. Gate --enforce intacto. Sin merge a feature, Render, main, Empresarial, Blushéa, datos reales ni costos. Tarea activa.
