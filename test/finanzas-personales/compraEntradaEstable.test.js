"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),G=require("../../modules/finanzas-personales/services/gastoInteligentePersonal.service"),H=require("../../modules/finanzas-personales/services/homePersonal.service"),fixture=require("./helpers/homeVerificadoFixture");
const usuario="a".repeat(24),instante="2026-12-02T15:00:00.000Z";
async function conHome(obtener,fn){const anterior=H.obtener;H.obtener=obtener;try{await fn();}finally{H.obtener=anterior;}}
function diferida(){let resolver;const promesa=new Promise(r=>{resolver=r;});return{promesa,resolver};}
test("compra fija intereses, cargos y cuotas antes de esperar el snapshot",async()=>{
 const espera=diferida(),ahora=new Date(instante),input={montoMinor:100,credito:{interesesMinor:50,cargosMinor:10,cuotas:3}};
 await conHome(()=>espera.promesa,async()=>{const pendiente=G.evaluar(usuario,input,{ahora});input.credito.interesesMinor=0;input.credito.cargosMinor=0;input.credito.cuotas=600;espera.resolver(fixture(new Date(instante)));const r=await pendiente;assert.equal(r.metodos[1].costoTotalMinor,160);assert.equal(r.metodos[1].cuotas,3);});
});
test("crédito omitido no aparece si el llamador lo añade durante la lectura",async()=>{
 const espera=diferida(),input={montoMinor:100};await conHome(()=>espera.promesa,async()=>{const pendiente=G.evaluar(usuario,input,{ahora:new Date(instante)});input.credito={interesesMinor:0,cargosMinor:0,cuotas:1};espera.resolver(fixture(new Date(instante)));assert.equal((await pendiente).metodos.length,1);});
});
test("corte colombiano queda fijado aunque llamador cambie Date durante la lectura",async()=>{
 const espera=diferida(),ahora=new Date(instante);let recibido;await conHome((u,c)=>{assert.equal(u,usuario);recibido=c;return espera.promesa;},async()=>{const pendiente=G.evaluar(usuario,{montoMinor:100},{ahora});ahora.setUTCDate(20);espera.resolver(fixture(new Date(instante)));const r=await pendiente;assert.equal(r.estado,"CABE");assert.equal(r.consecuencia.diasHastaIngreso,2);assert.notEqual(recibido,ahora);assert.equal(recibido.toISOString(),instante);});
});
test("proveedor no puede desplazar el corte validado usando su referencia Date",async()=>{
 await conHome(async(u,c)=>{c.setUTCDate(20);return fixture(c);},async()=>{assert.equal((await G.evaluar(usuario,{montoMinor:100},{ahora:new Date(instante)})).estado,"FALTAN_DATOS");});
});
test("contratos ambiguos se rechazan antes de leer fuentes financieras",async()=>{
 let lecturas=0;await conHome(async()=>{lecturas++;return fixture(new Date(instante));},async()=>{for(const input of [null,[],{montoMinor:100,usuarioId:usuario},{montoMinor:100,credito:null},{montoMinor:100,credito:[]},{montoMinor:100,credito:{}},{montoMinor:100,credito:{interesesMinor:"0",cargosMinor:0,cuotas:1}},{montoMinor:100,credito:{interesesMinor:0,cargosMinor:0,cuotas:601}},{montoMinor:100,credito:{interesesMinor:0,cargosMinor:0,cuotas:1,exento:true}},{montoMinor:100,credito:{interesesMinor:Number.MAX_SAFE_INTEGER,cargosMinor:0,cuotas:1}},{montoMinor:Number.MAX_SAFE_INTEGER}])await assert.rejects(G.evaluar(usuario,input,{ahora:new Date(instante)}),e=>e.statusCode===400);});assert.equal(lecturas,0);
});
test("corte inválido no consulta fuentes ni entrega cifras",async()=>{
 let lecturas=0;await conHome(async()=>{lecturas++;throw Error("no consultar");},async()=>{for(const ahora of [null,"2026-12-02",new Date(NaN)]){const r=await G.evaluar(usuario,{montoMinor:100},{ahora});assert.equal(r.estado,"FALTAN_DATOS");assert.deepEqual(Object.keys(r).sort(),["estado","mensaje"]);}});assert.equal(lecturas,0);
});
test("entrada congelada y snapshot original conservan importes exactos y cero mutaciones",async()=>{
 const ahora=new Date(instante),h=fixture(ahora),antes=JSON.stringify(h),input=Object.freeze({montoMinor:100,obligatorio:false,credito:Object.freeze({interesesMinor:50,cargosMinor:10,cuotas:600})});await conHome(async()=>h,async()=>{const r=await G.evaluar(usuario,input,{ahora});assert.equal(r.estado,"CABE");assert.equal(r.metodos[1].costoTotalMinor,160);assert.equal(r.escenarioGravado.totalSalidaMinor,101);});assert.equal(JSON.stringify(h),antes);
});
test("fallo de lectura se propaga sin fabricar evaluación de compra",async()=>{await conHome(async()=>{throw Error("lectura no disponible");},async()=>{await assert.rejects(G.evaluar(usuario,{montoMinor:100},{ahora:new Date(instante)}),/lectura no disponible/);});});

function rutaCompra(){
 const fs=require("node:fs"),vm=require("node:vm"),src=fs.readFileSync(require("node:path").join(__dirname,"../../modules/finanzas-personales/routes.js"),"utf8");let handlers;
 const inicio=src.indexOf("const validate="),fin=src.indexOf(";const auth=",inicio),a=src.indexOf("const gastoInteligente="),b=src.indexOf("// Agregado de consumo",a);
 const ctx=vm.createContext({Joi:require("joi"),require:()=>G,router:{post:(ruta,...h)=>{assert.equal(ruta,"/gastos/evaluar");handlers=h;}}});
 vm.runInContext(src.slice(inicio,fin)+";"+src.slice(a,b),ctx);
 return async body=>{const req={body,personalAuth:{userId:usuario}},res={headers:{},statusCode:200,set(k,v){this.headers[k]=v;return this;},status(n){this.statusCode=n;return this;},json(v){this.body=v;return this;}};let sigue=false;handlers[0](req,res,()=>{sigue=true;});if(sigue)await handlers[1](req,res);return res;};
}
test("ruta real rechaza coerciones y campos extra sin consultar el snapshot",async()=>{
 const invocar=rutaCompra();let lecturas=0;await conHome(async()=>{lecturas++;throw Error("no consultar");},async()=>{for(const input of [{montoMinor:"100"},{montoMinor:100,obligatorio:"true"},{montoMinor:100,usuarioId:"otro"},{montoMinor:100,credito:{interesesMinor:"0",cargosMinor:0,cuotas:1}},{montoMinor:100,credito:{interesesMinor:0,cargosMinor:0,cuotas:1,exento:true}}])assert.equal((await invocar(input)).statusCode,400);});assert.equal(lecturas,0);
});
test("ruta real usa solo identidad JWT, conserva fuentes y redacta fallo interno",async()=>{
 const invocar=rutaCompra();let owner;await conHome(async(u,c)=>{owner=u;return fixture(c);},async()=>{const r=await invocar({montoMinor:100});assert.equal(owner,usuario);assert.equal(r.statusCode,200);assert.equal(r.body.evaluacion.estado,"CABE");assert.equal(r.body.soloLectura,true);assert.match(r.headers["Cache-Control"],/no-store/);});
 await conHome(async()=>{throw Error("clave interna secreta");},async()=>{const r=await invocar({montoMinor:100});assert.equal(r.statusCode,500);assert.doesNotMatch(JSON.stringify(r.body),/clave|secreta/);assert.equal(r.body.evaluacion,undefined);});
});
