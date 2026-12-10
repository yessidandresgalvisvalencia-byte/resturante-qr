"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),{prepararIdentidades}=require("./helpers/loteIdentidadesBrowser");
const identidad=i=>({id:i.toString(16).padStart(24,"0"),email:"sintetico-"+i+"@example.test",password:"clave-privada-"+i,token:"token-privado-"+i}),senal=()=>new AbortController().signal;
const diferida=()=>{let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j;});return{promise,resolve,reject};};
test("lote limita altas, conserva orden aunque terminen invertidas y entrega cada identidad una vez",async()=>{
 let llamadas=0,activas=0,max=0;const puertas=[diferida(),diferida(),diferida()],iniciada=diferida();
 const preparando=prepararIdentidades({cantidad:3,concurrencia:2,signal:senal(),crear:async()=>{const i=++llamadas;max=Math.max(max,++activas);if(i===3)iniciada.resolve();try{await puertas[i-1].promise;return identidad(i);}finally{activas--;}}});
 assert.equal(llamadas,2);puertas[1].resolve();await iniciada.promise;assert.equal(llamadas,3);assert.equal(activas,2);puertas[2].resolve();puertas[0].resolve();const lote=await preparando;assert.equal(max,2);assert.equal(activas,0);assert.throws(lote.verificarConsumo,/consumo/);
 const xs=await Promise.all([Promise.resolve().then(lote.tomar),Promise.resolve().then(lote.tomar),Promise.resolve().then(lote.tomar)]);assert.deepEqual(xs.map(x=>x.id),[1,2,3].map(i=>identidad(i).id));assert.equal(new Set(xs.map(x=>x.token)).size,3);assert.throws(lote.tomar,/agotaron/);const r=lote.verificarConsumo();assert.equal(r.preparadas,3);assert.equal(r.consumidas,3);assert.equal(r.enVuelo,0);assert.equal(r.maxEnVuelo,2);assert.ok(r.duracionPreparacionMs>=0);assert.doesNotMatch(JSON.stringify(r),/example|privad|token|password|email/);
});
test("fallo real se conserva, detiene nuevas altas y espera todas las iniciadas",async()=>{
 const puerta=diferida(),fallo=Error("registro rechazado"),visto=diferida();let n=0,termino=false;
 const p=prepararIdentidades({cantidad:8,concurrencia:2,signal:senal(),crear:async()=>{const i=++n;if(i===1){visto.resolve();throw fallo;}await puerta.promise;termino=true;return identidad(i);}});const rechazo=assert.rejects(p,e=>e===fallo);await visto.promise;assert.equal(n,2);assert.equal(termino,false);puerta.resolve();await rechazo;assert.equal(termino,true);assert.equal(n,2);
});
test("cancelación durante alta drena trabajo y no devuelve credenciales ni inicia otra alta",async()=>{
 const c=new AbortController(),puerta=diferida(),fallo=Error("cancelación de prueba");let n=0;const p=prepararIdentidades({cantidad:4,concurrencia:2,signal:c.signal,crear:async()=>{const i=++n;await puerta.promise;return identidad(i);}});const rechazo=assert.rejects(p,e=>e===fallo);c.abort(fallo);puerta.resolve();await rechazo;assert.equal(n,2);
});
test("cancelación previa no registra y cancelación posterior impide consumo",async()=>{
 const c=new AbortController();c.abort();let n=0;await assert.rejects(prepararIdentidades({cantidad:2,signal:c.signal,crear:async()=>{n++;return identidad(1);}}));assert.equal(n,0);
 const d=new AbortController(),lote=await prepararIdentidades({cantidad:1,signal:d.signal,crear:async()=>identidad(1)});d.abort();assert.throws(lote.tomar);assert.throws(lote.verificarConsumo);
});
test("identidades incompletas o repetidas se rechazan sin reparar ni reintentar",async()=>{
 for(const cambio of [v=>({...v,id:"ajeno"}),v=>({...v,password:""}),()=>null])await assert.rejects(prepararIdentidades({cantidad:1,signal:senal(),crear:async()=>cambio(identidad(1))}),/incompleta/);
 for(const campo of ["id","email","token"]){let i=0;await assert.rejects(prepararIdentidades({cantidad:2,signal:senal(),crear:async()=>{const v=identidad(++i);v[campo]=identidad(1)[campo];return v;}}),/independientes/);assert.equal(i,2);}
});
test("cantidades y concurrencia inválidas fallan antes de ejecutar callbacks",async()=>{
 let n=0;const base={cantidad:1,concurrencia:2,signal:senal(),crear:async()=>{n++;return identidad(1);}};for(const c of [{cantidad:0},{cantidad:129},{cantidad:1.5},{concurrencia:0},{concurrencia:5},{concurrencia:1.5},{signal:null},{crear:null}])await assert.rejects(prepararIdentidades({...base,...c}),TypeError);assert.equal(n,0);
});
test("cantidad menor que concurrencia no crea identidades sobrantes y resumen no cambia fotos previas",async()=>{let n=0;const lote=await prepararIdentidades({cantidad:1,concurrencia:4,signal:senal(),crear:async()=>identidad(++n)}),antes=lote.resumen();assert.equal(lote.tomar().id,identidad(1).id);assert.equal(lote.verificarConsumo().consumidas,1);assert.equal(antes.consumidas,0);assert.equal(n,1);assert.equal(lote.resumen().maxEnVuelo,1);});

test("rechazos sin objeto Error tampoco producen un lote parcial utilizable",async()=>{for(const motivo of [undefined,null,0]){let rechazo=false,n=0;try{await prepararIdentidades({cantidad:3,concurrencia:1,signal:senal(),crear:async()=>{n++;throw motivo;}});}catch(e){rechazo=true;assert.equal(e,motivo);}assert.equal(rechazo,true);assert.equal(n,1);}});
