"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const router=require("../../routes/inventario");
const Sede=require("../../models/sede");
const Inventario=require("../../models/Inventario");
const empresaId="111111111111111111111111",sedeId="222222222222222222222222",other="333333333333333333333333";
const auth={empresaId,sedeId,usuarioId:other,rol:"DUEÑO"};
function handler(method,path){
 const layer=router.stack.find(x=>x.route?.methods[method] && JSON.stringify(x.route.path)===JSON.stringify(path));
 return layer.route.stack.at(-1).handle;
}
async function invoke(fn,req){
 let status=200,body;
 await fn(req,{status(n){status=n;return this},json(x){body=x;return this}});
 return {status,body};
}
test("enterprise inventory handlers enforce tenant and site boundaries",async()=>{
 const originals={site:Sede.findOne,find:Inventario.find,save:Inventario.prototype.save,update:Inventario.findOneAndUpdate};
 let saved,query,update,siteAllowed=true;
 Sede.findOne=q=>({select:()=>({lean:async()=>siteAllowed&&q.empresaId===empresaId&&q._id===sedeId&&q.restauranteId===null?{_id:sedeId}:null})});
 Inventario.prototype.save=async function(){saved=this.toObject();return this};
 Inventario.find=q=>{query=q;return {select:()=>({lean:async()=>[]})}};
 Inventario.findOneAndUpdate=async q=>{update=q;return null};
 try{
 const post=handler("post","/");
 const body={nombre:"Producto",categoria:"General",cantidad:2};
 assert.equal((await invoke(post,{auth,body:{...body,empresaId:other}})).status,403);
 assert.equal((await invoke(post,{auth,body:{...body,sedeId:other}})).status,403);
 assert.equal((await invoke(post,{auth,body})).status,200);
 assert.equal(String(saved.empresaId),empresaId);
 assert.equal(String(saved.sedeId),sedeId);
 assert.equal(saved.restaurantId,null);
 const get=handler("get",["/","/:restaurantId"]);
 assert.equal((await invoke(get,{auth,params:{},query:{}})).status,200);
 assert.deepEqual(query,{empresaId,sedeId,restaurantId:null,anulado:false});
 siteAllowed=false;
 assert.equal((await invoke(get,{auth,params:{},query:{}})).status,403);
 assert.equal((await invoke(post,{auth,body})).status,403);
 const put=handler("put","/anular/:id");
 assert.equal((await invoke(put,{auth,params:{id:other},body:{motivo:"Prueba"}})).status,404);
 assert.equal(update.empresaId,empresaId);
 assert.deepEqual(update.$or[1],{restaurantId:null,sedeId});
 }finally{Sede.findOne=originals.site;Inventario.find=originals.find;Inventario.prototype.save=originals.save;Inventario.findOneAndUpdate=originals.update}
});
