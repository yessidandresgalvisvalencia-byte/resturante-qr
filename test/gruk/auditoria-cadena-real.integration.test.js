"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),mongoose=require("mongoose"),{randomUUID}=require("node:crypto");
const EmpresaBase=require("../../models/Empresa"),AuditoriaBase=require("../../intelligence/models/CerebroAuditoria");
const {crearProveedorMongo}=require("../../core/finanzas/auditoriaCoordinacionMongo.service");
const {registrarHallazgo}=require("../../core/finanzas/auditoriaHistorial.service");
const {verificarCadenaHallazgos}=require("../../core/finanzas/auditoriaCadena.service");
const habilitado=process.env.NODE_ENV==="test"&&process.env.TEST_MONGO_URI==="mongodb://127.0.0.1:27017/?replicaSet=rs0";
test("real Mongo fenced audit chain append, rollback, idempotency and contention",{skip:!habilitado},async()=>{
 const dbName="gruk_audit_ci_"+randomUUID().replace(/-/g,"");
 const vars=["GRUK_AUDITORIA_CADENA","GRUK_AUDITORIA_HMAC_KEY","GRUK_AUDITORIA_HMAC_KEYRING"],prev=vars.map(k=>process.env[k]);
 const conexiones=[];
 try{
 process.env[vars[0]]="true";process.env[vars[1]]="ab".repeat(32);delete process.env[vars[2]];
 for(let i=0;i<2;i++){const c=mongoose.createConnection(process.env.TEST_MONGO_URI,{dbName});conexiones.push(c);await c.asPromise();}
 const modelos=conexiones.map(c=>({Empresa:c.model(EmpresaBase.modelName,EmpresaBase.schema,EmpresaBase.collection.name),Auditoria:c.model(AuditoriaBase.modelName,AuditoriaBase.schema,AuditoriaBase.collection.name)}));
 for(const m of modelos){await m.Empresa.init();await m.Auditoria.init();}
 const empresaId=new mongoose.Types.ObjectId().toString(),scope={empresaId,recurso:"AUDITORIA_FINANCIERA"};
 await modelos[0].Empresa.collection.insertOne({_id:new mongoose.Types.ObjectId(empresaId),empresaId,estado:"activa"});
 const [p,q]=modelos.map(m=>crearProveedorMongo({Empresa:m.Empresa,ttlMs:60000}));
 const datos=i=>({scope:{empresaId,sedeId:"b".repeat(24),cuentaId:"c".repeat(24),moneda:"COP",periodo:"2026-11-01/2026-11-02"},control:{control:"AF-C003",version:"1",codigo:"DUPLICADO",estado:"HALLAZGO"},identidadHallazgo:"prueba"+i,capturadoAt:"2026-11-02T00:00:00Z"});
 const lease=await p.adquirir(scope);assert.ok(lease);assert.equal(await q.adquirir(scope),null);
 const escribir=(i,session)=>registrarHallazgo(datos(i),{Auditoria:modelos[0].Auditoria,session});
 await p.ejecutarProtegido(scope,lease,async s=>{await escribir(1,s);});
 await assert.rejects(p.ejecutarProtegido(scope,lease,async s=>{await escribir(2,s);throw Error("ROLLBACK_PRUEBA");}),/ROLLBACK_PRUEBA/);
 assert.equal(await modelos[0].Auditoria.countDocuments({empresaId}),1);
 const repetido=await p.ejecutarProtegido(scope,lease,s=>escribir(1,s));assert.equal(repetido.estado,"YA_REGISTRADO");
 await p.liberar(scope,lease);
 const sucesor=await q.adquirir(scope);assert.ok(sucesor);
 await assert.rejects(p.ejecutarProtegido(scope,lease,s=>escribir(3,s)),/FENCE_OBSOLETO/);
 await q.ejecutarProtegido(scope,sucesor,s=>registrarHallazgo(datos(2),{Auditoria:modelos[1].Auditoria,session:s}));
 const doc=await modelos[1].Empresa.collection.findOne({_id:new mongoose.Types.ObjectId(empresaId)});
 const registros=await modelos[1].Auditoria.find({empresaId}).sort({"metadata.secuenciaCadena":1}).lean();
 assert.equal(registros.length,2);assert.equal(verificarCadenaHallazgos({registros,head:{empresaId,...doc.auditoriaCadenaHead}}).secuencia,2);
 // Simulate a privileged deletion of the head while chained records remain.
 await modelos[1].Empresa.collection.updateOne({_id:new mongoose.Types.ObjectId(empresaId)},{$unset:{auditoriaCadenaHead:1}});
 await assert.rejects(q.ejecutarProtegido(scope,sucesor,s=>registrarHallazgo(datos(3),{Auditoria:modelos[1].Auditoria,session:s})),/CADENA_CABECERA_AUSENTE/);
 assert.equal(await modelos[1].Auditoria.countDocuments({empresaId}),2);
 const sinHead=await modelos[1].Empresa.collection.findOne({_id:new mongoose.Types.ObjectId(empresaId)});
 assert.equal(sinHead.auditoriaCadenaHead,undefined);
 await q.liberar(scope,sucesor);
 }finally{vars.forEach((k,i)=>{if(prev[i]===undefined)delete process.env[k];else process.env[k]=prev[i];});try{if(conexiones[0]?.readyState===1)await conexiones[0].dropDatabase();}finally{await Promise.all(conexiones.map(c=>c.close()));}}
});
