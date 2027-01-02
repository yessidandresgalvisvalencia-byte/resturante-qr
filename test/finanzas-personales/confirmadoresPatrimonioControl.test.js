"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto");
const {crearControlMutacionesPersonales:crear}=require("../../public/finanzas-personales-control-mutaciones");
const A="a".repeat(24),B="b".repeat(24),H="c".repeat(64),pref="gruk.fp.operacionesPendientes.v81:",sha=s=>crypto.createHash("sha256").update(s).digest("hex");
const casos=[
 ["prestamo","/prestamos","prestamoId","confirmarCreacionPrestamo"],
 ["credito","/creditos","prestamoId","confirmarCreacionPrestamo"],
 ["cuenta","/cuentas","cuentaId","confirmarCreacionCuenta"],
 ["activo","/activos","activoId","confirmarCreacionActivo"],
 ["inversion","/inversiones","inversionId","confirmarCreacionInversion"],
 ["conciliacion","/cuentas/"+B+"/conciliar","cuentaId","confirmarConciliacionCuenta"],
 ["ciclo_cuenta","/cuentas/"+B+"/retirar","cuentaId","confirmarCicloCuenta"],
 ["ciclo_activo","/activos/"+B+"/retirar","activoId","confirmarCicloActivo"],
 ["ciclo_inversion","/inversiones/"+B+"/restaurar-retiro","inversionId","confirmarCicloInversion"],
 ["aprobacion","/captura/"+B+"/aprobar",null,"confirmarAprobacion"]
];
async function entorno(caso){
 const [nombre,path,campo,metodo]=caso,id=nombre+"_ensayo_00000001",m=new Map();let writes=0,digest=async s=>sha(s);
 const storage={getItem:k=>m.get(k)??null,setItem(k,v){writes++;m.set(k,v);}},opts={almacenamiento:storage,usuarioDeToken:t=>t,digerir:s=>digest(s)},c=crear(opts),body={confirmacion:true,versionBorrador:H};
 const op=await c.iniciar(A,path,{method:"POST",headers:{"Idempotency-Key":id},body:JSON.stringify(body)});op.finalizar("INCIERTA");
 const r={confirmado:true,certificaEstadoActual:false,ruta:path,metodo:"POST",solicitudId:id,hash:H,...(campo?{[campo]:B,solicitudHuella:JSON.parse(m.get(pref+A))[0].huella}:{versionBorrador:H}),...(nombre.startsWith("ciclo_")?{tipo:path.endsWith("restaurar-retiro")?"RESTAURACION":"RETIRO"}:{})};
 return{c,m,storage,opts,r,id,nombre,metodo,writes:()=>writes,digest:f=>digest=f,confirmar:(control=c,vigente=()=>true,recibo=r,usuario=A)=>control[metodo](usuario,recibo,vigente)};
}
const ajena={id:"referencia_ajena_00001",tipo:"header",huella:"f".repeat(64)};
for(const caso of casos){
 test(caso[0]+": no sobrescribe una referencia externa",async()=>{const e=await entorno(caso),raw=JSON.stringify([...JSON.parse(e.m.get(pref+A)),ajena]);e.m.set(pref+A,raw);assert.equal(await e.confirmar(),false);assert.equal(e.m.get(pref+A),raw);assert.equal(e.writes(),1);assert.equal(e.c.estado(A).bloqueada,true);});
 test(caso[0]+": raíz ausente, dañada o reemplazada no se repara",async()=>{for(const raw of [null,"[","[]"]){const e=await entorno(caso),otra=await e.c.iniciar(A,"/otra",{method:"POST",headers:{"Idempotency-Key":ajena.id},body:'{"dato":true}'});otra.finalizar("INCIERTA");if(raw===null)e.m.delete(pref+A);else e.m.set(pref+A,raw);assert.equal(await e.confirmar(),false);assert.equal(e.storage.getItem(pref+A),raw);assert.equal(e.writes(),2);assert.equal(e.c.estado(A).bloqueada,true);}});
 test(caso[0]+": lectura fallida retiene el pendiente",async()=>{const e=await entorno(caso),raw=e.m.get(pref+A),get=e.storage.getItem;e.storage.getItem=k=>{if(k===pref+A)throw Error("read");return get(k);};await assert.rejects(async()=>e.confirmar());e.storage.getItem=get;assert.equal(e.m.get(pref+A),raw);assert.equal(e.writes(),1);assert.equal(e.c.estado(A).bloqueada,true);});
 test(caso[0]+": recibo propio resuelve solo su clave y otra instancia converge",async()=>{const e=await entorno(caso),op=await e.c.iniciar(A,"/otra",{method:"POST",headers:{"Idempotency-Key":ajena.id},body:'{"dato":true}'});op.finalizar("INCIERTA");const otra=JSON.parse(e.m.get(pref+A))[1],segundo=crear(e.opts);segundo.estado(A);assert.equal(await e.confirmar(segundo),true);const raw=e.m.get(pref+A),writes=e.writes();assert.deepEqual(JSON.parse(raw),[otra]);assert.equal(await e.confirmar(),true);assert.equal(e.m.get(pref+A),raw);assert.equal(e.writes(),writes);assert.equal(e.c.estado(A).bloqueada,true);});
 test(caso[0]+": sesión vencida, recibo distinto y otro usuario no confirman",async()=>{const e=await entorno(caso),raw=e.m.get(pref+A);assert.equal(await e.confirmar(e.c,()=>false),false);assert.equal(await e.confirmar(e.c,()=>true,{...e.r,solicitudId:ajena.id}),false);assert.equal(await e.confirmar(e.c,()=>true,e.r,B),false);assert.equal(e.m.get(pref+A),raw);assert.equal(e.m.has(pref+B),false);assert.equal(e.writes(),1);});
 test(caso[0]+": escritura ignorada o cuota no libera asesoría",async()=>{for(const modo of ["ignorada","cuota"]){const e=await entorno(caso),raw=e.m.get(pref+A);e.storage.setItem=()=>{if(modo==="cuota")throw Error("quota");};await assert.rejects(async()=>e.confirmar(),/conservar/);assert.equal(e.m.get(pref+A),raw);assert.equal(e.c.estado(A).bloqueada,true);assert.equal(e.c.estado(A).pendientes,1);}});
}
test("aprobación: conserva recibo y sesión a través del hash asíncrono",async()=>{for(const modo of ["raiz","sesion","recibo"]){const e=await entorno(casos.at(-1)),raw=e.m.get(pref+A);let vigente=true,externa=raw;e.digest(async s=>{if(modo==="raiz"){externa=JSON.stringify([...JSON.parse(raw),ajena]);e.m.set(pref+A,externa);}if(modo==="sesion")vigente=false;if(modo==="recibo")e.r.solicitudId=ajena.id;return sha(s);});assert.equal(await e.confirmar(e.c,()=>vigente),modo==="recibo");assert.equal(e.m.get(pref+A),modo==="recibo"?"[]":externa);}});

const fs=require("node:fs"),vm=require("node:vm"),src=fs.readFileSync(require.resolve("../../public/finanzas-personales.js"),"utf8");
for(const caso of casos){
 test(caso[0]+": transporte activo no se confirma con recibo",async()=>{const e=await entorno(caso),op=await e.c.iniciar(A,e.r.ruta,{method:"POST",headers:{"Idempotency-Key":e.id},body:JSON.stringify({confirmacion:true,versionBorrador:H})}),raw=e.m.get(pref+A);assert.equal(await e.confirmar(),false);assert.equal(e.m.get(pref+A),raw);op.finalizar("INCIERTA");assert.equal(await e.confirmar(),true);assert.equal(e.c.estado(A).bloqueada,false);});
 test(caso[0]+": interfaz real consulta GET y recarga resuelve solo la clave propia",async()=>{const e=await entorno(caso),raw=JSON.stringify([...JSON.parse(e.m.get(pref+A)),ajena]);e.m.set(pref+A,raw);let control=e.c,consultas=0,cargas=0;const dom=new Map(),mensajes=[],ctx={window:{},token:A,$:k=>{if(!dom.has(k))dom.set(k,{hidden:false,disabled:false});return dom.get(k);},controlFinancieroPersonal:()=>control,api:async(path,opciones)=>{consultas++;assert.equal(opciones,undefined);assert.ok(path.endsWith("/"+e.id));return{recibo:e.r};},msg:(id,m)=>mensajes.push(m),load:async()=>{cargas++;},loadDrafts:async()=>{}};vm.runInNewContext(src.slice(src.indexOf("const aprobacionesEnCurso="),src.indexOf("window.discardDraft=")),ctx);await ctx.window.confirmarAprobacionesPendientes();assert.equal(consultas,1);assert.equal(e.m.get(pref+A),raw);assert.ok(mensajes.at(-1).startsWith("0 operación"));assert.equal(control.estado(A).bloqueada,true);control=crear(e.opts);await ctx.window.confirmarAprobacionesPendientes();assert.equal(consultas,2);assert.deepEqual(JSON.parse(e.m.get(pref+A)),[ajena]);assert.ok(mensajes.at(-1).startsWith("1 operación"));assert.equal(control.estado(A).bloqueada,true);assert.equal(cargas,2);});
}
