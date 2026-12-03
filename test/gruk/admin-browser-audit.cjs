const {chromium}=require("playwright");
const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const root=path.resolve(__dirname,"../../public");
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage();
 const modules=["centro-control","auditoria","junta-directiva","memoria","reportes","restaurante","inventario","recetas","costos","finanzas","deudas","mensajes","configuracion"];
 const results=[];
 for(const name of modules){
 const html=fs.readFileSync(path.join(root,"modulos",name+".html"),"utf8");
 await page.setContent(html);
 const buttons=page.locator("button");
 for(let i=0;i<await buttons.count();i++){
 const button=buttons.nth(i);
 const info=await button.evaluate(el=>({label:el.textContent.trim(),action:el.getAttribute("onclick"),id:el.id,disabled:el.disabled,visible:!!el.getClientRects().length}));
 results.push({module:name,index:i,...info,status:"inventoried-not-functionally-verified"});
 }
 }
 console.log(JSON.stringify(results,null,2));
 assert.ok(results.length>=58,"Static button inventory unexpectedly decreased");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
