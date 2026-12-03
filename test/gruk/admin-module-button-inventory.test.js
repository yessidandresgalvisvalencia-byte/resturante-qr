const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"../../public");
const modules=["centro-control","auditoria","junta-directiva","memoria","reportes","restaurante","inventario","recetas","costos","finanzas","deudas","mensajes","configuracion"];
const scripts=["admin.js","finanzas.js",...modules.filter(n=>n!=="finanzas").map(n=>"js/"+n+".js")].filter(n=>fs.existsSync(path.join(root,n))).map(n=>fs.readFileSync(path.join(root,n),"utf8")).join("\n");
for(const name of modules){
 const html=fs.readFileSync(path.join(root,"modulos",name+".html"),"utf8");
 const buttons=[...html.matchAll(/<button\b[^>]*>/gi)];
 test("Static button inventory "+name+" ("+buttons.length+")",()=>{
 for(const [tag] of buttons){
 const action=tag.match(/onclick="([^"]+)"/);
 if(!action)continue;
 const fn=action[1].match(/^\s*([\w$]+)\s*\(/);
 if(fn)assert.ok(new RegExp("\\b"+fn[1]+"\\s*(?:\\(|=)").test(scripts),name+": "+action[1]);
 }
 });
}
