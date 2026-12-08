# GRUK V2000 - Navegador real

## P0-01W

Se utiliza Google Chrome instalado localmente.

El perfil se crea en un directorio temporal
independiente de los perfiles personales.

La automatizacion utiliza WebSocket nativo
y Chrome DevTools Protocol.

La prueba ejecuta los formularios existentes
mediante eventos DOM en Chrome real, contra
los routers autenticados y MongoDB temporal.

Se verifica la persistencia de seis escrituras
y la consulta del historial.

No se instalan dependencias adicionales.

## Limites

El contexto de autenticacion visual y grukFetch
son adaptadores sinteticos de prueba.

No se carga el administrador general completo.
La confirmacion del usuario se automatiza.

Los clics son programaticos sobre DOM real,
no eventos fisicos de raton.

Esto no acredita todavia la autenticacion
integral del administrador, la seguridad
completa ni el funcionamiento Offline First.

No se modifica produccion.
