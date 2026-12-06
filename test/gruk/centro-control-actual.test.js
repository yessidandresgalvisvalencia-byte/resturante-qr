"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const source=fs.readFileSync(path.resolve(__dirname,"../../public/js/centro-control.js"),"utf8");
function fixture({tes,fin,ctx={empresaId:"empresa",sedeId:"sede"}}={}){
 const root={isConnected:true,innerHTML:"",textContent:"",children:[],appendChild(el){this.children.push(el);}};
 const calls=[];
 const context={contextoEmpresaGRUK:ctx,document:{getElementById:id=>id==="indicadoresActualesGRUK"?root:null,createElement:()=>({textContent:"",addEventListener(){}})},grukFetch:async(url,options)=>{calls.push({url,options});const data=url.includes("tesoreria")?tes:fin;if(data instanceof Error)throw data;return {ok:!!data?.ok,json:async()=>data};}};
 vm.createContext(context);vm.runInContext(source,context);
 return {root,calls,context,run:()=>context.cargarIndicadoresActualesGRUK()};
}
test("Centro de Control usa saldos actuales y ventas de sede, no la decisión histórica",async()=>{
 const f=fixture({tes:{ok:true,resumen:{estadoConfiabilidad:"COMPLETO",saldoDisponible:250000,movimientosSinAsignar:{entradas:{monto:0}}},proyeccion:{saldoLibreOperativo:200000}},fin:{ok:true,resumenExacto:{ingresos:"100000.00",gastos:"5000.00"},cobertura:{ventasTotales:2}}});
 await f.run();
 assert.match(f.root.innerHTML,/250[.,]000/);
 assert.match(f.root.innerHTML,/200[.,]000/);
 assert.match(f.root.innerHTML,/100[.,]000/);
 assert.match(f.root.innerHTML,/>2<\/strong>/);
 assert.equal(f.calls.length,2);
 assert.equal(f.calls[0].url,"/api/tesoreria/resumen");
 assert.ok(f.calls[1].url.includes("sedeId=sede"));
 assert.ok(f.calls.every(x=>x.options.cache==="no-store"));
});
test("Centro de Control conserva saldo parcial y no inventa caja operativa",async()=>{
 const f=fixture({tes:{ok:true,resumen:{estadoConfiabilidad:"PARCIAL",saldoDisponible:50000,movimientosSinAsignar:{entradas:{monto:12000}},advertencia:"Pendiente de conciliación"},proyeccion:{saldoLibreOperativo:null}},fin:new Error("sin red")});
 await f.run();
 assert.match(f.root.innerHTML,/50[.,]000/);
 assert.match(f.root.innerHTML,/12[.,]000/);
 assert.match(f.root.innerHTML,/Saldo parcial/);
 assert.match(f.root.innerHTML,/Caja operativa libre<\/span><strong>No verificable/);
 assert.match(f.root.innerHTML,/Ventas pagadas<\/span><strong>No verificable/);
});
test("Centro de Control no consulta sin sede y distingue un cero real",async()=>{
 const sin=fixture({ctx:{empresaId:"empresa"}});await sin.run();assert.equal(sin.calls.length,0);
 const f=fixture({tes:{ok:true,resumen:{estadoConfiabilidad:"COMPLETO",saldoDisponible:0},proyeccion:{saldoLibreOperativo:0}},fin:{ok:true,resumenExacto:{ingresos:"0.00",gastos:"0.00"},cobertura:{ventasTotales:0}}});await f.run();assert.match(f.root.innerHTML,/>0<\/strong>/);assert.match(f.root.innerHTML,/0,00 COP/);
});
