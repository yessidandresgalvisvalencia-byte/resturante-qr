"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),{setImmediate:turno}=require("node:timers/promises");
const {leerIndicesEnPares:leer}=require("../../modules/finanzas-personales/services/lecturaIndicesRespaldoPersonal.service");
const db={collection:n=>n},diferida=()=>{let resolver,rechazar;const promesa=new Promise((a,b)=>{resolver=a;rechazar=b;});return{promesa,resolver,rechazar};};
test("dos lectores por lote, orden original aunque cierre inverso y cola sólo tras ambos",async()=>{
 const iniciados=[],pendientes=new Map(),nombres=["a","b","c","d","e"];
 const p=leer(db,nombres,n=>{iniciados.push(n);const d=diferida();pendientes.set(n,d);return d.promesa;});
 await turno();assert.deepEqual(iniciados,["a","b"]);pendientes.get("b").resolver("B");await turno();assert.deepEqual(iniciados,["a","b"]);
 pendientes.get("a").resolver("A");await turno();assert.deepEqual(iniciados,["a","b","c","d"]);
 pendientes.get("d").resolver("D");pendientes.get("c").resolver("C");await turno();assert.deepEqual(iniciados,nombres);
 pendientes.get("e").resolver("E");assert.deepEqual(await p,["A","B","C","D","E"]);
});
test("68 colecciones requieren34 lotes controlados, sin perder inventarios ni aceptar tercero activo",async()=>{
 let activos=0,max=0,terminados=0;const ns=Array.from({length:68},(_,i)=>"c"+i);
 const r=await leer(db,ns,async n=>{activos++;max=Math.max(max,activos);assert.ok(activos<=2);await turno();activos--;terminados++;return[n];});
 assert.equal(terminados,68);assert.equal(max,2);assert.deepEqual(r,ns.map(n=>[n]));
});
for(const posicion of [0,1])for(const sincrono of [false,true])test("fallo posición"+posicion+" síncrono"+sincrono+" espera hermano y no abre otro lote",async()=>{
 const error=Error("INTERNO"),hermano=diferida(),iniciados=[];let termino=false;
 const p=leer(db,["a","b","c"],n=>{iniciados.push(n);if(n===["a","b"][posicion]){if(sincrono)throw error;return Promise.reject(error);}return hermano.promesa;});
 const observado=p.then(()=>{termino=true;assert.fail("No debe acreditar");},e=>{termino=true;assert.equal(e,error);});
 await turno();assert.deepEqual(iniciados,["a","b"]);assert.equal(termino,false);hermano.resolver([]);await observado;assert.equal(termino,true);assert.deepEqual(iniciados,["a","b"]);
});
test("doble fallo conserva primer error por orden y observa ambos rechazos",async()=>{
 const a=Error("A"),b=Error("B"),d=diferida();const p=leer(db,["a","b","c"],n=>n==="a"?d.promesa:Promise.reject(b));
 const observado=assert.rejects(p,e=>e===a);await turno();d.rechazar(a);await observado;
});
test("excepción síncrona al obtener colección espera lector ya iniciado",async()=>{
 let cerrado=false,fin=false;const d=diferida(),e=Error("COLECCION");
 const p=leer({collection:n=>{if(n==="a")throw e;return n;}},["a","b","c"],async()=>{await d.promesa;cerrado=true;return[];});
 const observado=p.catch(x=>{assert.equal(x,e);assert.equal(cerrado,true);fin=true;});await turno();assert.equal(fin,false);d.resolver();await observado;
});
test("manifiesto se captura antes de esperar y lista congelada funciona",async()=>{
 const nombres=["a","b","c"],d=diferida(),inicios=[];const p=leer(db,nombres,async n=>{inicios.push(n);if(n==="a")await d.promesa;return n;});
 await turno();nombres[2]="otra";d.resolver();assert.deepEqual(await p,["a","b","c"]);assert.deepEqual(inicios,["a","b","c"]);assert.deepEqual(await leer(db,Object.freeze(["uno"]),n=>n),["uno"]);
});
for(const nombres of [[],["a","a"],[null],[""],Array.from({length:69},(_,i)=>"c"+i)])test("alcance inválido no abre colecciones: "+JSON.stringify(nombres).slice(0,70),async()=>{
 let calls=0;await assert.rejects(leer({collection(){calls++;}},nombres,()=>[]),/fuera de alcance/);assert.equal(calls,0);
});
test("dependencias inválidas fallan antes de leer",async()=>{for(const [d,f]of [[null,()=>[]],[{},()=>[]],[db,null]])await assert.rejects(leer(d,["a"],f),/fuera de alcance/);});

const B=require("../../modules/finanzas-personales/services/respaldoFinancieroPersonal.service"),{caso}=require("./helpers/indicesRespaldoFixture");
function observar(c,{faseFallo=0,posicionFallo=0,tipo="leer",cambiarFinal=false}={}){
 const db=c.o.cliente.db(),col=db.collection.bind(db),start=c.o.cliente.startSession.bind(c.o.cliente),conteos=new Map(),stats={activos:0,max:0,abiertos:0,cerrados:0,lecturas:0,sesiones:0,finSesion:0};let snapshot=false;
 db.collection=n=>{const x=col(n);return{...x,listIndexes(o){assert.equal(snapshot,false);const vez=(conteos.get(n)||0)+1;conteos.set(n,vez);const fallo=vez===faseFallo&&n===B.COLECCIONES[posicionFallo];if(fallo&&tipo==="crear")throw Error("SECRETO_CREAR");const cur=x.listIndexes(o);stats.activos++;stats.abiertos++;stats.max=Math.max(stats.max,stats.activos);return{async *[Symbol.asyncIterator](){await turno();if(fallo&&tipo==="leer")throw Error("SECRETO_LEER");for await(const row of cur)yield cambiarFinal&&vez===2&&n===B.COLECCIONES[0]&&row.name==="_id_"?{...row,hidden:true}:row;},async close(){await turno();try{await cur.close();if(fallo&&tipo==="cerrar")throw Error("SECRETO_CERRAR");}finally{stats.activos--;stats.cerrados++;}}};},find(q,o){assert.equal(stats.activos,0);assert.equal(snapshot,true);stats.lecturas++;return x.find(q,o);}};};
 c.o.cliente.startSession=()=>{assert.equal(stats.activos,0);stats.sesiones++;const s=start(),transaccion=s.withTransaction.bind(s),cerrar=s.endSession.bind(s);s.withTransaction=async(fn,o)=>{snapshot=true;try{return await transaccion(fn,o);}finally{snapshot=false;}};s.endSession=async()=>{assert.equal(stats.activos,0);stats.finSesion++;return cerrar();};return s;};
 return{stats,conteos};
}
const opciones=c=>({cliente:c.o.cliente,base:"sintetica",clave:c.clave,retenerHasta:new Date(Date.now()+86400000).toISOString()}),foto=c=>JSON.stringify([...c.o.datos].map(([n,rows])=>[n,rows.map(r=>r.toString("hex"))]));
test("captura real integra pares sólo fuera del snapshot, verifica136 inventarios y preserva BSON/manifiesto",async()=>{
 const c=await caso(),antes=foto(c),prev=B.descifrar(c.archivo,c.clave),{stats,conteos}=observar(c),r=await B.crearRespaldo(opciones(c)),p=B.descifrar(r.archivo,c.clave);
 assert.equal(stats.max,2);assert.equal(stats.activos,0);assert.equal(stats.abiertos,136);assert.equal(stats.cerrados,136);assert.equal(stats.lecturas,68);assert.equal(stats.sesiones,1);assert.equal(stats.finSesion,1);assert.ok([...conteos.values()].every(n=>n===2));assert.deepEqual(p.colecciones,prev.colecciones);assert.equal(foto(c),antes);
});
for(const faseFallo of [1,2])for(const tipo of ["crear","leer","cerrar"])test("captura fase"+faseFallo+" error"+tipo+" cierra en vuelo, no abre lote siguiente ni entrega archivo",async()=>{
 const c=await caso(),antes=foto(c),clave=Buffer.from(c.clave),{stats,conteos}=observar(c,{faseFallo,tipo});
 await assert.rejects(B.crearRespaldo(opciones(c)),e=>e.code==="RESPALDO_PERSONAL_RECHAZADO"&&!e.message.includes("SECRETO"));
 assert.equal(stats.activos,0);assert.equal(stats.abiertos,stats.cerrados);assert.equal(stats.finSesion,faseFallo===1?0:1);assert.equal(conteos.get(B.COLECCIONES[2]),faseFallo===1?undefined:1);assert.deepEqual(c.clave,clave);assert.equal(foto(c),antes);
});
test("cotejo final de índices distintos sigue bloqueando sin reparar ni exportar",async()=>{
 const c=await caso(),antes=foto(c),{stats}=observar(c,{cambiarFinal:true});await assert.rejects(B.crearRespaldo(opciones(c)),/índices cambiaron/);assert.equal(stats.abiertos,136);assert.equal(stats.cerrados,136);assert.equal(foto(c),antes);
});
test("control cancelado antes del lote no obtiene ninguna colección",async()=>{let llamadas=0;const error=Error("CANCELADO");await assert.rejects(leer({collection(){llamadas++;}},["a","b"],()=>[],()=>{throw error;}),e=>e===error);assert.equal(llamadas,0);});
test("control durante dos lectores espera ambos antes de rechazar y no abre otro lote",async()=>{const a=new AbortController(),ds=[diferida(),diferida()],inicios=[];let fin=false;const comprobar=()=>{if(a.signal.aborted)throw Error("CANCELADO");},p=leer(db,["a","b","c"],n=>{inicios.push(n);return ds[inicios.length-1].promesa;},comprobar),ver=assert.rejects(p,/CANCELADO/).then(()=>{fin=true;});await turno();assert.deepEqual(inicios,["a","b"]);a.abort();ds[0].resolver([]);await turno();assert.equal(fin,false);ds[1].resolver([]);await ver;assert.deepEqual(inicios,["a","b"]);});
test("control entre callbacks del mismo lote evita abrir el segundo lector",async()=>{let cancelado=false,calls=0;await assert.rejects(leer({collection:n=>{calls++;return n;}},["a","b"],()=>{cancelado=true;return[];},()=>{if(cancelado)throw Error("CANCELADO");}),/CANCELADO/);assert.equal(calls,1);});
test("control no funcional se rechaza sin consultas",async()=>{await assert.rejects(leer(db,["a"],()=>[],null),/fuera de alcance/);});
