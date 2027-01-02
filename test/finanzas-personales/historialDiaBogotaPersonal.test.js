"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),Module=require("node:module"),path=require("node:path"),{spawnSync}=require("node:child_process");
const {periodoHistorial:P}=require("../../modules/finanzas-personales/services/periodoHistorialPersonal.service");
test("días civiles y puntas abiertas usan medianoche de Bogotá",()=>{
 assert.deepEqual(P({desde:"2027-01-01",hasta:"2027-01-01"}),{desde:"2027-01-01T05:00:00.000Z",hasta:"2027-01-02T05:00:00.000Z"});
 assert.equal(P({hasta:"2028-02-29"}).hasta,"2028-03-01T05:00:00.000Z");assert.equal(P({desde:"2026-12-31"}).desde,"2026-12-31T05:00:00.000Z");
 for(const x of [{desde:"2027-02-29"},{hasta:"2027-02-30"},{desde:"2027-01-02",hasta:"2027-01-01"},{desde:null}])assert.throws(()=>P(x),TypeError);
});
test("instantes ISO y Date conservan inicio exacto y fin histórico UTC sin mutar",()=>{
 const d=new Date("2027-01-01T15:00:00Z"),antes=+d;assert.deepEqual(P({desde:d,hasta:d}),{desde:"2027-01-01T15:00:00.000Z",hasta:"2027-01-02T00:00:00.000Z"});assert.equal(+d,antes);
 assert.equal(P({desde:"2027-01-01T10:00:00-05:00"}).desde,d.toISOString());
});
test("periodo no depende de zona del servidor",()=>{const modulo=require.resolve("../../modules/finanzas-personales/services/periodoHistorialPersonal.service");for(const TZ of ["UTC","Asia/Tokyo","America/Los_Angeles"]){const r=spawnSync(process.execPath,["-e",`process.stdout.write(require(${JSON.stringify(modulo)}).periodoHistorial({hasta:'2027-01-01'}).hasta)`],{env:{...process.env,TZ},encoding:"utf8"});assert.equal(r.status,0);assert.equal(r.stdout,"2027-01-02T05:00:00.000Z");}});
function entorno(){
 const file=require.resolve("../../modules/finanzas-personales/routes"),req=Module.createRequire(file),src=fs.readFileSync(file,"utf8"),inicio=src.indexOf('router.get("/historial/buscar"'),fin=src.indexOf('\n});',inicio)+5;
 const fechas=["2027-01-01T04:59:59.999Z","2027-01-01T05:00:00.000Z","2027-01-02T04:59:59.999Z","2027-01-02T05:00:00.000Z"],rows=fechas.map((fecha,i)=>({_id:String(i),fecha:new Date(fecha),tipo:"GASTO",estado:"ACTIVA",montoMinor:100}));let filtro,periodo,lecturas=0,handler;
 const sf=require.resolve("../../modules/finanzas-personales/services/historialCompensadoPersonal.service"),sr=Module.createRequire(sf),m=new Module(sf);m.filename=sf;m.paths=Module._nodeModulePaths(path.dirname(sf));m.require=n=>n==="./consultaCompensadaPersonal.service"?{consultarPeriodo:async p=>{lecturas++;periodo=p;return rows.filter(t=>+t.fecha>=+new Date(p.desde)&&+t.fecha<+new Date(p.hasta));}}:sr(n);m._compile(fs.readFileSync(sf,"utf8"),sf);
 const model={find(f){lecturas++;filtro=f;const q={sort(){return q;},limit(){return q;},maxTimeMS(){return q;},select(){return q;},async lean(){return rows.filter(t=>+t.fecha>=+f.fechaInicio.$gte&&+t.fecha<+f.fechaInicio.$lt).map(t=>({_id:"p"+t._id,fechaInicio:t.fecha}));}};return q;}};
 vm.runInNewContext(src.slice(inicio,fin),{router:{get(_p,f){handler=f;}},require:n=>n==="./services/historialCompensadoPersonal.service"?m.exports:n==="./models/prestamoPersonal.model"?model:req(n),Date,console:{error(){}}});
 return{async buscar(query){let status=200,body;const res={status(n){status=n;return res;},json(v){body=v;return res;}};await handler({personalAuth:{userId:"dueño"},query},res);return{status,body,filtro,periodo,lecturas};}};
}
test("ruta real conserva fecha civil Joi y aplica mismos límites a ambas fuentes",async()=>{
 const r=await entorno().buscar({desde:"2027-01-01",hasta:"2027-01-01"});assert.equal(r.status,200);assert.deepEqual(Array.from(r.body.items,x=>x._id).sort(),["1","2","p1","p2"]);
 assert.equal(r.filtro.usuarioId,"dueño");assert.equal(r.periodo.usuarioId,"dueño");assert.equal(+r.filtro.fechaInicio.$gte,+new Date(r.periodo.desde));assert.equal(+r.filtro.fechaInicio.$lt,+new Date(r.periodo.hasta));
});
test("ruta rechaza fechas imposibles e invertidas antes de consultar",async()=>{for(const query of [{hasta:"2027-02-30"},{desde:"2027-01-02",hasta:"2027-01-01"}]){const r=await entorno().buscar(query);assert.equal(r.status,400);assert.equal(r.lecturas,0);}});
