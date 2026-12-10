const assert=require("node:assert/strict");
const fs=require("node:fs");

let browserLibrary;

for(const name of ["playwright","@playwright/test"]){
  try{
    browserLibrary=require(name);
    if(browserLibrary.chromium)break;
  }catch{}
}

if(!browserLibrary?.chromium)
  throw Error("EXISTING_PLAYWRIGHT_NOT_AVAILABLE");

(async()=>{
  const browser=await browserLibrary.chromium.launch({
    headless:true
  });

  try{
    const context=await browser.newContext();
    const page=await context.newPage();

    await page.route("**/*",route=>
      route.fulfill({
        status:200,
        contentType:"text/html",
        body:"<!doctype html><title>GRUK Synthetic</title>"
      })
    );

    const compiled=fs.readFileSync(process.argv[2],"utf8");

    async function load(){
      await page.goto("https://gruk-synthetic.invalid/");
      await page.addScriptTag({
        content:"window.exports={};\n"+compiled
      });
    }

    await load();

    const first=await page.evaluate(async()=>{
      const Queue=window.exports.OfflineQueue;
      const q=await Queue.open("empresa-a","usuario-a");

      const operation={
        fileId:"archivo",
        digest:"a".repeat(64),
        expectedVersion:0,
        operationId:"12345678-1234-4234-8234-123456789abc"
      };

      const passed=[];

      function check(ok,name){
        if(!ok)throw Error(name);
        passed.push(name);
      }

      await q.enqueue({...operation,token:"SYNTHETIC"});
      check((await q.list()).length===1,"QUEUE_INSERT");

      await Promise.all(
        Array.from({length:32},()=>q.enqueue(operation))
      );

      check((await q.list()).length===1,"QUEUE_DEDUP_32");

      check(
        !JSON.stringify(await q.list()).includes("SYNTHETIC"),
        "SECRET_NOT_PERSISTED"
      );

      let rejected=false;
      try{
        await q.enqueue({...operation,digest:"b".repeat(64)});
      }catch{rejected=true;}

      check(rejected,"CONFLICT_REJECTED");

      const other=await Queue.open("empresa-b","usuario-a");
      check((await other.list()).length===0,"TENANT_SCOPE");

      const otherUser=await Queue.open("empresa-a","usuario-b");
      check((await otherUser.list()).length===0,"USER_SCOPE");

      other.close();
      otherUser.close();
      q.close();

      return passed;
    });

    await load();

    const second=await page.evaluate(async()=>{
      const q=await window.exports.OfflineQueue.open(
        "empresa-a","usuario-a"
      );

      const rows=await q.list();
      if(rows.length!==1)throw Error("PERSISTENCE_FAILED");

      const id=rows[0].operationId;
      let rejected=false;

      try{await q.confirm(id,999);}
      catch{rejected=true;}

      if(!rejected||(await q.list()).length!==1)
        throw Error("FALSE_ACK_ACCEPTED");

      return [
        "PAGE_RELOAD_PERSISTENCE",
        "INVALID_ACK_REJECTED"
      ];
    });

    await context.setOffline(true);

    const third=await page.evaluate(async()=>{
      const q=await window.exports.OfflineQueue.open(
        "empresa-a","usuario-a"
      );

      await q.enqueue({
        fileId:"archivo-2",
        digest:"b".repeat(64),
        expectedVersion:0,
        operationId:"22345678-1234-4234-8234-123456789abc"
      });

      if((await q.list()).length!==2)
        throw Error("OFFLINE_WRITE_FAILED");

      await q.markConflict(
        "22345678-1234-4234-8234-123456789abc"
      );

      if(!(await q.list()).some(x=>x.state==="conflict"))
        throw Error("CONFLICT_NOT_PERSISTED");

      return ["OFFLINE_WRITE","CONFLICT_PERSISTED"];
    });

    await context.setOffline(false);

    const fourth=await page.evaluate(async()=>{
      const q=await window.exports.OfflineQueue.open(
        "empresa-a","usuario-a"
      );

      await q.confirm(
        "12345678-1234-4234-8234-123456789abc",1
      );

      const rows=await q.list();

      if(rows.length!==1||rows[0].state!=="conflict")
        throw Error("ACK_OR_CONFLICT_FAILED");

      q.close();
      return ["ACK_REMOVES_ONLY_CONFIRMED"];
    });

    const passed=[...first,...second,...third,...fourth];

    assert.equal(passed.length,11);
    assert.equal(new Set(passed).size,11);

    for(const name of passed)console.log("PASS "+name);

    await context.close();
  }finally{
    await browser.close();
  }
})().catch(e=>{
  console.error(e.message);
  process.exitCode=1;
});
