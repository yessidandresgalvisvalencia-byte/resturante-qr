"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {migrate}=require("../../scripts/migrate-laboral-indexes");
function fixture({invalid=0,fail=false}={}){
 const calls=[],indexes=[{name:"restaurantId_1_documento_1",key:{restaurantId:1,documento:1},unique:true}];
 return {calls,collection:{
 indexes:async()=>indexes.slice(),
 countDocuments:async()=>invalid,
 aggregate:()=>({toArray:async()=>[]}),
 createIndex:async(key,opts)=>{calls.push(opts.name);if(fail&&opts.name==="laboral_empresa_sede_documento")throw Error("index failure");indexes.push({key,...opts});},
 dropIndex:async(name)=>{calls.push("drop:"+name);indexes.splice(indexes.findIndex(i=>i.name===name),1);}
 }};
}
test("invalid data blocks all index writes",async()=>{const f=fixture({invalid:1});await assert.rejects(migrate(f.collection));assert.deepEqual(f.calls,[]);});
test("failed replacement preserves legacy index",async()=>{const f=fixture({fail:true});await assert.rejects(migrate(f.collection));assert.equal(f.calls.some(x=>x.startsWith("drop:")),false);});
test("legacy removed only after both replacements",async()=>{const f=fixture();await migrate(f.collection);assert.deepEqual(f.calls,["laboral_restaurante_documento","laboral_empresa_sede_documento","drop:restaurantId_1_documento_1"]);});
