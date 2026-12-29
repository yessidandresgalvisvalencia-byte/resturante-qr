# Checkpoint R426 — Web Locks y localStorage en pestañas reales
29-dic-2026 Colombia. Padre1d24a23f4a5f3cbb98cf1280c891a85ee510e40e;PR389 abierto integración integration/fp-hormiga-clasificacion-credito-v81 hacia feature/finanzas-personales base1bc33d8518ef7f3d319f98126cbc87540a47fba4. Leídos #389,#407,R425,workflow ytramo Chromium existente antes de actuar;instrucciones recibidas aplicables. No usar HEAD/índice local heredado.

## CI padre
V81push52589207572 yPR52589218045 failure. Log push candidato162725979313:timeout120s navegador28pass/0fail/5cancel;preflight16pass. Seguridad52589207579/52589218098 yGate52589218041 success. No retry ni modificación de budgets/casos/auth/gates;causa raíz histórica pendiente. #407 abierto actualizado2026-10-21,sin evidencia externa nueva.

## Ensayo añadido
Nuevo cierre-sesion-locks.browser.cjs con opt-in NODE_ENV=test yFP_BROWSER_TRANSPORTE_PRUEBA=SOLO_LOOPBACK_SINTETICO. Servidor sólo127.0.0.1/origen sintético;dos pestañas en contexto nuevo,sin service workers. Carga módulo cliente real yusa navigator.locks/localStorage reales,no dependencia de locks simulada.
Prepara intención desde primera pestaña yla segunda debe leer misma clave. Dos enviar concurrentes tras corte real de socket deben producir unúnicoPOST;ambas quedan inciertas. Navegación/recarga conserva enviado=true;otro enviar se bloquea sinPOST;GETrecupera recibo sintético yPOSTsigue1. Caso sinLocks explícito impidePOST. Marcador esperado FP_WEB_LOCKS_CIERRE_DOS_PESTANAS_R426.
Servidor de recibo es sintético,no JWT/Mongo ni componentevisual:prueba exclusión/almacenamiento/transporte real del controlador,no UI completa ni integración con API principal. Test20s propio,no se aumentan tiempos de pruebas existentes. No alterar backend-recuperacion.browser.cjs.
Workflow personal añade archivo al comando Chromium de transporte existente en original ycandidato,sin sustituir niomitir sus dos archivos actuales. Usa instalación/variables ya existentes,no nuevojob/servicio/dependencia/runtime ni costo contratado.
No se montan aún HTML/main;no afirmar funcionalidadvisible lista ni compatibilidad con WebKit/móviles.

## Validación local
Controlador10/10pass,0fail/cancelled/skipped,146.113927ms. Nuevo ensayoNOejecutado hasta assertions:Playwright instalado pero falta ejecutable chromium_headless_shell1234. Intento alternativo con FP_BROWSER_EXECUTABLE=/usr/bin/chromium falla antes de navegar porque launcher carece de /usr/lib/chromium/chromium (exit127). No fallo de assertionWebLocks observado,no se presenta como pass. Sin instalación automática para eludir entorno.
CI del SHA de este checkpoint (pieR426 PR) debe ejecutar nuevo caso yconfirmar marcador;si falla corregir causa demostrada,sin retry ciego ni relajar gates/casos/auth. El workflow no hereda aprobación del padre.

## Continuidad
Verificar CI ymarcador. Luego panel/transporte real conawait preparar,limpieza inmediata de vista al cambiar cuenta,contexto capturado/token vinculados al transporte,archivado explícito de intención original. Navegador real debe cubrir cuota/fallo de storage,cambio de cuenta,página cerrada,móvil ycaso noWebLocks. No eliminación automática de referencias para permitir otros cierres.
Completar presupuesto total/commit incierto/multiproceso,captura/turnos/recibos. Diagnóstico timeout con evidencia existente,noinstrumentación redundante. Gasto inteligente ya revisado,no duplicar.
#407/custodio real,backup durable independiente/retención/acceso,restauración aislada RPO/RTO,roles/índices productivos,seguridad/aislamiento/migración/dispositivos pendientes. Sin garantías absolutas/certificaciones externas.
Sólo test,workflow personal ycheckpoint mediante árbol/padre remoto yexpected_sha/force:false. No merge feature,main,Empresarial,Blushéa,Render,datos reales,borrados/restauraciones destructivas,costos/servicios nuevos. No contar commits/ensayos pendientes como bloques completos.
