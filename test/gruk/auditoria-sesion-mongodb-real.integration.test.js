"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");
const Admin = require("../../models/admin");
const Personal = require("../../models/personal");
const Restaurante = require("../../models/restaurante");
const Usuario = require("../../models/usuario");
const { revocarIdentidad } = require("../../core/auth/sessionRevocation.service");
const { validarVersionSesion } = require("../../core/auth/sessionVersion.service");

const uri = process.env.TEST_MONGO_URI;
const enabled = process.env.NODE_ENV === "test" &&
  uri === "mongodb://127.0.0.1:27017/?replicaSet=rs0";

test("real MongoDB: revocation persists for all four identity models", {
  skip: !enabled, timeout: 90000
}, async () => {
  const nonce = randomUUID().replace(/-/g, "");
  const dbName = "gruk_audit_session_ci_" + nonce;
  const options = { dbName, serverSelectionTimeoutMS: 5000 };
  const cases = [
    ["ADMIN", Admin, { restaurantId: nonce, usuario: nonce, password: "fixture-only" }],
    ["PERSONAL", Personal, { restaurantId: nonce, nombre: "Fixture", cargo: "Fixture", usuario: nonce, password: "fixture-only" }],
    ["RESTAURANTE", Restaurante, { restaurantId: nonce, nombreRestaurante: "Fixture", correo: nonce + "@example.invalid", usuarioAdmin: nonce, passwordAdmin: "fixture-only" }],
    ["USUARIO", Usuario, { nombre: "Fixture", usuario: nonce, password: "fixture-only" }]
  ];
  try {
    await mongoose.connect(uri, options);
    assert.equal(mongoose.connection.name, dbName);
    for (const [identityType, Model, fields] of cases) {
      await Model.init();
      const id = new mongoose.Types.ObjectId();
      const other = await Model.create({ ...fields, restaurantId: nonce + "-other", usuario: nonce + "-other", usuarioAdmin: nonce + "-other" });
      await Model.create({ ...fields, _id: id });
      const payload = { identityType, sub: String(id), tokenVersion: 0 };
      assert.equal(await validarVersionSesion(payload), true);
      assert.equal(await revocarIdentidad({ identityType, usuarioId: id }), true);
      assert.equal(await validarVersionSesion(payload), false);
      assert.equal(await validarVersionSesion({ ...payload, tokenVersion: 1 }), true);
      const results = await Promise.all(Array.from({length: 4}, () =>
        revocarIdentidad({ identityType, usuarioId: id })));
      assert.ok(results.every(Boolean));
      assert.equal((await Model.findById(id).lean()).tokenVersion, 5);
      assert.equal((await Model.findById(other._id).lean()).tokenVersion, 0);
      assert.equal(await validarVersionSesion({ ...payload, tokenVersion: 1 }), false);
      assert.equal(await validarVersionSesion({ ...payload, tokenVersion: 5 }), true);
      const absent = new mongoose.Types.ObjectId();
      assert.equal(await revocarIdentidad({ identityType, usuarioId: absent }), false);
      assert.equal(await validarVersionSesion({ ...payload, sub: String(absent) }), false);
      assert.equal(await validarVersionSesion({ ...payload, identityType: "UNKNOWN" }), false);
      await mongoose.disconnect();
      await mongoose.connect(uri, options);
      assert.equal(await validarVersionSesion(payload), false);
      assert.equal(await validarVersionSesion({ ...payload, tokenVersion: 5 }), true);
    }
  } finally {
    try {
      if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName)
        await mongoose.connection.dropDatabase();
    } finally { await mongoose.disconnect(); }
  }
});

test("real MongoDB HTTP audit: revoked and unauthorized sessions are denied", {
  skip: !enabled, timeout: 90000
}, async () => {
  const express = require("express"), jwt = require("jsonwebtoken");
  const nonce = randomUUID().replace(/-/g, "");
  const dbName = "gruk_audit_http_ci_" + nonce;
  const secret = randomUUID() + randomUUID();
  const previous = process.env.JWT_SECRET;
  let server;
  try {
    process.env.JWT_SECRET = secret;
    await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 5000 });
    assert.equal(mongoose.connection.name, dbName);
    const admin = await Admin.create({ restaurantId: nonce, usuario: nonce, password: "fixture-only" });
    const app = express();
    app.use("/api/cerebro", require("../../routes/cerebro"));
    server = await new Promise((resolve, reject) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
      s.once("error", reject);
    });
    const url = "http://127.0.0.1:" + server.address().port + "/api/cerebro/auditoria/financiera";
    const base = { sub: String(admin._id), empresaId: String(new mongoose.Types.ObjectId()), sedeId: String(new mongoose.Types.ObjectId()), rol: "ADMIN_SEDE", identityType: "ADMIN", tokenVersion: 0 };
    const sign = (payload, key = secret) => jwt.sign(payload, key, { algorithm: "HS256" });
    async function check(token, status) {
      const response = await fetch(url, { headers: token ? { Authorization: "Bearer " + token } : {}, signal: AbortSignal.timeout(10000) });
      assert.equal(response.status, status);
      const body = await response.json();
      assert.equal(body.ok, false);
      assert.equal(body.informe, undefined);
    }
    const old = sign(base);
    await check(old, 400); // Authenticated; missing financial query parameters.
    await check(null, 401);
    await check(sign({...base, exp: 1}), 401);
    await check(sign(base, "invalid-" + secret), 401);
    const legacy = {...base}; delete legacy.identityType;
    await check(sign(legacy), 401);
    await check(sign({...base, rol: "EMPLEADO"}), 403);
    await check(sign({...base, sub: String(new mongoose.Types.ObjectId())}), 401);
    assert.equal(await revocarIdentidad({identityType: "ADMIN", usuarioId: admin._id}), true);
    await check(old, 401);
    await check(sign({...base, tokenVersion: 1}), 400);
    await check(sign({...base, tokenVersion: 1, rol: "EMPLEADO"}), 403);
  } finally {
    try {
      if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
      if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName)
        await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
      if (previous === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = previous;
    }
  }
});

test("real MongoDB HTTP audit: financial report and scoped Cerebro evidence", {skip: !enabled, timeout: 90000}, async()=>{
 const express=require("express"),jwt=require("jsonwebtoken");
 const dbName="gruk_audit_report_ci_"+randomUUID().replace(/-/g,"");
 const secret=randomUUID()+randomUUID(),previous=process.env.JWT_SECRET;
 let server, browser;
 try{
  process.env.JWT_SECRET=secret;
  await mongoose.connect(uri,{dbName,serverSelectionTimeoutMS:5000});
  assert.equal(mongoose.connection.name,dbName);
  const Venta=require("../../models/Venta"),Gasto=require("../../models/Gasto");
  const Caja=require("../../core/finanzas/models/MovimientoCaja"),Cuenta=require("../../core/finanzas/models/CuentaTesoreria");
  const oid=()=>new mongoose.Types.ObjectId();
  const empresaId=oid(),sedeId=oid(),cuentaId=oid(),otra=oid(),otraSede=oid(),otraCuenta=oid(),ventaId=oid(),fecha=new Date("2026-11-15T12:00:00Z");
  const admin=await Admin.create({restaurantId:randomUUID(),usuario:randomUUID(),password:"fixture-only"});
  await Promise.all([Venta,Gasto,Caja,Cuenta].map(m=>m.init()));
  const segundaCuenta=oid(),cuentaOtraSede=oid();
  const datosCuenta={moneda:"COP",estado:"activa",tipo:"EFECTIVO",saldoInicial:0,saldoInicialAt:new Date("2026-11-01T00:00:00Z"),deletedAt:null};
  await Cuenta.collection.insertMany([{...datosCuenta,_id:cuentaId,empresaId,sedeId,nombre:"Caja principal"},{...datosCuenta,_id:segundaCuenta,empresaId,sedeId,nombre:"Banco del negocio",tipo:"BANCO"},{...datosCuenta,_id:otraCuenta,empresaId:otra,sedeId:otraSede,nombre:"Cuenta ajena"},{...datosCuenta,_id:cuentaOtraSede,empresaId,sedeId:otraSede,nombre:"Otra sede"}]);
  await Venta.collection.insertMany([{_id:ventaId,empresaId,sedeId,fecha,estado:"pagada",total:1500.01,origen:"restaurante",origenId:oid()},{empresaId:otra,sedeId:otraSede,fecha,estado:"pagada",total:99999,origen:"restaurante",origenId:oid()},{empresaId,sedeId:otraSede,fecha,estado:"pagada",total:88888,origen:"restaurante",origenId:oid()}]);
  await Gasto.collection.insertOne({empresaId,sedeId,fecha,estado:"registrado",estadoPago:"pagado",monto:200.01});
  await Caja.collection.insertOne({empresaId,sedeId,cuentaTesoreriaId:cuentaId,moneda:"COP",direccion:"ENTRADA",monto:1500.01,tipoAsiento:"CONFIRMACION",estadoAsignacionCuenta:"ASIGNADA",deletedAt:null,confirmadoAt:fecha,origenTipo:"VENTA",origenId:ventaId,claveIdempotencia:randomUUID()});
  const app=express();app.use("/api/cerebro",require("../../routes/cerebro"));
  app.use("/api/tesoreria",require("../../routes/tesoreria"));
  const fs=require("node:fs"),path=require("node:path");
  const root=path.resolve(__dirname,"../..");
  app.get("/audit-fixture",(_req,res)=>res.type("html").send("<!doctype html><html><body>"+fs.readFileSync(path.join(root,"public/modulos/auditoria.html"),"utf8")+"<script src=\"/audit-ui.js\"></script><script>window.grukFetch=(url)=>fetch(url,{headers:{Authorization:\"Bearer \"+localStorage.getItem(\"grukAuthToken\")}});inicializarAuditoriaFinancieraGRUK();</script></body></html>"));
  app.get("/audit-ui.js",(_req,res)=>res.sendFile(path.join(root,"public/js/auditoria.js")));
  server=await new Promise((resolve,reject)=>{const s=app.listen(0,"127.0.0.1",()=>resolve(s));s.once("error",reject);});
  const url="http://127.0.0.1:"+server.address().port+"/api/cerebro/auditoria/financiera";
  const token=jwt.sign({sub:String(admin._id),empresaId:String(empresaId),sedeId:String(sedeId),rol:"ADMIN_SEDE",identityType:"ADMIN",tokenVersion:0},secret,{algorithm:"HS256"});
  const query=id=>new URLSearchParams({cuentaId:String(id),desde:"2026-11-01T00:00:00Z",hasta:"2026-12-01T00:00:00Z",intencion:"RIESGOS"});
  const request=id=>fetch(url+"?"+query(id),{headers:{Authorization:"Bearer "+token},signal:AbortSignal.timeout(30000)});
  const response=await request(cuentaId);assert.equal(response.status,200);assert.equal(response.headers.get("cache-control"),"no-store");
  const body=await response.json();assert.equal(body.ok,true);
  const {informe,evidenciaCerebro,interpretacion}=body;
  assert.equal(informe.scope.empresaId,String(empresaId));assert.equal(informe.scope.sedeId,String(sedeId));assert.equal(informe.scope.cuentaId,String(cuentaId));
  assert.deepEqual(informe.controles.find(x=>x.control==="AF-C009").evidencia.totalesCentavos,{"Venta:PAGADO_DECLARADO":"150001","Gasto:PAGADO_DECLARADO":"20001"});
  assert.equal(informe.controles.find(x=>x.control==="AF-C001").estado,"NO_EVALUABLE");
  assert.notEqual(informe.estado,"CONTROLES_SATISFACTORIOS");
  assert.equal(evidenciaCerebro.estado,"EVIDENCIA_LIMITADA");assert.equal(evidenciaCerebro.permiteEscritura,false);
  assert.equal(evidenciaCerebro.opinion,"NO_EMITIDA");assert.equal(interpretacion.accionesFinancierasEjecutadas,0);
  const denied=await request(otraCuenta);assert.equal(denied.status,404);assert.equal((await denied.json()).informe,undefined);
  assert.equal(await Venta.countDocuments(),3);assert.equal(await Caja.countDocuments(),1);
  if(process.env.AUDIT_BROWSER_REQUIRED==="1"){
   const {chromium}=require("playwright");
   browser=await chromium.launch({headless:true});
   const page=await browser.newPage();
   const origin=new URL(url).origin;
   await page.addInitScript(value=>localStorage.setItem("grukAuthToken",value),token);
   await page.goto(origin+"/audit-fixture");
   const form=page.locator("#auditoriaFinancieraForm"),out=page.locator("#auditoriaFinancieraResultado");
   const general=page.locator("#auditoriaGeneral");
   await page.waitForFunction(()=>!document.querySelector("#auditoriaGeneral").disabled);
   await general.click();
   await out.getByText(/Revisamos 2 de 2 cuentas de dinero/).waitFor();
   await out.getByRole("heading",{name:"Caja principal",exact:true}).waitFor();
   await out.getByRole("heading",{name:"Banco del negocio",exact:true}).waitFor();
   assert.doesNotMatch(await out.textContent(),/Cuenta ajena|Otra sede|9999900|8888800/);
   await page.getByText("Quiero revisar una cuenta o unas fechas específicas",{exact:true}).click();
   const selector=form.locator('[name="cuentaId"]');
   assert.deepEqual(await selector.locator("option").evaluateAll(xs=>xs.map(x=>x.value).filter(Boolean).sort()),[String(cuentaId),String(segundaCuenta)].sort());
   await selector.selectOption(String(cuentaId));
   await form.locator('[name="desde"]').fill("2026-11-01");
   await form.locator('[name="hasta"]').fill("2026-11-30");
   const submit=()=>form.locator("button").click();
   await submit();
   await out.getByText(/Revisamos 1 de 1 cuentas de dinero/).waitFor();
   assert.match(await out.textContent(),/Falta información para comprobarlo/);
   assert.match(await out.textContent(),/150001/);
   assert.doesNotMatch(await out.textContent(),/9999900|8888800/);
   // The old foreign-account HTTP rejection above remains mandatory. The new UI also excludes foreign accounts.
   await revocarIdentidad({identityType:"ADMIN",usuarioId:admin._id});
   await submit();
   await out.getByText("No pudimos revisar Caja principal.",{exact:false}).waitFor();
   assert.equal(await out.locator("details").count(),0);
   console.log("AUDIT_BROWSER_REAL_PASS");
  }

 }finally{
  try{if(browser)await browser.close();if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
   if(mongoose.connection.readyState===1&&mongoose.connection.name===dbName)await mongoose.connection.dropDatabase();
  }finally{await mongoose.disconnect();if(previous===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=previous;}
 }
});

test("real Socket.IO and MongoDB: audit delivery, acknowledgement, isolation and revocation", {skip: !enabled, timeout: 90000}, async()=>{
 const http=require("node:http"),jwt=require("jsonwebtoken"),{Server}=require("socket.io");
 const {io:client}=require("socket.io-client");
 const {createSocketAuthMiddleware}=require("../../core/auth/socketAuth.middleware");
 const {entregarAlertasAuditoria}=require("../../core/finanzas/auditoriaSocket.service");
 const {crearControlEmisiones}=require("../../core/finanzas/auditoriaAlertas.service");
 const dbName="gruk_audit_socket_ci_"+randomUUID().replace(/-/g,"");
 const previous=process.env.JWT_SECRET,secret=randomUUID()+randomUUID();
 const clients=[];let io,server;
 try{
  process.env.JWT_SECRET=secret;
  await mongoose.connect(uri,{dbName,serverSelectionTimeoutMS:5000});
  assert.equal(mongoose.connection.name,dbName);
  server=http.createServer();io=new Server(server);
  io.use(createSocketAuthMiddleware());
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  const url="http://127.0.0.1:"+server.address().port;
  const oid=()=>String(new mongoose.Types.ObjectId());
  const empresaId=oid(),sedeId=oid(),otra=oid(),otraSede=oid();
  async function identity(overrides={}){
   const nonce=randomUUID();
   const admin=await Admin.create({restaurantId:nonce,usuario:nonce,password:"fixture-only"});
   const claims={sub:String(admin._id),empresaId,sedeId,rol:"ADMIN_SEDE",identityType:"ADMIN",tokenVersion:0,...overrides};
   return {admin,claims};
  }
  const sign=(claims)=>jwt.sign(claims,secret,{algorithm:"HS256"});
  async function connect(token,expectSuccess=true){
   const socket=client(url,{auth:{token},transports:["websocket"],forceNew:true,reconnection:false,autoConnect:false,timeout:5000});
   clients.push(socket);
   const events=[];
   socket.on("gruk:auditoria:alerta",(a,ack)=>{events.push(a);if(typeof ack==="function")ack({clave:a.clave,recibida:true});});
   await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error("socket connection timeout")),6000);
    socket.once("connect",()=>{clearTimeout(timer);expectSuccess?resolve():reject(Error("unexpected authorized connection"));});
    socket.once("connect_error",e=>{clearTimeout(timer);expectSuccess?reject(e):resolve();});
    socket.connect();
   });
   return {socket,events};
  }
  const a=await identity(),owner=await identity({rol:"DUEÑO"}),b=await identity({empresaId:otra}),c=await identity({sedeId:otraSede}),employee=await identity({rol:"EMPLEADO"});
  const A=await connect(sign(a.claims)),O=await connect(sign(owner.claims)),B=await connect(sign(b.claims)),C=await connect(sign(c.claims)),E=await connect(sign(employee.claims));
  await connect("invalid",false);
  const alert={empresaId,sedeId,clave:"fixture-alert-1",control:"AF-C003",tipo:"HALLAZGO_FINANCIERO",prioridad:"ALTA",codigo:"DUPLICADO",evidencia:{privado:123}};
  const expected={clave:alert.clave,control:alert.control,tipo:alert.tipo,prioridad:alert.prioridad,codigo:alert.codigo};
  const filter=crearControlEmisiones();
  const first=await entregarAlertasAuditoria(io,filter.pendientes([alert,alert]));
  assert.equal(first.entregas,2);assert.deepEqual(first.clavesConfirmadas,[alert.clave]);
  assert.deepEqual(A.events,[expected]);assert.deepEqual(O.events,[expected]);
  for(const excluded of [B,C,E])assert.deepEqual(excluded.events,[]);
  filter.registrar(first.clavesConfirmadas);assert.deepEqual(filter.pendientes([alert]),[]);
  const restricted={...alert,clave:"owner-only",soloDueno:true};
  const second=await entregarAlertasAuditoria(io,[restricted]);assert.equal(second.entregas,1);assert.equal(O.events.length,2);assert.equal(A.events.length,1);
  assert.equal(await revocarIdentidad({identityType:"ADMIN",usuarioId:a.admin._id}),true);
  const third=await entregarAlertasAuditoria(io,[{...alert,clave:"after-revoke"}]);assert.equal(third.entregas,1);assert.equal(A.events.length,1);assert.equal(O.events.length,3);
  A.socket.disconnect();
  await connect(sign(a.claims),false);
  const renewed=await connect(sign({...a.claims,tokenVersion:1}));
  const fourth=await entregarAlertasAuditoria(io,[{...alert,clave:"renewed"}]);assert.equal(fourth.entregas,2);assert.equal(renewed.events.length,1);
  for(const excluded of [B,C,E])assert.deepEqual(excluded.events,[]);
  console.log("AUDIT_SOCKET_REAL_PASS");
 }finally{
  try{
   for(const s of clients)s.disconnect();
   if(io)await new Promise(resolve=>io.close(resolve));
   else if(server?.listening)await new Promise(resolve=>server.close(resolve));
   if(mongoose.connection.readyState===1&&mongoose.connection.name===dbName)await mongoose.connection.dropDatabase();
  }finally{await mongoose.disconnect();if(previous===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=previous;}
 }
});
