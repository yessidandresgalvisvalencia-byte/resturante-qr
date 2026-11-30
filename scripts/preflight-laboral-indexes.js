"use strict";
const mongoose=require("mongoose");
const Empleado=require("../models/EmpleadoLaboral");
async function preflight(collection){
 const indexes=await collection.indexes();
 const invalid=await collection.countDocuments({restaurantId:null,$nor:[{empresaId:{$type:"objectId"},sedeId:{$type:"objectId"},documento:{$type:"string"}}]});
 const duplicates=await collection.aggregate([{$match:{restaurantId:null}},{$group:{_id:{empresaId:"$empresaId",sedeId:"$sedeId",documento:"$documento"},n:{$sum:1}}},{$match:{n:{$gt:1}}},{$count:"groups"}]).toArray();
 return {indexes,invalid,duplicateGroups:duplicates[0]?.groups||0,readOnly:true};
}
async function main(){
 const uri=process.env.MONGO_URI||process.env.MONGODB_URI;
 if(!uri||!process.env.GRUK_EXPECTED_DB)throw new Error("Explicit database configuration required");
 await mongoose.connect(uri,{autoIndex:false,autoCreate:false});
 try{
 if(mongoose.connection.name!==process.env.GRUK_EXPECTED_DB)throw new Error("Unexpected database");
 const report=await preflight(Empleado.collection);
 console.log(JSON.stringify(report,null,2));
 if(report.invalid||report.duplicateGroups)process.exitCode=1;
 }finally{await mongoose.disconnect();}
}
if(require.main===module)main().catch(()=>{console.error("Labor index preflight failed");process.exitCode=1;});
module.exports={preflight};
