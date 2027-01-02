"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),{crear}=require("../../public/finanzas-personales-cierre-sesion-recuperacion");
const u="a".repeat(24),id="cs_00000000-0000-4000-8000-000000000001",id2="cs_00000000-0000-4000-8000-000000000003",key="cierre_original001",key2="cierre_siguiente001",CONFIRMAR="ARCHIVAR_CIERRE_VERIFICADO",raiz="gruk.fp.cierreSesion.v1:"+u,archivo=raiz+":archivo:"+key;
const recibo=sesionId=>({usuarioId:u,sesionId,cierreId:"cs_00000000-0000-4000-8000-000000000002",cerrada:true,creadoEn:"2026-12-29T00:00:00Z"});
function fixture(){
 const map=new Map(),llamadas=[],escrituras=[],s={usuario:u,token:"token-sintetico",revision:1},cola=new Map();
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>{escrituras.push(k);map.set(k,v);}};
 const deps={almacenamiento:storage,sesion:()=>s,locks:{request:(k,o,fn)=>{const p=(cola.get(k)||Promise.resolve()).catch(()=>{}).then(fn);cola.set(k,p);return p;}},api:async(p,o)=>{llamadas.push([p,o]);return{ok:true,recibo:recibo(p.split("/")[3])};}};
 const f={map,llamadas,escrituras,s,storage,deps,c:crear(deps)};
 f.enviado=async()=>{await f.c.preparar(id,key);await f.c.enviar();llamadas.length=0;escrituras.length=0;};return f;
}
test("archivo explícito conserva raíz literal, libera intención y consulta antigua sólo por GET",async()=>{
 const f=fixture();await f.enviado();const original=f.map.get(raiz);
 assert.deepEqual(await f.c.archivar(id,key,CONFIRMAR),{archivada:true,sesionId:id,clave:key});
 assert.equal(f.c.leer(),null);assert.deepEqual(f.c.archivos(),[{sesionId:id,clave:key}]);
 assert.equal(f.c.archivo(key).raizOriginal,original);assert.deepEqual(f.c.archivo(key).recibo,recibo(id));assert.equal(f.llamadas[0][1].method,"GET");
 await f.c.preparar(id2,key2);const siguiente=f.map.get(raiz),otro=crear(f.deps);
 assert.equal(otro.leer().clave,key2);assert.equal(otro.archivo(key).raizOriginal,original);assert.deepEqual(await otro.recuperarArchivo(key),recibo(id));
 assert.equal(f.map.get(raiz),siguiente);assert.deepEqual(f.llamadas.map(x=>x[1].method),["GET","GET"]);assert.equal(JSON.stringify([...f.map]).includes(f.s.token),false);
 const copia=otro.archivo(key);copia.intencion.clave="alterada";copia.recibo.usuarioId="b".repeat(24);assert.equal(otro.archivo(key).intencion.clave,key);assert.equal(otro.archivo(key).recibo.usuarioId,u);
});
test("archivo repetido y concurrente no duplica copias ni borra una intención posterior",async()=>{
 const f=fixture();await f.enviado();const otra=crear(f.deps);const resultados=await Promise.all([f.c.archivar(id,key,CONFIRMAR),otra.archivar(id,key,CONFIRMAR)]);
 assert.deepEqual(resultados[0],resultados[1]);assert.equal(f.llamadas.length,1);assert.equal(f.escrituras.filter(k=>k===archivo).length,1);
 await f.c.preparar(id2,key2);const antes=[...f.map];await otra.archivar(id,key,CONFIRMAR);assert.deepEqual([...f.map],antes);assert.equal(f.llamadas.length,1);
 await assert.rejects(f.c.preparar(id,key));await assert.rejects(f.c.archivar(id2,key,CONFIRMAR));
});
test("no archiva sin confirmación exacta, sin envío o con otra referencia",async()=>{
 for(const modo of ["sin-confirmar","no-enviada","otra-sesion","otra-clave"]){
  const f=fixture();await f.c.preparar(id,key);if(modo!=="no-enviada")await f.c.enviar();f.llamadas.length=0;const antes=[...f.map];
  await assert.rejects(f.c.archivar(modo==="otra-sesion"?id2:id,modo==="otra-clave"?key2:key,modo==="sin-confirmar"?true:CONFIRMAR));
  assert.deepEqual([...f.map],antes);assert.equal(f.llamadas.length,0);
 }
});
test("GET no verificado, error HTTP o recibo ajeno conservan todo sin archivo",async()=>{
 for(const resultado of [{ok:false},{ok:true,recibo:{...recibo(id),usuarioId:"b".repeat(24)}},{ok:true,recibo:recibo(id2)},{ok:true,recibo:{...recibo(id),cerrada:false}},{ok:true,recibo:{...recibo(id),creadoEn:"inválida"}},404,429,503]){
  const f=fixture();await f.enviado();const antes=[...f.map],c=crear({...f.deps,api:async(p,o)=>{assert.equal(o.method,"GET");if(typeof resultado==="number")throw Error(String(resultado));return resultado;}});
  await assert.rejects(c.archivar(id,key,CONFIRMAR));assert.deepEqual([...f.map],antes);assert.equal(f.escrituras.length,0);
 }
});
test("cambio de cuenta, token o revisión durante consulta de archivo no escribe",async()=>{
 for(const cambio of [{usuario:"b".repeat(24)},{token:"otro-token"},{revision:2}]){
  const f=fixture();await f.enviado();const antes=[...f.map];const c=crear({...f.deps,api:async()=>{Object.assign(f.s,cambio);return{ok:true,recibo:recibo(id)};}});
  await assert.rejects(c.archivar(id,key,CONFIRMAR));assert.deepEqual([...f.map],antes);assert.equal(f.escrituras.length,0);
 }
});
test("fallo o readback de copia impide cambiar referencia activa",async()=>{
 for(const modo of ["excepcion","sin-escritura"]){
  const f=fixture();await f.enviado();const antes=[...f.map],set=f.storage.setItem;
  f.storage.setItem=(k,v)=>{if(k===archivo){if(modo==="excepcion")throw Error("cuota");return;}set(k,v);};
  await assert.rejects(f.c.archivar(id,key,CONFIRMAR));assert.deepEqual([...f.map],antes);assert.equal(f.c.leer().enviado,true);
 }
});
test("interrupción al cambiar raíz deja copia y original recuperables; reintento no reescribe copia",async()=>{
 for(const modo of ["excepcion","sin-escritura"]){
  const f=fixture();await f.enviado();const original=f.map.get(raiz),set=f.storage.setItem;
  f.storage.setItem=(k,v)=>{if(k===raiz){if(modo==="excepcion")throw Error("cuota");return;}set(k,v);};
  await assert.rejects(f.c.archivar(id,key,CONFIRMAR));assert.equal(f.map.get(raiz),original);const copia=f.map.get(archivo);assert.equal(JSON.parse(copia).raizOriginal,original);
  f.storage.setItem=set;await f.c.archivar(id,key,CONFIRMAR);assert.equal(f.map.get(archivo),copia);assert.equal(f.escrituras.filter(k=>k===archivo).length,1);assert.equal(f.c.leer(),null);
 }
});
test("copia huérfana en conflicto no se sobrescribe ni permite reutilizar su clave",async()=>{
 const f=fixture();await f.enviado();f.map.set(archivo,"copia-distinta");const antes=[...f.map];
 await assert.rejects(f.c.archivar(id,key,CONFIRMAR));assert.deepEqual([...f.map],antes);
 const g=fixture();g.map.set(archivo,"copia-distinta");await assert.rejects(g.c.preparar(id,key));assert.equal(g.map.get(archivo),"copia-distinta");assert.equal(g.map.has(raiz),false);
});
test("sin Web Locks no archiva; referencia ya archivada permite consulta GET",async()=>{
 const f=fixture();await f.enviado();const sin=crear({...f.deps,locks:null}),antes=[...f.map];
 await assert.rejects(sin.archivar(id,key,CONFIRMAR));assert.deepEqual([...f.map],antes);assert.equal(f.llamadas.length,0);
 await f.c.archivar(id,key,CONFIRMAR);f.llamadas.length=0;assert.deepEqual(await sin.recuperarArchivo(key),recibo(id));assert.equal(f.llamadas[0][1].method,"GET");
});
test("archivo ausente, dañado, ajeno o sin prefijo de referencias bloquea lectura y preparación",async()=>{
 for(const modo of ["ausente","json","propietario","recibo-ajeno","prefijo"]){
  const f=fixture();await f.enviado();await f.c.archivar(id,key,CONFIRMAR);
  if(modo==="ausente")f.map.delete(archivo);else if(modo==="json")f.map.set(archivo,"roto");else{
   const x=JSON.parse(f.map.get(archivo));
   if(modo==="propietario")x.usuario="b".repeat(24);
   if(modo==="recibo-ajeno")x.recibo.usuarioId="b".repeat(24);
   if(modo==="prefijo"){const r=JSON.parse(x.raizOriginal);x.raizOriginal=JSON.stringify({version:2,usuario:u,activo:r,archivos:[key2]});}
   f.map.set(archivo,JSON.stringify(x));
  }
  const antes=[...f.map];f.llamadas.length=0;assert.throws(()=>f.c.archivos());await assert.rejects(f.c.recuperarArchivo(key));await assert.rejects(f.c.preparar(id2,key2));assert.deepEqual([...f.map],antes);assert.equal(f.llamadas.length,0);
 }
});
test("otra cuenta no lista ni consulta archivos del dueño y no altera sus originales",async()=>{
 const f=fixture();await f.enviado();await f.c.archivar(id,key,CONFIRMAR);const antes=[...f.map];f.s.usuario="b".repeat(24);f.llamadas.length=0;
 assert.deepEqual(f.c.archivos(),[]);assert.equal(f.c.leer(),null);assert.throws(()=>f.c.archivo(key));await assert.rejects(f.c.recuperarArchivo(key));assert.deepEqual([...f.map],antes);assert.equal(f.llamadas.length,0);
});
test("cadena de dos archivos conserva fuentes literales y marca envío de nueva intención",async()=>{
 const f=fixture();await f.enviado();const primero=f.map.get(raiz);await f.c.archivar(id,key,CONFIRMAR);await f.c.preparar(id2,key2);await f.c.enviar();const segundo=f.map.get(raiz),copia=f.map.get(archivo);
 await f.c.archivar(id2,key2,CONFIRMAR);assert.equal(f.c.archivo(key).raizOriginal,primero);assert.equal(f.c.archivo(key2).raizOriginal,segundo);assert.equal(f.map.get(archivo),copia);assert.deepEqual(f.c.archivos().map(x=>x.clave),[key,key2]);
});
test("cambio de archivo durante GET descarta resultado sin escribir ni enviar POST",async()=>{
 const f=fixture();await f.enviado();await f.c.archivar(id,key,CONFIRMAR);f.escrituras.length=0;
 const c=crear({...f.deps,api:async(p,o)=>{assert.equal(o.method,"GET");f.map.set(archivo,f.map.get(archivo)+" ");return{ok:true,recibo:recibo(id)};}});
 await assert.rejects(c.recuperarArchivo(key));assert.equal(f.escrituras.length,0);
});
test("límite de100 archivos falla cerrado, no limpia ni expulsa originales",async()=>{
 const f=fixture();
 for(let i=0;i<100;i++){const k="cierre_archivo_"+String(i).padStart(8,"0");await f.c.preparar(id,k);await f.c.enviar();await f.c.archivar(id,k,CONFIRMAR);}
 assert.equal(f.c.archivos().length,100);const antes=[...f.map],n=f.llamadas.length;
 await assert.rejects(f.c.preparar(id2,key2));assert.deepEqual([...f.map],antes);assert.equal(f.llamadas.length,n);
});

test("manifiesto inválido no se repara ni permite nueva intención",async()=>{
 for(const cambio of [{version:3},{usuario:"b".repeat(24)},{archivos:[key,key]},{archivos:["invalida"]},{activo:{version:1,usuario:u,sesionId:id,clave:key,enviado:true}}]){
  const f=fixture();await f.enviado();await f.c.archivar(id,key,CONFIRMAR);const x=JSON.parse(f.map.get(raiz));Object.assign(x,cambio);f.map.set(raiz,JSON.stringify(x));const antes=[...f.map];f.llamadas.length=0;
  assert.throws(()=>f.c.archivos());await assert.rejects(f.c.preparar(id2,key2));await assert.rejects(f.c.recuperarArchivo(key));assert.equal(f.llamadas.length,0);assert.deepEqual([...f.map],antes);
 }
});

test("paquete literal recupera archivos en destino vacío sin red y es idempotente",async()=>{
 const a=fixture();await a.enviado();await a.c.archivar(id,key,CONFIRMAR);const p=a.c.extraerArchivos(),antes=[...a.map],b=fixture();
 const plan=b.c.planRecuperacionArchivos(p);assert.equal(b.map.size,0);
 assert.deepEqual(await b.c.recuperarArchivos(p,plan,"RECUPERAR_ARCHIVOS_SIN_REENVIAR"),{recuperados:1,soloReferencias:true});
 assert.equal(b.llamadas.length,0);assert.deepEqual([...b.map].sort(),antes.sort());const n=b.escrituras.length;
 await b.c.recuperarArchivos(p,plan,"RECUPERAR_ARCHIVOS_SIN_REENVIAR");assert.equal(b.escrituras.length,n);assert.equal(b.c.leer(),null);
 assert.deepEqual(await b.c.recuperarArchivo(key),recibo(id));assert.equal(b.llamadas[0][1].method,"GET");
});
test("no exporta intención activa ni acepta paquete ajeno, alterado o con campos extra",async()=>{
 const a=fixture();await a.enviado();assert.throws(()=>a.c.extraerArchivos());await a.c.archivar(id,key,CONFIRMAR);const p=a.c.extraerArchivos();
 for(const cambiar of [p=>p.usuarioId="b".repeat(24),p=>p.extra=true,p=>p.archivos.push(p.archivos[0]),p=>p.archivos[0].original="roto",p=>p.raiz=JSON.stringify({version:1,usuario:u,sesionId:id,clave:key,enviado:false})]){
  const x=JSON.parse(JSON.stringify(p));cambiar(x);const b=fixture();assert.throws(()=>b.c.planRecuperacionArchivos(x));assert.equal(b.map.size,0);assert.equal(b.llamadas.length,0);
 }
});
test("confirmación y plan literal obligatorios; destino distinto nunca se sobrescribe",async()=>{
 const a=fixture();await a.enviado();await a.c.archivar(id,key,CONFIRMAR);const p=a.c.extraerArchivos(),b=fixture(),plan=b.c.planRecuperacionArchivos(p);
 await assert.rejects(b.c.recuperarArchivos(p,plan,true));await assert.rejects(b.c.recuperarArchivos(p,{...plan,paqueteOriginal:"otro"},"RECUPERAR_ARCHIVOS_SIN_REENVIAR"));assert.equal(b.map.size,0);
 await b.c.preparar(id2,key2);const antes=[...b.map];await assert.rejects(b.c.recuperarArchivos(p,plan,"RECUPERAR_ARCHIVOS_SIN_REENVIAR"));assert.deepEqual([...b.map],antes);
});
test("corte antes de publicar raíz permite reanudar copias idénticas sin sobrescribir",async()=>{
 const a=fixture();await a.enviado();await a.c.archivar(id,key,CONFIRMAR);const p=a.c.extraerArchivos(),b=fixture(),plan=b.c.planRecuperacionArchivos(p),set=b.storage.setItem;
 b.storage.setItem=(k,v)=>{if(k===raiz)throw Error("cuota");set(k,v);};
 await assert.rejects(b.c.recuperarArchivos(p,plan,"RECUPERAR_ARCHIVOS_SIN_REENVIAR"));assert.equal(b.map.has(raiz),false);assert.equal(b.map.get(archivo),p.archivos[0].original);
 b.storage.setItem=set;await b.c.recuperarArchivos(p,plan,"RECUPERAR_ARCHIVOS_SIN_REENVIAR");assert.equal(b.escrituras.filter(k=>k===archivo).length,1);assert.equal(b.llamadas.length,0);
});
test("recuperación sin locks o readback falla y no hace solicitudes",async()=>{
 const a=fixture();await a.enviado();await a.c.archivar(id,key,CONFIRMAR);const p=a.c.extraerArchivos();
 for(const modo of ["locks","readback"]){const b=fixture(),c=modo==="locks"?crear({...b.deps,locks:null}):b.c,plan=c.planRecuperacionArchivos(p);if(modo==="readback")b.storage.setItem=()=>{};
 await assert.rejects(c.recuperarArchivos(p,plan,"RECUPERAR_ARCHIVOS_SIN_REENVIAR"));assert.equal(b.map.size,0);assert.equal(b.llamadas.length,0);}
});
