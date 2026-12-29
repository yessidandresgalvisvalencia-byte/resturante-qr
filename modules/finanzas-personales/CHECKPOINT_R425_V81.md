# Checkpoint R425 — exclusión entre pestañas antes de POST
29-dic-2026 Colombia. Padre344bf5eae27b59fa554cf9b7a734c9b080810a7e;PR389 abierto integración integration/fp-hormiga-clasificacion-credito-v81 hacia feature/finanzas-personales base1bc33d8518ef7f3d319f98126cbc87540a47fba4. Leídos #389,#407,R424,módulo/tests remotos antes de editar. Instrucciones recibidas aplicables;no depender de HEAD/índice local heredado.

CI padre:cinco workflows success(V81push52577714242/PR52577728906,Seguridad52577714344/52577728927,Gate52577728862). No acredita causa raíz remediada de timeouts históricos. #407 abierto actualizado2026-10-21,sin evidencia externa nueva.

## Cambio y compatibilidad
R424 usaba lectura/escritura durable,pero no serializaba dos contextos de navegador. Preparar/enviar ahora adquieren Web Locks exclusivo por clave de propietario,compartida por origen. No mutex en memoria de producción ni fallback que simule exclusión cross-tab. Sin API Web Locks disponible no prepara/no POST;leer/recuperar GET de intención existente siguen permitidos.
Revalida usuario/token/revisión al obtener lock,antes de tocar intención ytransporte. Marcar enviado sigue durable con readback antes de POST;segundo enviador lee bandera verdadera yrechaza. Preparaciones concurrentes con claves distintas no sobrescriben la ganadora. Lock se mantiene durante envío;si pestaña desaparece el navegador libera lock,pero marca durable impide reenvío automático.
Preparar pasa a ser async:la futura interfaz DEBEawait preparar antes de habilitar confirmación/envío. Componente aún NO montado en HTML/main;no se cambia API UI activa ni se afirma flujo visual listo. Adaptador api debe usar token/revisión capturados como tercer argumento. No borrar intención original al fallar ni generar clave nueva.
No impone timeout global del transporte ni prueba soporte en todos los dispositivos. No protege contra cliente alterado/XSS,procesos de otros orígenes/particiones o intención editada manualmente. Servidor conserva autorización/idempotencia como autoridad. GET no concede permiso financiero ni aumenta saldos.

## Evidencia local
10/10pass,0fail/cancelled/skipped,126.255358ms en cierreSesionRecuperacionCliente.test.js. Cuatro casos nuevos:dos instancias sólo1POST;preparaciones concurrentes conservan ganadora;sin locks no prepara/envía pero recuperaGET;cambio de sesión esperando lock aborta sin escribir marca. Seis regresiones R424 adaptadas aawait ysiguen pasando. Storage/transporte/WebLocks son simulados:verifica contrato/serialización de dependencia,no navegador real cross-tab.
CI nueva debe comprobar SHA exacto del commit de este archivo (pieR425 PR);no hereda aprobación. No contar componente preparado como bloqueUI completo.

## Próximo paso recuperable
Confirmar CI;corregir fallo demostrado sin retry ciego/relajar gates/budgets/auth/casos. Ensayo real en dos pestañas de mismo origen con navigator.locks ylocalStorage:una intención/unPOST,recarga tras pérdida de respuesta,cambio de cuenta,quota,contexto eliminado ycaso sinWebLocks. Después montar panel/transporte real conawait ylimpieza inmediata de vista al cambiar sesión,archivado explícito de intención conservando original. No añadir borrado automático para permitir otra intención.
Completar presupuesto total/commit incierto/multiproceso,captura/turnos/recibos ydispositivos. Diagnóstico timeout con hipótesis/evidencia,noinstrumentación redundante. Gasto inteligente ya revisado,no duplicar.
#407/custodio real,backup durable independiente/retención/acceso,restauración aislada RPO/RTO,roles/índices productivos,seguridad/aislamiento/migración/dispositivos pendientes. Sin garantías absolutas/certificaciones externas.
Sólo módulo cliente,test ycheckpoint personales mediante árbol/padre remoto yexpected_sha/force:false. Sin merge feature,main,Empresarial,Blushéa,Render,datos reales,borrados/restauraciones destructivas,costos/servicios nuevos. No contar commits como bloques completos.
