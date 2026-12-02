"use strict";
const mongoose=require("mongoose");
const assert=require("node:assert/strict");
const {migrate}=require("./migrate-laboral-indexes");
async function main(){
 await mongoose.connect("mongodb://127.0.0.1:27017/gruk_labor_ci",{autoIndex:false,autoCreate:false,serverSelectionTimeoutMS:30000});
 try{
 const c=mongoose.connection.db.collection("labor_ci_"+process.pid);
 const id=()=>new mongoose.Types.ObjectId();
 const empresaId=id(),sedeId=id(),other=id();
 await c.createIndex({restaurantId:1,documento:1},{unique:true});
 await c.insertOne({restaurantId:"legacy",documento:"123"});
 await migrate(c);
 await migrate(c);
 await c.insertOne({restaurantId:null,empresaId,sedeId,documento:"123"});
 await c.insertOne({restaurantId:null,empresaId,sedeId:other,documento:"123"});
 await assert.rejects(c.insertOne({restaurantId:null,empresaId,sedeId,documento:"123"}),{code:11000});
 await assert.rejects(c.insertOne({restaurantId:"legacy",documento:"123"}),{code:11000});
 assert.equal(await c.countDocuments(),3);
 console.log("Labor migration and uniqueness verified");
 }finally{await mongoose.disconnect();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
