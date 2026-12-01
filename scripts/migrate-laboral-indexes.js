"use strict";
const mongoose=require("mongoose");
const Empleado=require("../models/EmpleadoLaboral");
const {preflight}=require("./preflight-laboral-indexes");
async function migrate(collection){
 const report=await preflight(collection);
 if(report.invalid||report.duplicateGroups)throw new Error("Preflight blocked");
 const legacy=report.indexes.find(i=>i.name==="restaurantId_1_documento_1");
 if(legacy && (!legacy.unique||legacy.partialFilterExpression||JSON.stringify(legacy.key)!==JSON.stringify({restaurantId:1,documento:1})))throw new Error("Unexpected legacy index");
 await collection.createIndex({restaurantId:1,documento:1},{name:"laboral_restaurante_documento",unique:true,partialFilterExpression:{restaurantId:{$type:"string"}}});
 await collection.createIndex({empresaId:1,sedeId:1,documento:1},{name:"laboral_empresa_sede_documento",unique:true,partialFilterExpression:{restaurantId:null,empresaId:{$type:"objectId"},sedeId:{$type:"objectId"}}});
 const after=await collection.indexes();
 for(const name of ["laboral_restaurante_documento","laboral_empresa_sede_documento"])if(!after.some(i=>i.name===name&&i.unique&&i.partialFilterExpression))throw new Error("Replacement index not verified");
 if(legacy)await collection.dropIndex(legacy.name);
 return {migrated:true,legacyRemoved:!!legacy};
}
async function main(){
 if(!process.argv.includes("--apply")||process.env.GRUK_LABORAL_WRITES_PAUSED!=="yes")throw new Error("Explicit apply and maintenance window required");
 const uri=process.env.MONGO_URI||process.env.MONGODB_URI;
 if(!uri||!process.env.GRUK_EXPECTED_DB)throw new Error("Explicit database required");
 await mongoose.connect(uri,{autoIndex:false,autoCreate:false});
 try{
 if(mongoose.connection.name!==process.env.GRUK_EXPECTED_DB)throw new Error("Unexpected database");
 console.log(JSON.stringify(await migrate(Empleado.collection)));
 }finally{await mongoose.disconnect();}
}
if(require.main===module)main().catch(()=>{console.error("Labor index migration blocked or incomplete; inspect indexes before retry");process.exitCode=1;});
module.exports={migrate};
