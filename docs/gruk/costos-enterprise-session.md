# GRUK V2000 - Seguridad de sesion en Costos

## P0-01S

El panel central captura la identidad de la sesion
antes de consultar registros financieros.

Verifica empresa, sede y rol mediante el contexto
autenticado de onboarding.

Las solicitudes de Costos utilizan el token
capturado al iniciar la consulta.

Las respuestas se descartan cuando cambia la
sesion o el contexto empresarial.

Se limpia el contenido central cuando cambia
el token en otra pestana.

No se guardan copias de tokens ni resultados
en almacenamiento adicional.

Las verificaciones de frontend complementan
la autorizacion del servidor.

## Limitaciones

Las pruebas son simulaciones de contexto y DOM.

Todavia se requieren pruebas reales de navegador,
cierre de sesion en la misma pestana y ciclo de
vida completo del administrador.

El codigo historico anterior se conserva.
Su saneamiento XSS permanece pendiente.

No se activa produccion.
