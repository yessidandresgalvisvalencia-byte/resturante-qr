const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const {chromium}=require("playwright");

const root=path.resolve(__dirname,"../../..");

const html=fs.readFileSync(
 path.join(root,"public/admin.html"),"utf8"
);

const admin=fs.readFileSync(
 path.join(root,"public/admin.js"),"utf8"
);

const dashboard=fs.readFileSync(
 path.join(root,"public/gruk-cloud-dashboard.js"),"utf8"
);

const css=fs.readFileSync(
 path.join(root,"public/gruk-cloud-dashboard.css"),"utf8"
);

const marker="function grukCloudAdminAuthorized()";

assert.equal(admin.split(marker).length,2);

const handler=admin.slice(admin.indexOf(marker));

assert.ok(admin.includes("grukCloudEnableMenu();"));

const menu=html.match(
 /<button id="grukCloudMenuButton"[\s\S]*?<\/button>/
);

assert.ok(menu);

(async()=>{
 const browser=await chromium.launch({headless:true});

 try{
  const page=await browser.newPage();

  await page.route("**/*",route=>{
   const url=new URL(route.request().url());

   if(url.origin!=="https://gruk-test.invalid"){
    return route.abort();
   }

   if(url.pathname==="/gruk-cloud-dashboard.js"){
    return route.fulfill({
     contentType:"text/javascript",
     body:dashboard
    });
   }

   return route.fulfill({
    contentType:"text/html",
    body:"<!doctype html>"+menu[0]+
      "<main id='contenidoPrincipalGRUK'></main>"
   });
  });

  await page.goto("https://gruk-test.invalid/");
  await page.addStyleTag({content:css});

  await page.addScriptTag({
   content:
    "let adminReadyGRUK=false;"+
    "let contextoEmpresaGRUK=null;\n"+
    handler
  });

  const passed=await page.evaluate(async()=>{
   const results=[];
   const button=document.getElementById(
    "grukCloudMenuButton"
   );
   const root=document.getElementById(
    "contenidoPrincipalGRUK"
   );

   function check(ok,name){
    if(!ok)throw Error(name);
    results.push(name);
   }

   grukCloudEnableMenu();

   check(button.hidden,"ADMIN_MENU_WITHOUT_SESSION");

   await abrirGrukCloudAdmin();

   check(root.children.length===0,
    "ADMIN_UNAUTHENTICATED_BLOCKED");

   adminReadyGRUK=true;

   contextoEmpresaGRUK={
    empresaId:"empresa-a",
    sedeId:"sede-a",
    rol:"DUEÑO"
   };

   grukCloudEnableMenu();

   check(!button.hidden,"ADMIN_OWNER_MENU");

   await abrirGrukCloudAdmin();

   check(root.querySelector(".gruk-cloud-panel"),
    "ADMIN_PANEL_MOUNTED");

   check(root.textContent.includes(
    "Información operativa no disponible"
   ),"ADMIN_UNKNOWN_DATA");

   check(root.textContent.includes(
    "infraestructura operativa no habilitada"
   ),"ADMIN_DISABLED_NOTICE");

   check(!contextoEmpresaGRUK.restaurantId,
    "ADMIN_NON_RESTAURANT");

   check(
    getComputedStyle(
     root.querySelector(".gruk-cloud-panel")
    ).borderRadius==="14px",
    "ADMIN_SCOPED_CSS"
   );

   root.replaceChildren();

   contextoEmpresaGRUK.rol="EMPLEADO";

   grukCloudEnableMenu();

   check(button.hidden,"ADMIN_EMPLOYEE_MENU_BLOCKED");

   await abrirGrukCloudAdmin();

   check(root.children.length===0,
    "ADMIN_EMPLOYEE_ACCESS_BLOCKED");

   contextoEmpresaGRUK.rol="ADMIN_SEDE";

   delete contextoEmpresaGRUK.sedeId;

   await abrirGrukCloudAdmin();

   check(root.children.length===0,
    "ADMIN_MISSING_SITE_BLOCKED");

   contextoEmpresaGRUK.sedeId="sede-a";

   await abrirGrukCloudAdmin();

   check(root.children.length>0,
    "ADMIN_SITE_ROLE");

   root.replaceChildren();
   adminReadyGRUK=false;

   await abrirGrukCloudAdmin();

   check(root.children.length===0,
    "ADMIN_INVALIDATED_SESSION_BLOCKED");

   return results;
  });

  assert.equal(passed.length,13);
  assert.equal(new Set(passed).size,13);

  for(const name of passed){
   console.log("PASS "+name);
  }

  console.log("GRUK_ADMIN_CLOUD_13_OK");

 }finally{
  await browser.close();
 }
})().catch(e=>{
 console.error(e.message);
 process.exitCode=1;
});
