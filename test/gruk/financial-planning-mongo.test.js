const test=require("node:test");
const assert=require("node:assert/strict");
const mongoose=require("mongoose");
require("../../routes/finanzas");
const Model=mongoose.model("PlanificacionFinanciera");
const uri=process.env.GRUK_TEST_MONGO_URI || process.env.MONGO_TEST_URI;

test("Planning snapshots persist with unique tenant scope and optimistic revisions",{skip:!uri},async()=>{
 const dbName="gruk_planning_test_"+process.pid+"_"+Date.now();
 await mongoose.connect(uri,{dbName});
 try {
 await Model.init();
 const scope={empresaId:new mongoose.Types.ObjectId(),sedeId:new mongoose.Types.ObjectId(),dominio:"presupuestos"};
 await Model.create({...scope,datos:'[{"ventas":100,"utilidad":20}]',revision:1,actualizadoPor:"test"});
 assert.equal(JSON.parse((await Model.findOne(scope).lean()).datos)[0].ventas,100);
 assert.equal(await Model.findOne({...scope,empresaId:new mongoose.Types.ObjectId()}),null);
 const results=await Promise.all([2,3].map(n=>Model.findOneAndUpdate({...scope,revision:1},{$set:{datos:JSON.stringify([{ventas:n}])},$inc:{revision:1}},{new:true})));
 assert.equal(results.filter(Boolean).length,1);
 assert.equal((await Model.findOne(scope)).revision,2);
 } finally {await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});
