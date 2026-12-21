# Base real y conflictos de integración — r337

21 de diciembre de 2026, Colombia. Auditoría completada, **cero bloques funcionales nuevos**. Sólo se versiona evidencia dentro del módulo Personal; no se cambian código, lock, selector, ramas base ni datos. Instrucciones proporcionadas/pendientes/CI revisados, sin AGENTS.md físico. #407 sigue abierto, con cuatro comentarios históricos y sin evidencia independiente nueva. Gasto inteligente y controles de recuperación ya cubiertos no se repiten.

## Hallazgo y corrección del diagnóstico

HEAD de integración verificado: `032a090da3e748c34854118282d19b31fefd7ed4`, árbol `fa73b5f81293c73bc2a44e85ab089a4114ea8c15`. PR389 expone base SHA `652126a03f19fbec3c529cad1e84bff11cd3699e` y estado dirty. **La referencia actual feature/finanzas-personales es `1bc33d8518ef7f3d319f98126cbc87540a47fba4`**, árbol `8b9eec1c4773047309098cf4343679aa74f7bf36`; dos lecturas de git/ref confirmaron la misma referencia. Integra PR678, «GRUK: selector premium de productos», fechado 27 de noviembre de 2026 por Git.

El SHA histórico es ancestro: comparación exacta da947 ahead/0 behind; comparación inversa0/947; mezcla de esos árboles en índice separado produce árbol HEAD idéntico y cero conflictos. Esto **no demuestra compatibilidad con la rama base actual**. Frente a1bc33d8 la comparación da947 ahead/4 behind, diverged; ancestro común652126a, árbol13ad942b4126dbee9266d7174a34c4c0a574fa2a. El diagnóstico r336 identificó dirty, pero no distinguió referencia actual de SHA expuesto por PR. Se conserva aquel informe y se añade esta corrección; no atribuir conflictos al último lote sin cotejo.

## Prueba aislada reproducible

Git2.56.1. Se creó un commit local sintético exclusivamente para proporcionar el árbol HEAD al motor de mezcla, con padre ancestro común; **no se publicó ni se movió una referencia**. Árboles y ancestro proceden de GitHub Git API/compare y coinciden con objetos locales. El comando merge-tree no usa el índice de trabajo. No desplegar el árbol de resultado: contiene marcadores de conflicto.

```sh
GIT_AUTHOR_NAME='Verificacion local Personal' \
GIT_AUTHOR_EMAIL='personal@example.invalid' \
GIT_AUTHOR_DATE='2026-12-21T07:44:57Z' \
GIT_COMMITTER_NAME='Verificacion local Personal' \
GIT_COMMITTER_EMAIL='personal@example.invalid' \
GIT_COMMITTER_DATE='2026-12-21T07:44:57Z' \
git commit-tree fa73b5f81293c73bc2a44e85ab089a4114ea8c15 \
  -p 652126a03f19fbec3c529cad1e84bff11cd3699e \
  -m 'Preflight local no publicado de Personal r337'
git merge-tree --write-tree \
  --merge-base=652126a03f19fbec3c529cad1e84bff11cd3699e \
  f4f232c45bde9126497dd294ed5a4fbb34ae816a \
  1bc33d8518ef7f3d319f98126cbc87540a47fba4
```

Resultado esperado del commit local f4f232c45bde9126497dd294ed5a4fbb34ae816a; mezcla exit1, árbol con conflictos aa7a60e3a1df6ef32ba4cc5af047395a593daae9. Índice real y worktree permanecieron idénticos. La prueba contra base histórica usa read-tree -m en índice separado, con triple13ad/13ad/fa73; dafa73 y cero entradas sin resolver. Ese control histórico no sustituye la mezcla con8b9eec.

| Archivo en conflicto | Hallazgo | Estado |
| --- | --- | --- |
| package-lock.json | Nueve paquetes tienen versiones distintas entre base actual e integración; también cambian hashes/URLs y dos mapas de dependencias | Compartido; conservar ambos contratos hasta reconciliación validada |
| public/finanzas-personales.html | La base agrega selector premium y estilos que incluyen tarjeta/botones Empresarial; integración contiene cambios personales posteriores | No aplicar copia ciega ni eliminar cambios upstream |
| test/gruk/frontend-version-aislamiento-personal.test.js | Cambia la versión esperada de frontend; debe corresponder al HTML/JS final | Resolver junto con contrato personal, sin rebajar aserciones |

Los nueve paquetes son saslprep, brace-expansion, engine.io, follow-redirects, joi, mongoose, semver, socket.io-adapter y ws. Valores exactos y blobs en evidencias/INTEGRACION_BASE_REAL_R337.json. Base e integración tienen245 paquetes; igualdad de cantidad no implica compatibilidad. Algunas versiones de integración son mayores y otras menores que las de la base; no se deduce seguridad ni se escoge un lock completo por esa comparación. El CI de integración no valida una combinación de pins todavía no construida.

## Bloqueo exacto y siguiente paso

La resolución completa requiere reconciliar dependencias compartidas y selector con contenido Empresarial, con alcance y validación conjuntos. La instrucción vigente limita el trabajo a Personal y excluye modificar Empresarial/Blushéa/main. No se cambió el lock ni se importó/eliminó contenido del selector compartido. No se registró un merge con padre actual manteniendo ciegamente todo ours: eso ocultaría la integración pendiente y podría descartar cambios upstream. No se publicaron marcadores de conflicto.

Continuar coordinando esa reconciliación; con decisión validada, resolver únicamente Personal en rama de integración sobre **git/ref actual**, comprobar ambas refs antes del commit y actualizar con expected_sha/force:false. Repetir pruebas de integración/compatibilidad y CI para el SHA resultante. No mover feature/main ni desplegar. En paralelo, revisar criterios independientes de aceptación Personal y evidencia operativa real de #407, sin repetir controles cerrados ni fabricar mejoras.

Código sin cambios: fuente201dbab4d49d95788827b91711cd48e984e73f2c con CI50746139797/50746139761 success12/12 intento1; checkpoint032a090 con CI50747988096 success. No se vuelven a ejecutar suites de producto para documentación; se ejecutaron comparaciones, mezclas aisladas, cotejo de dependencias y diff/check. --enforce sigue exit1 por permisos MongoDB/anclas/cobertura no acreditados. Custodio independiente, copias separadas/retención/restauración aislada/RPO-RTO, migración/índices/dispositivos/aceptación operativa pendientes; dos moderadas desarrollo conocidas pendientes. Ningún resultado certifica seguridad absoluta, custodia o recuperación productiva. CI de este checkpoint se consulta por su SHA en GitHub tras publicar; identidad del propio commit en Git/PR. Tarea activa, sin merge ni Render ni costos/servicios nuevos.
