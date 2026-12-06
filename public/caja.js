"use strict";
const $c=id=>document.getElementById(id);
let contextoCaja=null,tokenCaja=null,cuentasCaja=[],pendiente=null,ultimoPagoCaja=null,ocupado=false,clavePendiente=null;
const vigente=()=>contextoCaja&&tokenCaja===localStorage.getItem("grukAuthToken");
const moneda=v=>Number(v).toLocaleString("es-CO",{style:"currency",currency:"COP",minimumFractionDigits:2});
const estado=t=>$c("resultadoCaja").textContent=t;
const api=async(url,options={})=>{const r=await grukFetch(url,{cache:"no-store",...options});const d=await r.json();if(!r.ok||!d.ok){const e=Error(d.error||"No pudimos consultar GRUK");e.status=r.status;throw e;}return d;};
function par(root,txt){const p=document.createElement("p");p.textContent=txt;root.appendChild(p);return p;}
function instalarPagoMixto(){
 if(!contextoCaja?.pagosMixtosHabilitados)return;
 const selector=$c("metodoPagoCaja");
 if(![...selector.options].some(o=>o.value==="mixto"))selector.add(new Option("Pago mixto","mixto"));
 const panel=document.createElement("section");panel.id="componentesCaja";panel.hidden=true;
 const titulo=document.createElement("h4");titulo.textContent="Distribución del pago";panel.appendChild(titulo);
 const filas=document.createElement("div");filas.id="filasMixtasCaja";panel.appendChild(filas);
 const agregar=document.createElement("button");agregar.type="button";agregar.textContent="Agregar método de pago";agregar.addEventListener("click",()=>{if(vigente()&&!pendiente&&!ocupado&&filas.children.length<20)agregarComponenteCaja();});panel.appendChild(agregar);
 const info=par(panel,"");info.id="totalMixtoCaja";info.setAttribute("role","status");
 $c("estadoCuentaCaja").after(panel);
 agregarComponenteCaja();agregarComponenteCaja();
 $c("totalCaja").addEventListener("input",actualizarTotalMixtoCaja);
}
function agregarComponenteCaja(){
 const filas=$c("filasMixtasCaja"),fila=document.createElement("div");fila.className="card";
 const metodo=document.createElement("select");metodo.dataset.campo="metodo";metodo.setAttribute("aria-label","Método del componente");
 for(const o of $c("metodoPagoCaja").options)if(o.value!=="mixto")metodo.add(new Option(o.text,o.value));
 const monto=document.createElement("input");monto.dataset.campo="monto";monto.inputMode="decimal";monto.placeholder="Importe recibido";monto.setAttribute("aria-label","Importe del componente");
 const cuenta=document.createElement("select");cuenta.dataset.campo="cuenta";cuenta.setAttribute("aria-label","Cuenta del componente");
 const cuentas=()=>{const disponibles=cuentasCaja.filter(x=>x.metodosPagoAsociados?.includes(metodo.value));cuenta.replaceChildren(new Option(disponibles.length?"Elige cuenta":"Sin cuenta configurada",""));for(const a of disponibles)cuenta.add(new Option(a.nombre,a._id));if(disponibles.length===1)cuenta.value=disponibles[0]._id;};
 metodo.addEventListener("change",cuentas);monto.addEventListener("input",actualizarTotalMixtoCaja);
 const quitar=document.createElement("button");quitar.type="button";quitar.textContent="Quitar componente";quitar.addEventListener("click",()=>{if(!pendiente&&!ocupado&&filas.children.length>2){fila.remove();actualizarTotalMixtoCaja();}});
 fila.append(metodo,monto,cuenta,quitar);filas.appendChild(fila);cuentas();actualizarTotalMixtoCaja();
}
function centavosCaja(valor){
 if(typeof valor!=="string"||valor.length>20||!/^\d+(\.\d{1,2})?$/.test(valor))throw Error("Ingresa un importe válido");
 const [a,b=""]=valor.split(".");return BigInt(a)*100n+BigInt((b+"00").slice(0,2));
}
function componentesCaja(){
 const filas=[...$c("filasMixtasCaja").children];
 return filas.map(f=>{const metodo=f.querySelector('[data-campo="metodo"]').value,monto=f.querySelector('[data-campo="monto"]').value,cuenta=f.querySelector('[data-campo="cuenta"]');if(centavosCaja(monto)<=0n)throw Error("Cada componente debe ser positivo");if(!cuenta.value&&cuenta.options.length>1)throw Error("Elige la cuenta de cada componente");return {metodo,monto,cuentaId:cuenta.value||null};});
}
function actualizarTotalMixtoCaja(){
 const info=$c("totalMixtoCaja");if(!info)return;
 try{const total=centavosCaja($c("totalCaja").value),suma=componentesCaja().reduce((a,p)=>a+centavosCaja(p.monto),0n);info.textContent=suma===total&&total>0n?"Distribución completa.":"Distribuye exactamente el total de la venta.";}catch{info.textContent="Completa los importes y cuentas de cada componente.";}
}
function actualizarCuentas(){
 const select=$c("cuentaCaja"),metodo=$c("metodoPagoCaja").value;
 const panel=$c("componentesCaja"),mixto=metodo==="mixto";
 if(panel)panel.hidden=!mixto;
 $c("dineroRecibidoCaja").hidden=mixto;
 select.hidden=mixto;
 if(mixto){select.replaceChildren(new Option("Distribución por componente",""));select.disabled=true;$c("estadoCuentaCaja").textContent="Registra el importe neto recibido en cada método.";actualizarTotalMixtoCaja();return;}
 const opciones=cuentasCaja.filter(c=>Array.isArray(c.metodosPagoAsociados)&&c.metodosPagoAsociados.includes(metodo));
 select.replaceChildren(new Option(opciones.length?"Elige dónde recibiste el pago":"Sin cuenta configurada",""));
 for(const c of opciones)select.add(new Option(c.nombre,c._id));
 if(opciones.length===1)select.value=opciones[0]._id;
 select.disabled=!opciones.length||!!pendiente;
 $c("estadoCuentaCaja").textContent=!opciones.length?"Puedes guardar el pago en GRUK; quedará pendiente de asignar a una cuenta. No se sumará a un saldo hasta resolverlo.":opciones.length>1?"Elige una de tus cuentas.":"Encontramos la cuenta configurada para este método.";
}
function bloquear(){
 for(const id of ["clienteCaja","descripcionCaja","tipoVentaCaja","totalCaja","metodoPagoCaja","dineroRecibidoCaja"])$c(id).disabled=!!pendiente||ocupado;
 $c("cuentaCaja").disabled=!!pendiente||ocupado||$c("cuentaCaja").options.length===1;
 const panel=$c("componentesCaja");if(panel)for(const el of panel.querySelectorAll("input,select,button"))el.disabled=!!pendiente||ocupado;
 $c("guardarCaja").disabled=!vigente()||ocupado;
 $c("guardarCaja").textContent=pendiente?"Reintentar el mismo pago":"Guardar pago";
 const p=$c("pendienteCaja");p.replaceChildren();
 if(pendiente)par(p,"Pago pendiente de confirmación: "+moneda(pendiente.total)+" · "+pendiente.descripcion+". No registres nuevamente esta venta.");
}
function historicos(){
 const root=$c("historicoLocalCaja");root.replaceChildren();
 const keys=["pagos_caja_empresa_"+contextoCaja.empresaId+"_sede_"+contextoCaja.sedeId];
 if(contextoCaja.restaurantId)keys.push("pagos_caja_"+contextoCaja.restaurantId);
 let n=0,otros=0;
 for(const k of keys){try{const rows=JSON.parse(localStorage.getItem(k)||"[]");if(!Array.isArray(rows))continue;for(const x of rows){if(!x||String(x.empresaId)!==contextoCaja.empresaId||String(x.sedeId)!==contextoCaja.sedeId){otros++;continue;}n++;par(root,String(x.fecha||"Fecha sin verificar")+" · "+String(x.descripcion||"Pago anterior")+" · "+moneda(x.total)+" · Pendiente de conciliación");}}catch{par(root,"Hay un archivo local que no pudimos leer. Se conserva sin cambios.");}}
 if(!n)par(root,"No encontramos pagos anteriores de esta sede en este dispositivo.");
 if(otros)par(root,"Hay registros locales sin empresa o sede verificable. Se conservan sin importar.");
 if(n)par(root,"Estos pagos no se suman automáticamente: primero hay que comprobar si ya existen en GRUK.");
}
function controlesComponenteCaja(root,p,parte){
 const base="/api/facturacion/caja/pagos-mixtos/"+encodeURIComponent(p.id)+"/componentes/"+encodeURIComponent(parte.id);
 const key="gruk_caja_devolucion_mixta_"+contextoCaja.empresaId+"_"+contextoCaja.sedeId+"_"+p.id+"_"+parte.id;
 let solicitud=null;
 try{const raw=localStorage.getItem(key);if(raw){solicitud=JSON.parse(raw);if(!solicitud||typeof solicitud.operacionId!=="string"||typeof solicitud.monto!=="string"||typeof solicitud.motivo!=="string")throw Error();}}catch{par(root,"Solicitud pendiente requiere revisión.");return;}
 if(!solicitud&&p.estado==="pagada"&&parte.asignacion==="SIN_ASIGNAR"&&parte.totalDevuelto===0){
  const select=document.createElement("select");select.setAttribute("aria-label","Cuenta del componente");select.add(new Option("Elige cuenta",""));
  for(const a of cuentasCaja.filter(x=>x.metodosPagoAsociados?.includes(parte.metodo)))select.add(new Option(a.nombre,a._id));
  const btn=document.createElement("button");btn.type="button";btn.textContent="Asignar componente";btn.disabled=true;
  let enviando=false;
  select.addEventListener("change",()=>btn.disabled=enviando||!select.value);
  btn.addEventListener("click",async()=>{if(!vigente()||enviando||!select.value)return;enviando=true;btn.disabled=select.disabled=true;
   try{const d=await api(base+"/asignar",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({cuentaId:select.value})});if(!vigente())return;if(d.componente?.id!==parte.id||d.componente.asignacion!=="ASIGNADA")throw Error("Respuesta sin confirmación");estado("Componente asignado.");await cargarHistorialCaja();}
   catch(e){if(vigente())estado(e.message);}finally{enviando=false;select.disabled=false;btn.disabled=!select.value;}
  });
  if(select.options.length>1)root.append(select,btn);else par(root,"Configura una cuenta compatible en Finanzas.");
 }
 if(!solicitud&&(p.estado!=="pagada"||!Number.isFinite(parte.saldoPorDevolver)||parte.saldoPorDevolver<=0))return;
 if(!solicitud&&parte.asignacion!=="ASIGNADA"){par(root,"Asigna la cuenta antes de devolver este componente.");return;}
 const monto=document.createElement("input");monto.inputMode="decimal";monto.setAttribute("aria-label","Importe de devolución del componente");monto.value=solicitud?.monto||String(parte.saldoPorDevolver);
 const motivo=document.createElement("textarea");motivo.maxLength=300;motivo.placeholder="Motivo de devolución";motivo.setAttribute("aria-label","Motivo de devolución del componente");motivo.value=solicitud?.motivo||"";
 const btn=document.createElement("button");btn.type="button";let enviando=false;
 const valido=()=>{try{const x=centavosCaja(monto.value);return x>0n&&x<=centavosCaja(String(parte.saldoPorDevolver))&&motivo.value.trim().length>=10;}catch{return false;}};
 const sync=()=>{monto.disabled=motivo.disabled=!!solicitud||enviando;btn.disabled=enviando||(!solicitud&&!valido());btn.textContent=solicitud?"Reintentar devolución del componente":"Registrar devolución del componente";};
 monto.addEventListener("input",sync);motivo.addEventListener("input",sync);
 btn.addEventListener("click",async()=>{
  if(!vigente()||enviando)return;
  if(!solicitud){if(!valido()||!confirm("¿Confirmas que devolviste "+moneda(monto.value)+" desde esta cuenta? GRUK no transfiere dinero."))return;
   try{if(localStorage.getItem(key)){await cargarHistorialCaja();return;}const b={operacionId:crypto.randomUUID(),monto:monto.value,motivo:motivo.value.trim()};localStorage.setItem(key,JSON.stringify(b));solicitud=b;}catch{estado("No se pudo conservar la solicitud; no se envió.");return;}
  }
  enviando=true;sync();
  try{const d=await api(base+"/devolver",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(solicitud)});if(!vigente())return;if(d.pago?.id!==p.id||!d.pago.componentes?.some(x=>x.id===parte.id&&Number.isFinite(x.saldoPorDevolver)))throw Error("Respuesta sin confirmación");localStorage.removeItem(key);solicitud=null;estado("Devolución confirmada.");await cargarHistorialCaja();}
  catch(e){if(vigente())estado(e.message+" · Se conserva la misma solicitud.");}finally{enviando=false;sync();}
 });
 root.append(monto,motivo,btn);sync();
}
async function cargarHistorialCaja(){
 try{const d=await api("/api/facturacion/caja/pagos");if(!vigente())return;const root=$c("historialCaja");root.replaceChildren();for(const p of d.pagos){const card=document.createElement("article");card.className="card";par(card,p.cliente||"Cliente no indicado");par(card,p.descripcion);par(card,moneda(p.total)+" · "+p.metodo+" · "+new Date(p.fecha).toLocaleString("es-CO"));par(card,p.estado==="anulada"?"Anulado":p.asignacion==="ASIGNADA"?"Pago registrado en su cuenta":"Pago registrado; falta asignar cuenta");if(p.metodo!=="mixto"&&p.estado==="pagada"&&p.asignacion==="SIN_ASIGNAR"){
 const select=document.createElement("select");select.setAttribute("aria-label","¿Dónde recibiste el pago?");select.add(new Option("Elige dónde recibiste el pago",""));
 for(const c of cuentasCaja.filter(c=>c.metodosPagoAsociados?.includes(p.metodo)))select.add(new Option(c.nombre,c._id));
 const btn=document.createElement("button");btn.type="button";btn.textContent="Asignar dinero a una cuenta";btn.disabled=true;
 select.addEventListener("change",()=>btn.disabled=!select.value);
 btn.addEventListener("click",async()=>{if(!vigente()||!select.value)return;btn.disabled=true;try{await api("/api/facturacion/caja/pagos/"+encodeURIComponent(p.id)+"/asignar",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({cuentaId:select.value})});if(vigente()){estado("El dinero ya aparece en tu cuenta.");await cargarHistorialCaja();}}catch(e){if(vigente())estado(e.message);btn.disabled=false;}});
 if(select.options.length>1){card.append(select,btn);}else{par(card,"Primero registra una cuenta para este método de pago en Finanzas.");const link=document.createElement("a");link.href="/admin.html";link.textContent="Ir al panel de GRUK";card.appendChild(link);}
 }
 if(p.metodo==="mixto"){
  for(const parte of p.componentes||[]){
   const bloque=document.createElement("section");bloque.className="card";
   const nombre=cuentasCaja.find(x=>String(x._id)===String(parte.cuentaId))?.nombre||(parte.cuentaId?"Cuenta registrada":"Sin cuenta asignada");
   par(bloque,parte.metodo+" · "+nombre+" · "+moneda(parte.monto)+" · Devuelto: "+moneda(parte.totalDevuelto)+" · Restante: "+moneda(parte.saldoPorDevolver));
   if(contextoCaja.pagosMixtosHabilitados)controlesComponenteCaja(bloque,p,parte);
   card.appendChild(bloque);
  }
  par(card,"Devuelto en total: "+moneda(p.totalDevuelto)+" · Restante: "+moneda(p.saldoPorDevolver));
 }else if(p.tipoVenta==="manual"){
 const restante=p.saldoPorDevolver;
 if(Number.isFinite(p.totalDevuelto)&&Number.isFinite(restante)){
  par(card,"Devuelto: "+moneda(p.totalDevuelto)+" · Pendiente por devolver: "+moneda(restante));
  const key="gruk_caja_devolucion_"+contextoCaja.empresaId+"_"+contextoCaja.sedeId+"_"+p.id;
  let solicitud=null,lecturaSegura=true,enviando=false;
  try{const raw=localStorage.getItem(key);if(raw){solicitud=JSON.parse(raw);if(!solicitud||typeof solicitud.operacionId!=="string"||typeof solicitud.monto!=="string"||typeof solicitud.motivo!=="string")throw Error();}}catch{lecturaSegura=false;par(card,"Hay una devolución pendiente que requiere revisión. No se creará otra.");}
  if(lecturaSegura&&(solicitud||(p.estado==="pagada"&&restante>0))){
   const monto=document.createElement("input");monto.type="text";monto.inputMode="decimal";monto.setAttribute("aria-label","Importe de devolución");monto.placeholder="Importe a devolver";monto.value=solicitud?.monto||String(restante);
   const motivo=document.createElement("textarea");motivo.placeholder="Motivo de devolución (mínimo 10 caracteres)";motivo.maxLength=300;motivo.setAttribute("aria-label","Motivo de devolución");motivo.value=solicitud?.motivo||"";
   const btn=document.createElement("button");btn.type="button";
   const valido=()=>/^\d+(\.\d{1,2})?$/.test(monto.value)&&Number(monto.value)>0&&Number(monto.value)<=restante&&motivo.value.trim().length>=10;
   const sync=()=>{monto.disabled=motivo.disabled=!!solicitud||enviando;btn.disabled=enviando||(!solicitud&&!valido());btn.textContent=solicitud?"Reintentar la misma devolución":"Registrar devolución";};
   monto.addEventListener("input",sync);motivo.addEventListener("input",sync);
   btn.addEventListener("click",async()=>{
    if(!vigente()||enviando)return;
    if(!solicitud){
     if(!valido()||!confirm("¿Confirmas que devolviste "+moneda(monto.value)+" al cliente? GRUK registra la devolución; no transfiere dinero."))return;
     try{const existente=localStorage.getItem(key);if(existente){estado("Existe una devolución pendiente. Actualiza el historial.");await cargarHistorialCaja();return;}const b={operacionId:crypto.randomUUID(),monto:monto.value,motivo:motivo.value.trim()};localStorage.setItem(key,JSON.stringify(b));solicitud=b;}catch{estado("No pudimos guardar el identificador de devolución. No se envió.");return;}
    }
    enviando=true;sync();
    try{const d=await api("/api/facturacion/caja/pagos/"+encodeURIComponent(p.id)+"/devolver",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(solicitud)});if(!vigente())return;if(d.pago?.id!==p.id||!Number.isFinite(d.pago.totalDevuelto))throw Error("Respuesta sin confirmación");localStorage.removeItem(key);solicitud=null;estado("Devolución confirmada por GRUK.");await cargarHistorialCaja();}
    catch(e){if(vigente())estado(e.message+" · Conservamos la misma solicitud para revisión o reintento.");}
    finally{enviando=false;sync();}
   });
   card.append(monto,motivo,btn);sync();
  }
 }else par(card,"No se pudo verificar el saldo por devolver. Consulta nuevamente.");
 }root.appendChild(card);}if(!d.pagos.length)par(root,"Todavía no hay pagos manuales registrados.");ultimoPagoCaja=d.pagos.find(p=>p.estado==="pagada")||null;}catch{if(vigente())$c("historialCaja").textContent="No pudimos cargar el historial. No significa que no haya pagos.";}
}
async function iniciarCajaGRUK(){
 try{
  const t=localStorage.getItem("grukAuthToken"),d=await api("/api/facturacion/caja/contexto");
  if(!t||t!==localStorage.getItem("grukAuthToken"))throw Error("Sesión no válida");
  const r=new URLSearchParams(location.search).get("restaurantId");if(r&&r!==d.restaurantId)throw Error("Negocio no autorizado");
  contextoCaja=d;tokenCaja=t;clavePendiente="gruk_caja_pendiente_"+d.empresaId+"_"+d.sedeId;
  const raw=localStorage.getItem(clavePendiente);if(raw){pendiente=JSON.parse(raw);if(!pendiente||typeof pendiente.operacionId!=="string")throw Error("Revisa el pago pendiente");}
  const data=await api("/api/tesoreria/cuentas?sedeId="+encodeURIComponent(d.sedeId));
  if(!vigente())return;cuentasCaja=data.cuentas.filter(c=>String(c.sedeId)===d.sedeId);
  instalarPagoMixto();actualizarCuentas();bloquear();historicos();await cargarHistorialCaja();
 }catch(e){estado(e.message||"No pudimos abrir Caja. Vuelve a iniciar sesión.");}
}
function calcularCaja(){
 if(!vigente())return;const total=Number($c("totalCaja").value),r=Number($c("dineroRecibidoCaja").value);
 if(!Number.isFinite(total)||total<=0){estado("Ingresa un valor válido");return;}
 if($c("metodoPagoCaja").value!=="efectivo"){estado("Este método no requiere devuelta.");return;}
 if(!Number.isFinite(r)||r<total){estado("El dinero recibido es menor al total.");return;}
 estado("Devuelta: "+moneda(r-total));
}
async function guardarPagoCaja(){
 if(!vigente()||ocupado)return;
 if(!pendiente){
  if($c("metodoPagoCaja").value==="mixto"){
   if(!contextoCaja.pagosMixtosHabilitados)return;
   try{
    const total=$c("totalCaja").value,descripcion=$c("descripcionCaja").value.trim(),componentes=componentesCaja();
    if(!descripcion||centavosCaja(total)<=0n||componentes.reduce((a,p)=>a+centavosCaja(p.monto),0n)!==centavosCaja(total))throw Error("Distribuye exactamente el total de la venta");
    const b={operacionId:crypto.randomUUID(),cliente:$c("clienteCaja").value.trim(),descripcion,total,componentes};
    localStorage.setItem(clavePendiente,JSON.stringify(b));pendiente=b;
   }catch(e){estado(e.message);return;}
  }else{
  const cuentaId=$c("cuentaCaja").value||null;
  if(!cuentaId&&$c("cuentaCaja").options.length>1){estado("Elige dónde recibiste el pago.");return;}
  const b={operacionId:crypto.randomUUID(),cliente:$c("clienteCaja").value.trim(),descripcion:$c("descripcionCaja").value.trim(),total:$c("totalCaja").value,metodo:$c("metodoPagoCaja").value,cuentaId,recibido:$c("dineroRecibidoCaja").value};
  if(!b.descripcion||!/^\d+(\.\d{1,2})?$/.test(b.total)||Number(b.total)<=0||b.metodo==="efectivo"&&Number(b.recibido)<Number(b.total)){estado("Completa la descripción, el valor y el dinero recibido.");return;}
  try{localStorage.setItem(clavePendiente,JSON.stringify(b));pendiente=b;}catch{estado("No pudimos conservar el identificador de reintento. No se envió el pago.");return;}
  }
 }
 ocupado=true;bloquear();estado("Guardando en GRUK…");
 try{
  const d=await api(Array.isArray(pendiente.componentes)?"/api/facturacion/caja/pagos-mixtos":"/api/facturacion/caja/pagos",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(pendiente)});
  if(!vigente())return;
  if(!d.pago?.id||d.pago.estado!=="pagada")throw Error("Respuesta sin confirmación");
  localStorage.removeItem(clavePendiente);pendiente=null;ultimoPagoCaja=d.pago;
  for(const id of ["clienteCaja","descripcionCaja","totalCaja","dineroRecibidoCaja"])$c(id).value="";
  estado(d.pago.asignacion==="ASIGNADA"?"Pago guardado. El dinero ya aparece en tu cuenta.":"Pago guardado en GRUK. Falta indicar dónde recibiste el dinero.");
  await cargarHistorialCaja();
 }catch(e){if(vigente()){if([400,403,409].includes(e.status))estado(e.message+" · Conservamos el pago pendiente para revisarlo, sin crear otro.");else estado("No pudimos confirmar el pago. Reintenta el mismo pago.");}}
 finally{ocupado=false;if(vigente()){actualizarCuentas();bloquear();}}
}
function imprimirFacturaCaja(){
 if(!vigente()||!ultimoPagoCaja)return;
 const p=ultimoPagoCaja,w=window.open("","_blank");if(!w){estado("Permite abrir la ventana de impresión.");return;}
 const doc=w.document;doc.title="Comprobante interno GRUK";const root=doc.body;
 for(const line of ["GRUK · Comprobante interno (no es factura electrónica DIAN)","Pago "+p.id,p.cliente||"Cliente no indicado",p.descripcion,moneda(p.total),p.metodo,new Date(p.fecha).toLocaleString("es-CO")]){const e=doc.createElement("p");e.textContent=line;root.appendChild(e);}w.print();
}
$c("metodoPagoCaja").addEventListener("change",actualizarCuentas);
iniciarCajaGRUK();
