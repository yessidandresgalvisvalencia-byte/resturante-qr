"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),mongoose=require("mongoose"),crypto=require("node:crypto"),base="../../modules/finanzas-personales/",S=require(base+"services/retiroDeudaPersonal.service"),R=require(base+"services/resolucionRetiroDeudaPersonal.service"),P=require(base+"models/prestamoPersonal.model"),E=require(base+"models/retiroDeudaPersonal.model"),M=require(base+"models/resolucionRetiroDeudaPersonal.model"),O=require(base+"models/outboxPersonal.model"),T=require(base+"models/TransaccionPersonal"),A=require(base+"security/contextoAuditoriaRetiroDeudaPersonal.service");
const u="a".repeat(24),pid="b".repeat(24),otro="c".repeat(24),copy=x=>mongoose.mongo.BSON.deserialize(mongoose.mongo.BSON.serialize({x})).x;
const solicitud=(id="retiro_estable_1234")=>({confirmacion:true,solicitudId:id});
function contexto(){return A.capturar({socket:{remoteAddress:"127.0.0.1"},get:()=>"Ensayo"},u,{env:{PERSONAL_AUDIT_CONTEXT_KEY:crypto.randomBytes(32).toString("base64"),PERSONAL_AUDIT_CONTEXT_KEY_ID:"retiro_estable_test"}});}
async function entorno(fn){
 const prev=[],poner=(o,k,v)=>{prev.push([o,k,o[k]]);o[k]=v;},flags={},calls=[];let state={prestamos:[{_id:pid,usuarioId:u,direccion:"POR_PAGAR",estado:"ACTIVO",saldoMinor:1000,principalMinor:1000,cuotaMinor:100,periodicidadConfirmada:true},{_id:otro,usuarioId:otro,direccion:"POR_PAGAR",estado:"ACTIVO",saldoMinor:999,periodicidadConfirmada:true}],eventos:[],resoluciones:[],outbox:[],caja:5000},active=false,opens=0;
 const hook=async fase=>{calls.push(fase);await flags.hook?.(fase);if(flags.error===fase)throw Error("FALLO_"+fase);};
 const session={inTransaction:()=>active,async withTransaction(cb,op){assert.equal(op.readConcern.level,"snapshot");assert.equal(op.readPreference,"primary");if(op.writeConcern)assert.equal(op.writeConcern.w,"majority");const antes=copy(state);active=true;try{let r=await cb();if(flags.retry){flags.retry=false;state=copy(antes);await hook("retry");r=await cb();}return r;}catch(e){state=antes;throw e;}finally{active=false;}},async endSession(){await hook("end");}};
 poner(mongoose,"startSession",async()=>{opens++;await hook("start");return session;});
 const match=(r,f)=>Object.entries(f).every(([k,v])=>String(r[k])===String(v));
 const query=(tipo,f,uno=false)=>{let withSession=false;const raw=async()=>{assert.equal(withSession,true);await hook("leer:"+tipo);const xs=state[tipo].filter(r=>match(r,f));return copy(uno?xs[0]??null:xs.sort((a,b)=>a.secuencia-b.secuencia));};
  const q={select(){return q;},sort(){return q;},limit(){return q;},maxTimeMS(){return q;},session(s){assert.equal(s,session);withSession=true;return q;},lean:raw,then(ok,no){return raw().then(r=>{if(r&&tipo==="prestamos"){r.save=async({session:s})=>{assert.equal(s,session);assert.equal(active,true);const {save,...doc}=r;state.prestamos=state.prestamos.map(x=>String(x._id)===String(doc._id)?copy(doc):x);await hook("save");};}return r;}).then(ok,no);}};return q;};
 poner(P,"findOne",f=>query("prestamos",f,true));
 for(const [modelo,tipo]of [[E,"eventos"],[M,"resoluciones"]]){
  poner(modelo,"find",f=>query(tipo,f));poner(modelo,"findOne",f=>query(tipo,f,true));
  poner(modelo.collection,"indexes",async()=>{await hook("indices:"+tipo);return modelo.schema.indexes().map(([key,o])=>({key,...o}));});
 }
 for(const [modelo,tipo]of [[E,"eventos"],[M,"resoluciones"],[O,"outbox"]])poner(modelo,"create",async(xs,{session:s})=>{assert.equal(s,session);assert.equal(active,true);state[tipo].push(...copy(xs).map(x=>({_id:new mongoose.Types.ObjectId(),...x})));await hook("crear:"+tipo);return copy(xs);});
 poner(T,"exists",()=>({async session(s){assert.equal(s,session);return null;}}));
 try{await fn({flags,calls,foto:()=>copy(state),opens:()=>opens});}finally{for(const[o,k,v]of prev.reverse())o[k]=v;}
}
test("retiro conserva dueño, deuda, consentimiento y clave aunque cambien durante índices, sesión o retry",async()=>{
 for(const fase of ["indices:eventos","indices:resoluciones","start","crear:eventos","retry"])await entorno(async f=>{
  const owner=new mongoose.Types.ObjectId(u),id=new mongoose.Types.ObjectId(pid),s=solicitud(),original=copy(s),antes=f.foto();let cambiado=false;
  f.flags.retry=fase==="retry";f.flags.hook=actual=>{if(actual!==fase||cambiado)return;cambiado=true;owner.id.fill(0);id.id.fill(0);s.confirmacion=false;s.solicitudId="clave_cambiada_1234";};
  const r=await S.retirar(owner,id,s);assert.equal(cambiado,true);assert.equal(r.id,pid);
  const despues=f.foto();assert.equal(despues.eventos.length,1);assert.equal(despues.resoluciones.length,1);assert.deepEqual(despues.resoluciones[0].solicitud.cuerpo,original);assert.equal(despues.eventos[0].usuarioId,u);assert.equal(despues.eventos[0].prestamoId,pid);assert.equal(despues.prestamos[0].estado,"CANCELADO");assert.equal(despues.caja,antes.caja);assert.deepEqual(despues.prestamos[1],antes.prestamos[1]);
  f.flags.hook=null;assert.equal((await S.retirar(u,pid,original)).duplicado,true);assert.deepEqual(f.foto(),despues);
 });
});
test("restauración conserva retiroHash y solicitud admitidos y no altera saldos ni fuentes anteriores",async()=>entorno(async f=>{
 const retiro=await S.retirar(u,pid,solicitud()),antes=f.foto(),s={...solicitud("restaurar_estable_1234"),retiroHash:retiro.hash},original=copy(s);
 f.flags.hook=fase=>{if(fase==="indices:eventos"){s.retiroHash="0".repeat(64);s.confirmacion=false;s.solicitudId="otra_restauracion_1234";}};
 const r=await S.restaurar(u,pid,s);assert.equal(r.duplicado,false);f.flags.hook=null;
 const despues=f.foto();assert.equal(despues.prestamos[0].estado,"ACTIVO");assert.equal(despues.prestamos[0].saldoMinor,1000);assert.equal(despues.caja,antes.caja);assert.deepEqual(despues.eventos[0],antes.eventos[0]);assert.equal(despues.eventos[1].referencia,retiro.hash);assert.deepEqual(despues.resoluciones[1].solicitud.cuerpo,original);assert.equal((await S.restaurar(u,pid,original)).duplicado,true);assert.deepEqual(f.foto(),despues);
}));
test("cierre captura originales anidados y referencias antes de índices/retry sin cerrar otra solicitud",async()=>{
 for(const fase of ["indices:resoluciones","indices:eventos","start","retry"])await entorno(async f=>{
  const owner=new mongoose.Types.ObjectId(u),id=new mongoose.Types.ObjectId(pid),s={confirmacionCierre:true,solicitud:R.solicitud(pid,"RETIRO",solicitud("cierre_estable_1234"))},original=copy(s),ctx=contexto(),antes=f.foto();let cambiado=false;
  f.flags.retry=fase==="retry";f.flags.hook=actual=>{if(actual!==fase||cambiado)return;cambiado=true;owner.id.fill(0);id.id.fill(0);s.confirmacionCierre=false;s.solicitud.path="/prestamos/"+otro;s.solicitud.cuerpo.solicitudId="cierre_cambiado_1234";s.solicitud.cuerpo.confirmacion=false;};
  const r=await R.cerrar(owner,id,s,{capturarContexto:()=>ctx});assert.equal(cambiado,true);assert.equal(r.recibo.prestamoId,pid);assert.equal(r.recibo.solicitudId,original.solicitud.cuerpo.solicitudId);assert.equal(r.recibo.afectaCaja,false);
  const despues=f.foto();assert.deepEqual(despues.resoluciones[0].solicitud,original.solicitud);assert.equal(despues.eventos.length,0);assert.equal(despues.caja,antes.caja);assert.deepEqual(S.foto(despues.prestamos[0]),S.foto(antes.prestamos[0]));assert.deepEqual(despues.prestamos[1],antes.prestamos[1]);
  f.flags.hook=null;assert.equal((await R.cerrar(u,pid,original,{capturarContexto:()=>ctx})).duplicado,true);assert.deepEqual(f.foto(),despues);await assert.rejects(S.retirar(u,pid,original.solicitud.cuerpo),e=>e.statusCode===409);
 });
});
test("fallos de persistencia revierten retiro y cierre completos y dejan misma clave recuperable",async()=>{
 for(const cierre of [false,true])for(const fase of ["crear:eventos","crear:resoluciones","save","crear:outbox"].filter(x=>!cierre||x!=="crear:eventos"))await entorno(async f=>{
  const ctx=contexto(),s=solicitud(),b={confirmacionCierre:true,solicitud:R.solicitud(pid,"RETIRO",s)},antes=f.foto(),hacer=()=>cierre?R.cerrar(u,pid,b,{capturarContexto:()=>ctx}):S.retirar(u,pid,s);
  f.flags.error=fase;await assert.rejects(hacer(),/FALLO/);assert.deepEqual(f.foto(),antes);f.flags.error=null;const r=await hacer();assert.equal(r.duplicado,false);const despues=f.foto();assert.equal((await hacer()).duplicado,true);assert.deepEqual(f.foto(),despues);
 });
});
test("accesores anidados no se ejecutan y cuerpos cíclicos o fuera de capacidad fallan antes de Mongo",async()=>entorno(async f=>{
 let getters=0;const g={};Object.defineProperty(g,"confirmacion",{enumerable:true,get(){getters++;return true;}});
 const ciclo=solicitud();ciclo.extra=ciclo;
 for(const s of [g,ciclo,{...solicitud(),extra:"x".repeat(1024*1024+1)}])await assert.rejects(S.retirar(u,pid,s),e=>e.statusCode===400);
 const b={confirmacionCierre:true,solicitud:{...R.solicitud(pid,"RETIRO",solicitud()),cuerpo:g}};await assert.rejects(R.cerrar(u,pid,b),e=>e.statusCode===400);
 assert.equal(getters,0);assert.equal(f.opens(),0);assert.deepEqual(f.calls,[]);
}));
test("historial y recibo fijan ObjectId antes de abrir sesión y mantienen aislamiento",async()=>entorno(async f=>{
 await S.retirar(u,pid,solicitud());const antes=f.foto();
 for(const consulta of ["historial","consultarRecibo"]){const owner=new mongoose.Types.ObjectId(u),id=new mongoose.Types.ObjectId(pid);f.flags.hook=fase=>{if(fase==="start"){owner.id.fill(0);id.id.fill(0);}};const r=await S[consulta](owner,id,"retiro_estable_1234");assert.equal(consulta==="historial"?r.eventos.length:r.recibo.prestamoId,consulta==="historial"?1:pid);assert.deepEqual(f.foto(),antes);}
 f.flags.hook=null;await assert.rejects(S.consultarRecibo(otro,pid,"retiro_estable_1234"),e=>e.statusCode===404);assert.deepEqual(f.foto(),antes);
}));

test("handler HTTP real conserva cuerpo admitido, dueño JWT y recibo de cierre ante cambio durante índices",async()=>entorno(async f=>{
 const router=require(base+"routes"),h=router.stack.find(x=>x.route?.path==="/prestamos/:id/retiros/cerrar-solicitud").route.stack.at(-1).handle,ctx=contexto(),capturar=A.capturar;
 const body={confirmacionCierre:true,solicitud:R.solicitud(pid,"RETIRO",solicitud("cierre_http_estable_1234"))},original=copy(body),res={code:200,headers:{},set(k,v){this.headers[k]=v;return this;},status(n){this.code=n;return this;},json(v){this.body=v;return this;}};
 try{A.capturar=()=>ctx;f.flags.hook=fase=>{if(fase==="indices:resoluciones"){body.confirmacionCierre=false;body.solicitud.cuerpo.solicitudId="cierre_http_cambiado_1234";}};await h({personalAuth:{userId:u},params:{id:pid},body},res);}
 finally{A.capturar=capturar;}
 assert.equal(res.code,200);assert.match(res.headers["Cache-Control"],/no-store/);assert.equal(res.body.recibo.usuarioId,u);assert.equal(res.body.recibo.solicitudId,original.solicitud.cuerpo.solicitudId);assert.deepEqual(f.foto().resoluciones[0].solicitud,original.solicitud);assert.equal(f.foto().eventos.length,0);assert.equal(f.foto().caja,5000);
}));
