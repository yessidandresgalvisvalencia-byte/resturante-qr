"use strict";
const $c=id=>document.getElementById(id);
let contextoCaja=null,tokenCaja=null,cuentasCaja=[],pendiente=null,ultimoPagoCaja=null,ocupado=false,clavePendiente=null;
const vigente=()=>contextoCaja&&tokenCaja===localStorage.getItem("grukAuthToken");
const moneda=v=>Number(v).toLocaleString("es-CO",{style:"currency",currency:"COP",minimumFractionDigits:2});
const estado=t=>$c("resultadoCaja").textContent=t;
const api=async(url,options={})=>{const r=await grukFetch(url,{cache:"no-store",...options});const d=await r.json();if(!r.ok||!d.ok){const e=Error(d.error||"No pudimos consultar GRUK");e.status=r.status;throw e;}return d;};
function par(root,txt){const p=document.createElement("p");p.textContent=txt;root.appendChild(p);return p;}
function actualizarCuentas(){
 const select=$c("cuentaCaja"),metodo=$c("metodoPagoCaja").value;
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
async function cargarHistorialCaja(){
 try{const d=await api("/api/facturacion/caja/pagos");if(!vigente())return;const root=$c("historialCaja");root.replaceChildren();for(const p of d.pagos){const card=document.createElement("article");card.className="card";par(card,p.cliente||"Cliente no indicado");par(card,p.descripcion);par(card,moneda(p.total)+" · "+p.metodo+" · "+new Date(p.fecha).toLocaleString("es-CO"));par(card,p.estado==="anulada"?"Anulado":p.asignacion==="ASIGNADA"?"Pago registrado en su cuenta":"Pago registrado; falta asignar cuenta");if(p.estado==="pagada"&&p.asignacion==="SIN_ASIGNAR"){
 const select=document.createElement("select");select.setAttribute("aria-label","¿Dónde recibiste el pago?");select.add(new Option("Elige dónde recibiste el pago",""));
 for(const c of cuentasCaja.filter(c=>c.metodosPagoAsociados?.includes(p.metodo)))select.add(new Option(c.nombre,c._id));
 const btn=document.createElement("button");btn.type="button";btn.textContent="Asignar dinero a una cuenta";btn.disabled=true;
 select.addEventListener("change",()=>btn.disabled=!select.value);
 btn.addEventListener("click",async()=>{if(!vigente()||!select.value)return;btn.disabled=true;try{await api("/api/facturacion/caja/pagos/"+encodeURIComponent(p.id)+"/asignar",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({cuentaId:select.value})});if(vigente()){estado("El dinero ya aparece en tu cuenta.");await cargarHistorialCaja();}}catch(e){if(vigente())estado(e.message);btn.disabled=false;}});
 if(select.options.length>1){card.append(select,btn);}else{par(card,"Primero registra una cuenta para este método de pago en Finanzas.");const link=document.createElement("a");link.href="/admin.html";link.textContent="Ir al panel de GRUK";card.appendChild(link);}
 }
 if(p.tipoVenta==="manual"){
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
  actualizarCuentas();bloquear();historicos();await cargarHistorialCaja();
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
  const cuentaId=$c("cuentaCaja").value||null;
  if(!cuentaId&&$c("cuentaCaja").options.length>1){estado("Elige dónde recibiste el pago.");return;}
  const b={operacionId:crypto.randomUUID(),cliente:$c("clienteCaja").value.trim(),descripcion:$c("descripcionCaja").value.trim(),total:$c("totalCaja").value,metodo:$c("metodoPagoCaja").value,cuentaId,recibido:$c("dineroRecibidoCaja").value};
  if(!b.descripcion||!/^\d+(\.\d{1,2})?$/.test(b.total)||Number(b.total)<=0||b.metodo==="efectivo"&&Number(b.recibido)<Number(b.total)){estado("Completa la descripción, el valor y el dinero recibido.");return;}
  try{localStorage.setItem(clavePendiente,JSON.stringify(b));pendiente=b;}catch{estado("No pudimos conservar el identificador de reintento. No se envió el pago.");return;}
 }
 ocupado=true;bloquear();estado("Guardando en GRUK…");
 try{
  const d=await api("/api/facturacion/caja/pagos",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(pendiente)});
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
