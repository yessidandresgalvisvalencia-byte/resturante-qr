# Cronología relativa del perfil V8 — r311

19-dic-2026 Colombia. Segundo bloque del lote, necesario por un fallo real de CI; sólo Personal. Fuente inicial088e5aee21d319beb44daa057da6ee9c8773721f/árbol96f96ae57474be0ce6aa1df52b1018a67e9c9853, padre e80bcc4820026b8270b18c2fa9e156e77a2ac7cb; base652126a03f19fbec3c529cad1e84bff11cd3699e. PR389/#407 abiertos. El bloque FD3 y sus originales se conservan.

## Evidencia y semántica

CI inicial [V81 50562241782](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50562241782): módulo4106/9omitidas de4115 (237542.373660ms), núcleo85/85 (437.403023ms), contratos61/61 (512.605475ms), Chromium18/18 (136713.566746ms). Mongo117/117 (175063.799735ms). Job156015236992 ejecutó33casos funcionales aprobados pero falló el perfil:34total/33pass/1fail/0cancelaciones (115195.720711ms), código RESUMIR/PESO_NEGATIVO. Seguridad50562241780:4/4. No se etiqueta este SHA como CI verde ni timeout: el fallo fue rechazo del perfil.

Fuentes primarias consultadas y fijadas:
- [Protocolo Profiler.Profile](https://github.com/ChromeDevTools/devtools-protocol/blob/95a78c6e647ef8d6710009e148bc172927e5f676/json/js_protocol.json): los deltas son intervalos entre muestras y el primero se refiere a startTime.
- [Modelo CPU de DevTools](https://github.com/ChromeDevTools/devtools-frontend/blob/ffb7a5e803f3339de2e9280bf58cfb4a6bc33daa/front_end/models/cpu_profile/CPUProfileDataModel.ts): acumula timestamps y ordena muestras junto con ellos.

Se corrige la suposición local de que cada delta debe ser positivo. No se elimina/clampa ningún delta o muestra ni se eleva resolución/budget. Se reconstruyen timestamps relativos mediante suma entera segura, se exige cada prefijo dentro de0..endTime-startTime, se valida cada referencia y se ordena estable el par timestamp/muestra. Se mantienen grafo, capacidad, tipos, enteros, límites y códigos seguros. El primer delta que deja tiempo negativo sigue siendo inválido.

## Aceptación y límites

- Mantener todas las muestras y sus asociaciones; no mutar perfil crudo ni emitir rutas/símbolos/IDs.
- Cada peso sigue siendo intervalo hasta su punto ordenado. Con entradas monótonas se conservan exactamente los pesos previos.
- Timestamps iguales retienen orden de entrada y muestras de peso0. No estimar/promediar cola hasta endTime ni imputar muestras ausentes.
- Publicar cantidad de deltas negativos, mínimo, muestras reordenadas, empates, último timestamp de entrada y ordenado, tramo final sin peso y requiereRevisionTemporal. Una reconstrucción con regresiones no certifica cronología física ni corrige el reloj nativo.
- Rechazar prefijo fuera de ventana, overflow, fracciones/no finitos, referencias ausentes, árbol/capacidad inválidos. No aceptar pesos negativos ni descartar registros para producir verde.
- Suma de hojas conserva máximo timestamp ordenado, conteo conserva todas las muestras; inclusivos no aditivos y pesos siguen sin ser CPU.
- No afirma recuperar el perfil original del job fallido (sus puntos crudos no se conservaron) ni causa física de la regresión de V8. No se declara solucionado el timeout histórico. Gate de perfil continúa fallando ante cronología inválida.
- Backend/normalizador/golden,32callbacks/33TAP,120000/180000ms,concurrencia2,48altas/bcrypt12,cuotas/workflow/gates intactos. Sin datos reales, UI, servicios/costos nuevos, merge o Render.

8pruebas nuevas: deltas internos fuera de orden, último punto no máximo, pesos positivos idénticos, empates, prefijos inválidos, tipos/overflow, referencias/vacío y varias regresiones/conservación. Dirigida conjunta89/89 (2932.689943ms). Nueva amplia local4114/9omitidas/0fallos-cancelaciones (222006.322227ms); resultado CI final en la sección siguiente, sin omitir fallo inicial.

## Resultado final del lote r311

Fuente `ecb02ab2ed98692ccb2155d86d61a7501c10d8ea`, árbol `28f672f06838db60ae2eb79f4259eabd6216c84a`, padre088e5aee21d319beb44daa057da6ee9c8773721f. [V81 50563437760](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50563437760)8/8 y [Seguridad 50563437769](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50563437769)4/4, ambos intento1 de este SHA. Módulo4114/9omitidas de4123 (140077.110192ms), núcleo85/85 (257.736689ms), contratos61/61 (307.384001ms), ci:personal349/4omitidas (2810.997076ms), Mongo117/117 (157953.523506ms), backend33/33 (105603.141744ms), Chromium18/18 (162817.931726ms);0fallos/cancelaciones. [Datos completos, alcance/fallos y límites](evidencias/LECTURA_LLAVE_CRONOLOGIA_R311.json).

Local: FD3 dirigida55/55 (2253.606082ms), conjunta89/89 (2932.689943ms), amplia4114/9omitidas de4123 (222006.322227ms);32pruebas nuevas entre dos bloques. Primer CI088e5ae se conserva como fallido por perfil RESUMIR/PESO_NEGATIVO, no por llave ni timeout. Nueva cronología usa suma/orden de puntos y validaciones, sin cambiar factor bcrypt, casos, límites o gates.

Perfil final válido del SHA:27298muestras, duración30009288us/peso30008641us. Cronología registró0deltas negativos,0reordenamientos, mínimo9us y647us finales sin asignar peso. La ejecución final no reprodujo el desorden nativo previo; pruebas controladas verifican regresiones/empates/conservación y rechazos de límites/tipos/referencias. El vector anterior no se conservó: no se afirma que todos sus puntos fueran recuperables ni que el reloj físico o timeout estén resueltos.

Sin llave/respaldos/datos reales ni producción. Son verificaciones de alcance definido, no certificación externa, retención inmutable, recuperación garantizada o SLO. npm0alertas conocidas producción/2moderadas desarrollo, --enforce1 y #407 abiertos. Backend/normalizador/golden y workflow se conservaron.

Siguiente: interpretar cronología real del SHA corregido y guardar anomalías/reordenamientos sin atribución causal; preservar controles de lectura de llave y completar custodia/retención/evidencia independiente real #407. Tarea activa.
