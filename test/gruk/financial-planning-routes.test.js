const test=require("node:test");
const assert=require("node:assert/strict");
const router=require("../../routes/finanzas");
const mongoose=require("mongoose");
const Sede=require("../../models/sede");
const Model=mongoose.model("PlanificacionFinanciera");
const routes=router.stack.filter(x=>x.route?.path.startsWith("/planificacion/"));
function response(){return {statusCode:200,status(n){this.statusCode=n;return this},json(body){this.body=body;return this}}}
const sedeId="507f1f77bcf86cd799439011";
const empresaId="507f1f77bcf86cd799439012";
test("Exactly one GET and PUT planning route",()=>{assert.equal(routes.length,2);assert.equal(routes.filter(x=>x.route.methods.get).length,1);assert.equal(routes.filter(x=>x.route.methods.put).length,1)});
test("Planning rejects foreign scope, unsafe fields and stale revisions",async t=>{
 const route=routes.find(x=>x.route.methods.put).route.stack;
 const scope=route.at(-2).handle, put=route.at(-1).handle;
 const req={params:{sedeId,dominio:"configuracion"},auth:{empresaId,rol:"ADMIN_SEDE",sedeId,usuarioId:"tester"}};
 const fail=e=>{if(e)throw e};
 t.mock.method(Sede,"exists",async()=>null);
 let res=response();await scope(req,res,fail);assert.equal(res.statusCode,403);
 Sede.exists.mock.mockImplementation(async()=>({_id:sedeId}));
 res=response();let authorized=false;await scope(req,res,e=>{fail(e);authorized=true});assert.equal(authorized,true);
 req.body={revision:0,datos:[JSON.parse('{"__proto__":1}')]};
 res=response();await put(req,res,fail);assert.equal(res.statusCode,400);
 t.mock.method(Model,"init",async()=>{});
 t.mock.method(Model,"findOneAndUpdate",async()=>null);
 req.body={revision:2,datos:[{margen:0.1}]};
 res=response();await put(req,res,fail);assert.equal(res.statusCode,409);
 Model.findOneAndUpdate.mock.mockImplementation(async()=>({revision:3}));
 res=response();await put(req,res,fail);assert.equal(res.body.revision,3);
});
