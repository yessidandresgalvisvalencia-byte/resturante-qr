"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),crypto=require("node:crypto"),assert=require("node:assert/strict");
const ROOT=path.resolve(__dirname,"../../.."),CATALOGO=require("./catalogoDiarioV81.json"),MAX_ARTEFACTO=128*1024,u="a".repeat(24),otro="b".repeat(24),prefijo="gruk.fp.restitucionV81.v1:",key=prefijo+u;
const sha=s=>crypto.createHash("sha256").update(s).digest("hex"),gitBlob=b=>crypto.createHash("sha1").update(Buffer.concat([Buffer.from("blob "+b.length+"\0"),b])).digest("hex"),copiar=x=>JSON.parse(JSON.stringify(x)),canon=x=>x&&typeof x==="object"?(Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])]))):x;
const hashMapa=m=>sha(JSON.stringify([...m].sort(([a],[b])=>a.localeCompare(b))));
function validarCatalogo(c){
 const exacto=(v,ks)=>v&&Object.getPrototypeOf(v)===Object.prototype&&Object.keys(v).sort().join(",")===ks.split(",").sort().join(","),referencia=v=>/^[a-f0-9]{40}$/.test(v?.commit||"")&&/^[a-f0-9]{40}$/.test(v?.gitBlob||"")&&/^[a-f0-9]{64}$/.test(v?.sha256||"");
 if(!exacto(c,"version,alcance,repositorio,rutaFuente,artefactos,portable")||c.version!==1||c.alcance!=="LECTOR_DIARIO_RESTITUCION_Y_COPIA"||c.repositorio!=="yessidandresgalvisvalencia-byte/resturante-qr"||c.rutaFuente!=="public/finanzas-personales-restitucion-v81.js"||!Array.isArray(c.artefactos)||c.artefactos.length!==3)throw Error("Catálogo no soportado");
 const ids=["r251","r252","entrada_r256"],archivos=["restitucion-r251.js.txt","restitucion-r252.js.txt","ACTUAL"];
 for(let i=0;i<3;i++)if(!exacto(c.artefactos[i],"id,commit,archivo,gitBlob,sha256")||!referencia(c.artefactos[i])||c.artefactos[i].id!==ids[i]||c.artefactos[i].archivo!==archivos[i])throw Error("Referencia no permitida");
 if(!exacto(c.portable,"commit,rutaFuente,gitBlob,sha256")||!referencia(c.portable)||c.portable.rutaFuente!=="public/finanzas-personales-diario-portable.js")throw Error("Helper no permitido");return c;
}
function verificarBytes(b,meta){if(!Buffer.isBuffer(b)||b.length<1||b.length>MAX_ARTEFACTO||sha(b)!==meta.sha256||gitBlob(b)!==meta.gitBlob)throw Error("Artefacto no coincide con catálogo fijado; no ejecutar ni emitir matriz parcial");return b.toString("utf8");}
function leerVerificado(archivo,meta){const s=fs.lstatSync(archivo);if(!s.isFile()||s.size<1||s.size>MAX_ARTEFACTO)throw Error("Artefacto fuera de capacidad o no regular");return verificarBytes(fs.readFileSync(archivo),meta);}
function cargar(){
 validarCatalogo(CATALOGO);
 const fuentes=CATALOGO.artefactos.map(a=>{if(!/^[a-f0-9]{40}$/.test(a.commit)||!["restitucion-r251.js.txt","restitucion-r252.js.txt","ACTUAL"].includes(a.archivo))throw Error("Referencia no permitida");return{meta:a,fuente:leerVerificado(a.archivo==="ACTUAL"?path.join(ROOT,CATALOGO.rutaFuente):path.join(__dirname,"artefactos",a.archivo),a)};});
 // Se verifica el helper ANTES de require; la prueba no atribuye este helper a versiones antiguas.
 leerVerificado(path.join(ROOT,CATALOGO.portable.rutaFuente),CATALOGO.portable);
 return{fuentes,Portable:require(path.join(ROOT,CATALOGO.portable.rutaFuente))};
}
function ejecutarFuente(fuente){
 const contexto=vm.createContext({module:{exports:{}},TextEncoder,TextDecoder},{codeGeneration:{strings:false,wasm:false}});
 new vm.Script(fuente,{filename:"artefacto-diario-fijado.js"}).runInContext(contexto,{timeout:1000});
 const api=contexto.module.exports;if(typeof api.crearDiario!=="function"||api.prefijo!==prefijo)throw Error("Exportación del artefacto no soportada");return api;
}
function entorno(api,pares=[]){const m=new Map(pares);let escrituras=0;const storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>{escrituras++;m.set(k,v);}},diario=api.crearDiario({almacenamiento:storage,digerir:async s=>sha(s)});return{m,diario,escrituras:()=>escrituras};}
function fixtures(){
 const h="e".repeat(64),fecha="2026-11-15T15:00:00.000Z",sol=i=>({path:"/v81/restituciones",body:{id:"rest_v81_matriz_000"+i,anulacionId:"anulada_001",anulacionHash:h,fechaContable:"2026-11-15",timestamp:fecha,motivo:"Intención sintética original de matriz",confirmacion:true}});
 const s=sol(1),b=s.body,e={id:b.id,tipo:"RESTAURACION",montoCentavos:"0",version:5,corrigeId:b.anulacionId,anulacionHash:h,confirmacion:true,motivo:b.motivo,fechaContable:b.fechaContable,timestamp:fecha,hashAnterior:h};e.hashActual=sha(h+":"+JSON.stringify([b.id,u,e.tipo,"0",b.fechaContable,fecha,b.anulacionId,b.motivo,null,5,["FP_RESTAURACION_V81_V1",h,true]]));
 const positiva={solicitud:s,estado:"CONFIRMADA",recibo:{ok:true,confirmado:true,modificaCaja:false,certificaEstadoActual:false,evento:e}};
 const c=sol(2),d={path:"/v81/restituciones/cierres",body:{solicitud:copiar(c.body),motivoCierre:"Decisión sintética original de cierre",confirmacionCierre:true}},compromiso=sha("compromiso sintético fijado"),cb=c.body,n={id:cb.id,tipo:"CIERRE_RESTITUCION",montoCentavos:"0",version:6,corrigeId:cb.anulacionId,anulacionHash:h,confirmacion:true,motivo:cb.motivo,motivoCierre:d.body.motivoCierre,fechaContable:cb.fechaContable,timestamp:fecha,hashAnterior:e.hashActual,auditoriaCompromiso:compromiso};n.hashActual=sha(n.hashAnterior+":"+JSON.stringify([cb.id,u,n.tipo,"0",cb.fechaContable,fecha,cb.anulacionId,cb.motivo,null,6,["FP_CIERRE_RESTITUCION_V81_V1",h,true,n.motivoCierre],["FP_CIERRE_RESTITUCION_V81_CTX_V1",compromiso]]));
 const negativa={solicitud:c,estado:"NO_APLICADA",cierre:d,recibo:{ok:true,cerrada:true,noAplicada:true,confirmado:false,modificaCaja:false,certificaEstadoActual:false,evento:n,contextoAuditoria:{origen:"INTERNO_SIN_RED",capturadoEn:fecha,red:"NO_OBSERVADA",dispositivoDeclarado:"NO_OBSERVADO",navegadorDeclarado:"NO_OBSERVADO",identidadDispositivoVerificada:false,ipExpuesta:false}}};
 const base=entradas=>({version:1,usuarioId:u,entradas}),original=JSON.stringify(base([positiva,negativa])),huella=sha(original),raiz={version:2,usuarioId:u,entradas:[positiva,negativa],archivos:[{huella,ids:[s.body.id,c.body.id]}],archivadas:[s.body.id,c.body.id]},pares=[[key,JSON.stringify(raiz)],[key+":archivo:"+huella,original]];
 const malo=copiar(positiva);malo.recibo.evento.hashActual="f".repeat(64);
 return[
  {id:"V1_CONFIRMADA",pares:[[key,JSON.stringify(base([positiva]))]],valido:true,version:1},
  {id:"V1_CIERRE",pares:[[key,JSON.stringify(base([negativa]))]],valido:true,version:1},
  {id:"V2_ARCHIVO_MIXTO",pares,valido:true,version:2},
  {id:"V2_ARCHIVO_AUSENTE",pares:pares.slice(0,1),valido:false,version:2},
  {id:"V2_ARCHIVO_ALTERADO",pares:[pares[0],[pares[1][0],original+" "]],valido:false,version:2},
  {id:"V1_PROPIETARIO_AJENO",pares:[[key,JSON.stringify({...base([positiva]),usuarioId:otro})]],valido:false,version:1},
  {id:"V1_RECIBO_ALTERADO",pares:[[key,JSON.stringify(base([malo]))]],valido:false,version:1}
 ];
}
async function matriz(){
 const {fuentes,Portable}=cargar(),apis=fuentes.map(f=>ejecutarFuente(f.fuente)),casos=fixtures(),lecturas=[],copias=[],frase="Frase sintética exclusiva de esta matriz sin datos reales",generador=apis.at(-1);
 for(let i=0;i<apis.length;i++)for(const f of casos){const a=entorno(apis[i],f.pares),antes=hashMapa(a.m);let acepta=false,entradas=0;try{const x=await a.diario.verificar(u);acepta=true;entradas=x.entradas.length;}catch{}const despues=hashMapa(a.m),esperada=f.valido&&(i!==0||f.version===1);assert.equal(antes,despues,"La lectura alteró originales");assert.equal(a.escrituras(),0);lecturas.push({artefacto:fuentes[i].meta.id,fixture:f.id,entradaSHA256:antes,originalesIntactos:antes===despues,escrituras:a.escrituras(),resultado:acepta?"ACEPTA_LECTURA":"RECHAZA_CONSERVANDO",esperado:esperada?"ACEPTA_LECTURA":"RECHAZA_CONSERVANDO",coincide:acepta===esperada,entradas});}
 for(const f of casos.filter(f=>f.valido)){
  const origen=entorno(generador,f.pares),antes=hashMapa(origen.m),p=Portable.crear({diario:origen.diario,crypto:crypto.webcrypto}),archivo=await p.exportar(u,frase);assert.equal(hashMapa(origen.m),antes);assert.equal(archivo.includes("Intención sintética"),false);
  for(let i=0;i<apis.length;i++){const destino=entorno(apis[i]),dest=Portable.crear({diario:destino.diario,crypto:crypto.webcrypto});let acepta=false,pendientes=0,reimportacionIdempotente=false,fuenteExacta=false;try{const prep=await dest.abrir(u,archivo,frase);assert.equal(destino.m.size,0);await dest.recuperar(u,prep,true);const xs=destino.diario.leer(u).x.entradas;assert.ok(xs.every(e=>e.estado==="PENDIENTE"));pendientes=xs.length;fuenteExacta=destino.m.get(key+":copia:"+prep.plan.huella)===JSON.stringify(prep.paquete);const instalada=hashMapa(destino.m);await dest.recuperar(u,prep,true);reimportacionIdempotente=hashMapa(destino.m)===instalada;assert.ok(fuenteExacta&&reimportacionIdempotente);acepta=true;}catch(e){if(destino.m.size!==0)throw e;}
   const esperada=i!==0||f.version===1;copias.push({artefacto:fuentes[i].meta.id,fixture:f.id,copiaSHA256:sha(archivo),cifrado:"AES-256-GCM",helperCommit:CATALOGO.portable.commit,resultado:acepta?"INSTALA_PENDIENTE":"RECHAZA_SIN_INSTALAR",esperado:esperada?"INSTALA_PENDIENTE":"RECHAZA_SIN_INSTALAR",coincide:acepta===esperada,pendientes,fuenteExacta,reimportacionIdempotente,destinoVacioSiRechaza:acepta?null:destino.m.size===0,origenIntacto:hashMapa(origen.m)===antes,peticionesHTTP:0});}
 }
 const resultado={version:1,alcance:CATALOGO.alcance,datos:"sinteticos",runtime:{node:process.version,v8:process.versions.v8,ejecucion:"Node VM de fuentes JavaScript fijadas; no navegador ni binario completo"},catalogoSHA256:sha(JSON.stringify(canon(CATALOGO))),artefactos:CATALOGO.artefactos,helperPortable:CATALOGO.portable,fixtures:casos.map(f=>({id:f.id,version:f.version,valido:f.valido,entradaSHA256:hashMapa(new Map(f.pares))})),lecturas,copias,coincidenTodos:[...lecturas,...copias].every(r=>r.coincide),incompatibilidadConfirmada:"r251 rechaza raíz v2 y su copia sin retirar ni convertir archivos",modificaCaja:false,peticionesHTTP:0,escriturasFuentesFilesystem:0,autorizaRollback:false,autorizaMigracion:false,autorizaDespliegue:false,certificaAplicacionCompleta:false,certificaEstadoProductivo:false};
 assert.equal(resultado.coincidenTodos,true,"La matriz no coincide; no aprobar ni emitir evidencia parcial");return resultado;
}
module.exports={matriz,validarCatalogo,verificarBytes,fixtures,ejecutarFuente,entorno,MAX_ARTEFACTO,CATALOGO};
if(require.main===module)matriz().then(r=>process.stdout.write(JSON.stringify(r,null,2)+"\n")).catch(()=>{process.stderr.write("Matriz no verificable; conserva artefactos y originales. No autoriza migración, rollback ni despliegue.\n");process.exitCode=1;});
