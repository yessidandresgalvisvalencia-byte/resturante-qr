const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
  authorize, publishVersion
} = require(process.argv[2]);

const token = "x".repeat(64);

const session = {
  userId: "usuario-a",
  tenantId: "empresa-a",
  role: "admin",
  expiresAt: Date.now()+3600000,
  revoked: false
};

const request = {
  fileId: "archivo",
  digest: "a".repeat(64),
  expectedVersion: 0,
  operationId: "12345678-1234-4234-8234-123456789abc"
};

const resolver = (changes={}) =>
  async value => value===token
    ? {...session,...changes}
    : null;

const reject = async (promise,code) =>
  assert.rejects(promise,error=>error.code===code);

test("trusted session", async()=>{
  const p=await authorize(token,"read",resolver());
  assert.equal(p.tenantId,"empresa-a");
  assert.ok(Object.isFrozen(p));
});

test("unknown token",async()=>{
  await reject(
    authorize("z".repeat(64),"read",resolver()),
    "UNAUTHENTICATED"
  );
});

test("short token",async()=>{
  await reject(
    authorize("bad","read",resolver()),
    "UNAUTHENTICATED"
  );
});

test("expired session",async()=>{
  await reject(authorize(
    token,"read",resolver({expiresAt:Date.now()-1})
  ),"UNAUTHENTICATED");
});

test("revoked session",async()=>{
  await reject(authorize(
    token,"read",resolver({revoked:true})
  ),"UNAUTHENTICATED");
});

test("invalid role",async()=>{
  await reject(authorize(
    token,"publish",resolver({role:"superuser"})
  ),"FORBIDDEN");
});

test("prototype role rejected",async()=>{
  await reject(authorize(
    token,"publish",resolver({role:"__proto__"})
  ),"FORBIDDEN");
});

test("viewer cannot publish",async()=>{
  await reject(authorize(
    token,"publish",resolver({role:"viewer"})
  ),"FORBIDDEN");
});

test("operator cannot configure",async()=>{
  await reject(authorize(
    token,"configure",resolver({role:"operator"})
  ),"FORBIDDEN");
});

test("owner can configure",async()=>{
  const p=await authorize(
    token,"configure",resolver({role:"owner"})
  );
  assert.equal(p.role,"owner");
});

test("admin cannot configure",async()=>{
  await reject(authorize(
    token,"configure",resolver()
  ),"FORBIDDEN");
});

test("invalid tenant",async()=>{
  await reject(authorize(
    token,"read",resolver({tenantId:"../empresa"})
  ),"UNAUTHENTICATED");
});

test("publish receives trusted tenant",async()=>{
  const version=await publishVersion(
    token,request,resolver(),{
      async publish(principal,input){
        assert.equal(principal.tenantId,"empresa-a");
        assert.equal(principal.userId,"usuario-a");
        assert.equal(input.fileId,"archivo");
        assert.ok(Object.isFrozen(input));
        return 1;
      }
    }
  );
  assert.equal(version,1);
});

test("cross tenant injection rejected",async()=>{
  let called=false;
  await reject(publishVersion(
    token,{...request,tenantId:"empresa-b"},resolver(),{
      async publish(){called=true;return 1}
    }
  ),"INVALID_REQUEST");
  assert.equal(called,false);
});

test("forbidden operation never reaches backend",async()=>{
  let called=false;
  await reject(publishVersion(
    token,request,resolver({role:"viewer"}),{
      async publish(){called=true;return 1}
    }
  ),"FORBIDDEN");
  assert.equal(called,false);
});

test("resolver failure denies access",async()=>{
  await reject(authorize(
    token,"read",async()=>{throw Error("offline")}
  ),"BACKEND_UNAVAILABLE");
});

test("backend failure is controlled",async()=>{
  await reject(publishVersion(
    token,request,resolver(),{
      async publish(){throw Error("internal")}
    }
  ),"BACKEND_UNAVAILABLE");
});

test("invalid backend version rejected",async()=>{
  await reject(publishVersion(
    token,request,resolver(),{
      async publish(){return 999}
    }
  ),"BACKEND_UNAVAILABLE");
});
