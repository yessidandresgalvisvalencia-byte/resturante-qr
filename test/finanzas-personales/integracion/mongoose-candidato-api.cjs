"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),path=require("node:path");
if(process.env.NODE_ENV!=="test"||process.env.FP_MONGOOSE_CANDIDATO_PRUEBA!=="SOLO_COPIA_PERSONAL")throw Error("Opt-in de candidato aislado requerido");
const modulo=process.env.FP_MONGOOSE_CANDIDATO_MODULO;if(!modulo||!path.isAbsolute(modulo))throw Error("Módulo aislado absoluto requerido");
const m=require(modulo);assert.equal(m.version,"9.13.5");
test("documento sintético conserva centavos y rechaza datos inválidos sin conectar DB",async()=>{const s=new m.Schema({usuarioId:{type:String,required:true},minor:{type:String,required:true,match:/^[0-9]+$/}}),D=m.model("EnsayoMongooseR431",s),d=new D({usuarioId:"sintetico",minor:"900719925474099300"});await d.validate();assert.equal(d.toObject().minor,"900719925474099300");await assert.rejects(new D({minor:"1.1"}).validate());assert.equal(m.connection.readyState,0);});
test("opciones sintéticas no heredan claves de prototipo",()=>{const q=new m.Query();q.setOptions(JSON.parse('{"__proto__":{"schemaLevelProjections":false}}'));assert.notEqual(q.options.schemaLevelProjections,false);const a=new m.Aggregate();a.option(JSON.parse('{"__proto__":{"middleware":false}}'));assert.notEqual(a.options.middleware,false);assert.equal(m.connection.readyState,0);});
