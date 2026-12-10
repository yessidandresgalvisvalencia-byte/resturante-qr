const fs=require("node:fs");
const assert=require("node:assert/strict");
const {chromium}=require("playwright");

(async()=>{
  const browser=await chromium.launch({
    headless:true
  });

  try{
    const page=await browser.newPage();

    await page.setContent(
      '<main id="cloud"></main>'
    );

    await page.addScriptTag({
      content:"window.exports={};\n"+
        fs.readFileSync(process.argv[2],"utf8")
    });

    const results=await page.evaluate(()=>{
      const {renderCloudDashboard,validateSnapshot}=
        window.exports;

      const root=document.getElementById("cloud");
      const passed=[];

      function check(ok,name){
        if(!ok)throw Error(name);
        passed.push(name);
      }

      const fixture={
        environment:"synthetic",
        observedAt:"2026-01-02T00:00:00Z",
        usedBytes:1048576,
        quotaBytes:2097152,
        healthy:true,
        lastVerifiedBackup:"2026-01-01T00:00:00Z",
        independentCustody:false,
        bytesPerSecond:23000000
      };

      renderCloudDashboard(root,fixture);

      check(
        root.querySelectorAll("article").length===8,
        "PANEL_RENDER"
      );

      check(root.textContent.includes("50.0 %"),
        "CAPACITY_CALCULATION");

      check(root.textContent.includes("Entorno de pruebas"),
        "SYNTHETIC_LABEL");

      check(root.textContent.includes("No acreditada"),
        "CUSTODY_NOT_FAKED");

      function rejects(value){
        try{validateSnapshot(value);return false;}
        catch{return true;}
      }

      check(rejects({...fixture,usedBytes:-1}),
        "NEGATIVE_CAPACITY_REJECTED");

      check(rejects({...fixture,quotaBytes:0}),
        "ZERO_QUOTA_REJECTED");

      check(rejects({...fixture,bytesPerSecond:Infinity}),
        "INVALID_PERFORMANCE_REJECTED");

      check(rejects({...fixture,environment:"production"}),
        "UNVERIFIED_BACKUP_REJECTED");

      renderCloudDashboard(root,{
        ...fixture,usedBytes:3000000
      });

      check(root.textContent.includes("supera la cuota"),
        "OVER_QUOTA_ALERT");

      renderCloudDashboard(root,{
        ...fixture,
        usedBytes:null,quotaBytes:null,
        lastVerifiedBackup:null,healthy:null
      });

      check(root.textContent.includes("Sin datos") &&
        root.textContent.includes("Sin registro"),
        "UNKNOWN_DATA_NOT_FABRICATED");

      renderCloudDashboard(root,{
        ...fixture,observedAt:"<img src=x onerror=alert(1)>"
      });

      check(!root.querySelector("img") &&
        root.textContent.includes("no disponible"),
        "UNTRUSTED_CONTENT_REJECTED");

      renderCloudDashboard(root,null);

      check(root.querySelectorAll("article").length===0,
        "INVALID_SNAPSHOT_FAIL_CLOSED");

      return passed;
    });

    assert.equal(results.length,12);
    assert.equal(new Set(results).size,12);
    results.forEach(x=>console.log("PASS "+x));
  }finally{
    await browser.close();
  }
})().catch(e=>{
  console.error(e.message);
  process.exitCode=1;
});
