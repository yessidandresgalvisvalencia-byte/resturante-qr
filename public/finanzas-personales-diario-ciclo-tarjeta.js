"use strict";
(function(root){
 const VERSION="FP_DIARIO_CICLO_TARJETA_V1",MAX=1024*1024,LIMITE=100;
 const hex=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v),oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v),clave=v=>typeof v==="string"&&/^ciclo_tarjeta_[A-Za-z0-9_-]{8,80}$/.test(v),original=v=>typeof v==="string"&&/^tarjeta_[A-Za-z0-9_-]{8,80}$/.test(v),campos=(x,ks)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).sort().join(",")===ks.split(",").sort().join(","),canon=x=>x===null||typeof x!=="object"?x:Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])),serial=x=>JSON.stringify(canon(x)),falla=m=>Error(m+"; conserva las referencias originales");
 function copiar(x,maxBytes=MAX){let bytes=0,nodos=0;const visto=new Set();function c(v,prof){if(++nodos>50000||prof>18)throw falla("Solicitud demasiado profunda");if(v===null||typeof v==="boolean")return v;if(typeof v==="string"){bytes+=new TextEncoder().encode(v).length;if(bytes>maxBytes)throw falla("Solicitud fuera de capacidad");return v;}if(typeof v==="number"&&Number.isSafeInteger(v))return v;if(typeof v!=="object"||v===null||visto.has(v)||!Array.isArray(v)&&Object.getPrototypeOf(v)!==Object.prototype)throw falla("Datos no verificables");visto.add(v);const out=Array.isArray(v)?[]:{};for(const k of Reflect.ownKeys(v)){if(Array.isArray(v)&&k==="length")continue;const d=Object.getOwnPropertyDescriptor(v,k);if(typeof k!=="string"||["__proto__","prototype","constructor"].includes(k)||!d.enumerable||!Object.hasOwn(d,"value"))throw falla("Accesores no admitidos");out[k]=c(d.value,prof+1);}visto.delete(v);return out;}return c(x,0);}
 function fecha(x){return typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x&&Date.parse(x)<=Date.now();}
 function motivo(x){return typeof x==="string"&&x===x.trim()&&x.length>=8&&x.length<=240&&!/[\x00-\x1f\x7f]/.test(x);}
 function solicitudValida(s,u){const b=s?.solicitud;return campos(s,"usuarioId,originalSolicitudId,tipoOperacion,tipo,solicitudId,solicitud")&&s.usuarioId===u&&original(s.originalSolicitudId)&&["PAGO","COMPRA"].includes(s.tipoOperacion)&&["ANULACION","RESTAURACION"].includes(s.tipo)&&clave(s.solicitudId)&&campos(b,s.tipo==="ANULACION"?"confirmacion,motivo,versionContexto":"confirmacion,motivo,versionContexto,anulacionHash")&&b.confirmacion===true&&motivo(b.motivo)&&hex(b.versionContexto)&&(s.tipo!=="RESTAURACION"||hex(b.anulacionHash));}
 function validarPlan(u,f,p){
  f=copiar(f);p=copiar(p);const r=f.recibo,m=f.solicitud.body.montoMinor,o=p?.observado,s=p?.simulado,d=p?.deltasSimulados,entero=x=>Number.isSafeInteger(x)&&x>=0;
  if(!p||p.soloLectura!==true||p.aplicacionPublicaHabilitada!==false||p.estadoPlan!=="CALCULADO"||p.usuarioId!==u||p.originalSolicitudId!==r.solicitudId||p.tipoOperacion!==r.tipo||typeof p.anulada!=="boolean"||p.siguienteTipo!==(p.anulada?"RESTAURACION":"ANULACION")||!hex(p.versionContexto)||p.anulada&&!hex(p.anulacionHash)||!p.anulada&&p.anulacionHash!==null||p.ultimaSolicitudId!==null&&!clave(p.ultimaSolicitudId)||p.anulada&&p.ultimaSolicitudId===null||![o?.deuda?.saldoMinor,o?.deuda?.cupoDisponibleMinor,o?.deuda?.cupoTotalMinor,s?.deuda?.saldoMinor,s?.deuda?.cupoDisponibleMinor,s?.deuda?.cupoTotalMinor].every(entero)||o.deuda.cupoTotalMinor<=0||s.deuda.cupoTotalMinor!==o.deuda.cupoTotalMinor||o.deuda.cupoDisponibleMinor>o.deuda.cupoTotalMinor||s.deuda.cupoDisponibleMinor>s.deuda.cupoTotalMinor||![d?.deudaMinor,d?.cupoMinor,d?.cajaMinor].every(x=>typeof x==="string"&&x.length<=17&&/^(0|-?[1-9][0-9]*)$/.test(x)))throw falla("Estado del ciclo no verificable para conservar intención");
  const a=p.anulada?-1n:1n,pago=r.tipo==="PAGO",deuda=BigInt(d.deudaMinor),cupo=BigInt(d.cupoMinor),caja=BigInt(d.cajaMinor),monto=BigInt(m);
  if(deuda!==(pago?monto:-monto)*a||caja!==(pago?monto:0n)*a||pago&&(cupo*a>0n||cupo*a< -monto)||!pago&&cupo!==monto*a||BigInt(o.deuda.saldoMinor)+deuda!==BigInt(s.deuda.saldoMinor)||BigInt(o.deuda.cupoDisponibleMinor)+cupo!==BigInt(s.deuda.cupoDisponibleMinor))throw falla("Deltas del ciclo contradictorios");
  if(pago){if(!o.cuenta||!s.cuenta||!oid(o.cuenta.id)||o.cuenta.id!==s.cuenta.id||typeof o.cuenta.nombre!=="string"||!o.cuenta.nombre.trim()||o.cuenta.nombre.length>100||/[\x00-\x1f\x7f]/.test(o.cuenta.nombre)||o.cuenta.nombre!==s.cuenta.nombre||![o.cuenta.saldoMinor,s.cuenta.saldoMinor].every(entero)||BigInt(o.cuenta.saldoMinor)+caja!==BigInt(s.cuenta.saldoMinor))throw falla("Caja del ciclo no verificable");}else if(o.cuenta!==null||s.cuenta!==null)throw falla("Compra no puede inventar caja");return p;
 }
  function cuerpoCierreValido(b,s){return campos(b,"confirmacionCierre,motivoCierre,solicitud")&&b.confirmacionCierre===true&&motivo(b.motivoCierre)&&campos(b.solicitud,"tipo,body")&&serial(b.solicitud)===serial({tipo:s.tipo,body:s.solicitud});}
  function validarCierre(r,s,f){
   if(!solicitudValida(s,s?.usuarioId)||s.usuarioId!==f?.recibo?.usuarioId||s.originalSolicitudId!==f.recibo.solicitudId||s.tipoOperacion!==f.recibo.tipo||!campos(r,"version,confirmado,noAplicada,afectaCaja,autorizaGasto,certificaEstadoActual,usuarioId,solicitudId,originalSolicitudId,tipoOperacion,reciboOriginalHash,solicitud,decision,secuencia,hashAnterior,hash,fechaISO")||r.version!=="FP_CIERRE_CICLO_TARJETA_V1"||r.confirmado!==true||r.noAplicada!==true||r.afectaCaja!==false||r.autorizaGasto!==false||r.certificaEstadoActual!==false||r.usuarioId!==s.usuarioId||r.solicitudId!==s.solicitudId||r.originalSolicitudId!==s.originalSolicitudId||r.tipoOperacion!==s.tipoOperacion||r.reciboOriginalHash!==f.recibo.hash||!campos(r.decision,"confirmacionCierre,motivoCierre")||!cuerpoCierreValido({...r.decision,solicitud:r.solicitud},s)||![r.hashAnterior,r.hash].every(hex)||!Number.isSafeInteger(r.secuencia)||r.secuencia<1||(r.secuencia===1)!==(r.hashAnterior==="0".repeat(64))||!fecha(r.fechaISO))throw falla("Cierre no vinculado a la intención original");
  }
 function camposEntrada(e){
  if(!e||Object.getPrototypeOf(e)!==Object.prototype)return false;
  let ks="id,solicitudOriginal,referenciaOriginal,creadaEn,huella,solicitudHuella,reciboOriginal,reciboHuella";
  const origen=Object.hasOwn(e,"origenRecuperacion"),decision=Object.hasOwn(e,"cierreOriginal")||Object.hasOwn(e,"cierreHuella");
  if(origen)ks+=",origenRecuperacion";if(decision)ks+=",cierreOriginal,cierreHuella";
  return campos(e,ks)&&(!origen||e.origenRecuperacion==="CIERRE_SERVIDOR"&&e.reciboOriginal!==null&&!decision);
 }
 function crear({almacenamiento,usuarioDeToken,digerir,validarReferencia,invalidar=()=>{}}){
  let revision=0;const verificados=new Map(),observados=new Set(),marcasObservadas=new Set(),marcasVerificadas=new Map(),key=u=>"gruk.fp.tarjetas.ciclos.diario.v1:"+u,owner=t=>{const u=usuarioDeToken(t);if(!oid(u))throw falla("Sesión del diario no verificable");return u;},digest=async x=>{const h=await digerir(serial(x));if(!hex(h))throw falla("Huella no verificable");return h;},cambio=()=>{revision++;invalidar();};
  const huellaSolicitud=s=>digest({usuarioId:s.usuarioId,originalSolicitudId:s.originalSolicitudId,tipoOperacion:s.tipoOperacion,tipo:s.tipo,solicitud:s.solicitud});
  const sello=e=>digest({id:e.id,solicitudOriginal:e.solicitudOriginal,referenciaOriginal:e.referenciaOriginal,creadaEn:e.creadaEn,...(e.origenRecuperacion===undefined?{}:{origenRecuperacion:e.origenRecuperacion})});
  const keyCopia=u=>"gruk.fp.tarjetas.ciclos.recuperacion.v1:"+u;
  function instalacion(token){
   const u=owner(token),k=keyCopia(u),raw=almacenamiento.getItem(k),originalKey=k+":original",originalRaw=almacenamiento.getItem(originalKey);let m=null;
   if(raw===null){if(originalRaw!==null||marcasObservadas.has(u))throw falla("La marca de recuperación observada está ausente");return{u,key:k,raw,originalKey,originalRaw,marca:null};}
   marcasObservadas.add(u);
   try{if(typeof raw!=="string"||raw.length>16384)throw Error();m=JSON.parse(raw);if(!campos(m,"version,usuarioId,huella,estado,porVerificar")||m.version!==1||m.usuarioId!==u||!hex(m.huella)||!["INCIERTA","INSTALADA"].includes(m.estado)||!Array.isArray(m.porVerificar)||m.porVerificar.length>LIMITE||new Set(m.porVerificar).size!==m.porVerificar.length||m.porVerificar.some(x=>!clave(x))||originalRaw!==null&&(typeof originalRaw!=="string"||new TextEncoder().encode(originalRaw).length>2*MAX+4096)||m.estado==="INSTALADA"&&originalRaw===null)throw Error();}catch{throw falla("Instalación del diario no verificable");}
   return{u,key:k,raw,originalKey,originalRaw,marca:m};
  }
  function estado(token){try{
   const u=owner(token),raw=almacenamiento.getItem(key(u)),m=instalacion(token),importada=m.marca!==null,recibosPorVerificar=m.marca?.porVerificar.length??0;
   if(m.marca?.estado==="INCIERTA")return{usuarioId:u,revision,bloqueada:true,recuperacionIncierta:true,recibosPorVerificar};
   if(raw===null)return{usuarioId:u,revision,bloqueada:observados.has(u)||importada,pendientes:0,...(observados.has(u)||importada?{porVerificar:true}:{})};
   if(typeof raw!=="string"||new TextEncoder().encode(raw).length>MAX||verificados.get(u)!==raw||importada&&marcasVerificadas.get(u)!==m.raw+"\n"+m.originalRaw)return{usuarioId:u,revision,bloqueada:true,porVerificar:true,recibosPorVerificar};
   const p=JSON.parse(raw),pendientes=p.entradas.filter(e=>e.reciboOriginal===null).length;return{usuarioId:u,revision,bloqueada:pendientes>0||recibosPorVerificar>0,pendientes,recibosPorVerificar};
  }catch{return{usuarioId:null,revision,bloqueada:true,porVerificar:true};}}
  function estable(ctx,vigente){return vigente()&&owner(ctx.token)===ctx.u&&almacenamiento.getItem(ctx.key)===ctx.raw&&(!ctx.instalacion||almacenamiento.getItem(ctx.instalacion.key)===ctx.instalacion.raw&&almacenamiento.getItem(ctx.instalacion.originalKey)===ctx.instalacion.originalRaw);}
  function validarRecibo(r,s,f,h){
   if(r?.version==="FP_CIERRE_CICLO_TARJETA_V1"){validarCierre(r,s,f);return;}
   if(!campos(r,"confirmado,version,certificaEstadoActual,usuarioId,solicitudId,originalSolicitudId,tipoOperacion,tipo,transaccionId,deudaId,reciboOriginalHash,hash,solicitudHuella,ejecucionHuella,secuencia,deltaCajaMinor,deltaDeudaMinor,deltaCupoMinor,motivo,fechaISO")||r.version!=="FP_RECIBO_CICLO_TARJETA_V1"||r.confirmado!==true||r.certificaEstadoActual!==false||r.usuarioId!==s.usuarioId||r.solicitudId!==s.solicitudId||r.originalSolicitudId!==s.originalSolicitudId||r.tipoOperacion!==s.tipoOperacion||r.tipo!==s.tipo||r.transaccionId!==f.recibo.transaccionId||r.deudaId!==f.recibo.deudaId||r.reciboOriginalHash!==f.recibo.hash||r.solicitudHuella!==h||![r.hash,r.ejecucionHuella].every(hex)||!Number.isSafeInteger(r.secuencia)||r.secuencia<1||r.motivo!==s.solicitud.motivo||!fecha(r.fechaISO)||![r.deltaCajaMinor,r.deltaDeudaMinor,r.deltaCupoMinor].every(x=>typeof x==="string"&&x.length<=17&&/^(0|-?[1-9][0-9]*)$/.test(x)))throw falla("Recibo del ciclo no vinculado a la intención");
   const a=s.tipo==="ANULACION"?1n:-1n,m=BigInt(f.solicitud.body.montoMinor),pago=s.tipoOperacion==="PAGO",d=BigInt(r.deltaDeudaMinor),c=BigInt(r.deltaCupoMinor),j=BigInt(r.deltaCajaMinor);if(d!==(pago?m:-m)*a||j!==(pago?m:0n)*a||pago&&(c*a>0n||c*a< -m)||!pago&&c!==m*a)throw falla("Deltas del recibo contradictorios");
  }
  async function cargar(token,vigente){
   const u=owner(token),k=key(u),raw=almacenamiento.getItem(k),m=instalacion(token);if(m.marca?.estado==="INCIERTA")throw falla("Completa la instalación de la misma copia antes de verificar el diario");if(raw===null&&observados.has(u))throw falla("El diario previamente observado está ausente");if(raw!==null)observados.add(u);if(raw!==null&&(typeof raw!=="string"||new TextEncoder().encode(raw).length>MAX))throw falla("Diario fuera de capacidad");let p;
   try{p=raw===null?{version:VERSION,usuarioId:u,entradas:[]}:JSON.parse(raw);}catch{throw falla("Diario no verificable");}
   if(!campos(p,"version,usuarioId,entradas")||p.version!==VERSION||p.usuarioId!==u||!Array.isArray(p.entradas)||p.entradas.length>LIMITE)throw falla("Diario no verificable");const ids=new Set();
   for(const e of p.entradas){if(!camposEntrada(e)||!clave(e.id)||ids.has(e.id)||!fecha(e.creadaEn)||![e.huella,e.solicitudHuella].every(hex)||typeof e.solicitudOriginal!=="string"||typeof e.referenciaOriginal!=="string"||e.reciboOriginal!==null&&typeof e.reciboOriginal!=="string"||e.reciboOriginal===null&&e.reciboHuella!==null||e.reciboOriginal!==null&&!hex(e.reciboHuella))throw falla("Entrada del diario no verificable");let s,f;try{s=JSON.parse(e.solicitudOriginal);f=JSON.parse(e.referenciaOriginal);}catch{throw falla("Originales del diario no verificables");}if(!campos(f,"recibo,solicitud")||!solicitudValida(s,u)||s.solicitudId!==e.id||!await validarReferencia(token,f.recibo,f.solicitud,vigente)||s.originalSolicitudId!==f.recibo.solicitudId||s.tipoOperacion!==f.recibo.tipo||e.huella!==await sello(e)||e.solicitudHuella!==await huellaSolicitud(s))throw falla("Intención original del diario contradictoria");if(e.cierreOriginal!==undefined){let b;try{b=JSON.parse(e.cierreOriginal);}catch{throw falla("Decisión de cierre no verificable");}if(typeof e.cierreOriginal!=="string"||!hex(e.cierreHuella)||!cuerpoCierreValido(b,s)||e.cierreHuella!==await digest(e.cierreOriginal))throw falla("Decisión de cierre alterada");}if(e.reciboOriginal!==null){let r;try{r=JSON.parse(e.reciboOriginal);}catch{throw falla("Recibo guardado no verificable");}validarRecibo(r,s,f,e.solicitudHuella);if(e.origenRecuperacion!==undefined&&r.version!=="FP_CIERRE_CICLO_TARJETA_V1")throw falla("Constancia del servidor sin cierre verificable");if(r.version==="FP_CIERRE_CICLO_TARJETA_V1"&&e.cierreOriginal!==undefined&&e.cierreOriginal!==serial({...r.decision,solicitud:r.solicitud}))throw falla("Recibo contradice decisión de cierre");if(e.reciboHuella!==await digest(e.reciboOriginal))throw falla("Recibo guardado alterado");}ids.add(e.id);}
   if(m.marca){
    const paquete=leerPaquete(m.originalRaw,u);if(await digest(paquete)!==m.marca.huella||!conserva(p,JSON.parse(paquete.diarioOriginal))||m.marca.porVerificar.some(id=>!JSON.parse(paquete.diarioOriginal).entradas.some(e=>e.id===id&&e.reciboOriginal!==null)))throw falla("La copia original o sus referencias no coinciden");
    if(almacenamiento.getItem(m.key)!==m.raw||almacenamiento.getItem(m.originalKey)!==m.originalRaw)throw falla("La instalación cambió durante la lectura");const marcaVerificada=m.raw+"\n"+m.originalRaw;if(marcasVerificadas.get(u)!==marcaVerificada){marcasVerificadas.set(u,marcaVerificada);cambio();}
   }
   const ctx={u,key:k,raw,p,token,instalacion:m};if(!estable(ctx,vigente))throw falla("El diario o la sesión cambiaron durante su lectura");if(raw!==null&&verificados.get(u)!==raw){verificados.set(u,raw);cambio();}return ctx;
  }
  function escribir(ctx,p,vigente){const raw=serial(p);if(new TextEncoder().encode(raw).length>MAX)throw falla("Capacidad completa; no se descarta historial");if(!estable(ctx,vigente))throw falla("El diario cambió antes de conservar");try{almacenamiento.setItem(ctx.key,raw);if(almacenamiento.getItem(ctx.key)!==raw)throw Error();}catch{verificados.delete(ctx.u);cambio();throw falla("Escritura sin verificar; revisa el mismo diario antes de otra intención");}if(!vigente()||owner(ctx.token)!==ctx.u||almacenamiento.getItem(ctx.key)!==raw){verificados.delete(ctx.u);cambio();throw falla("La sesión o el diario cambiaron al conservar");}observados.add(ctx.u);verificados.set(ctx.u,raw);cambio();}
  async function leer(token,vigente=()=>true){const c=await cargar(token,vigente);return copiar(c.p);}
  async function preparar(token,referencia,plan,motivoTexto,id,confirmado=false,vigente=()=>true){
   const f=copiar(referencia),p=copiar(plan),m=copiar(motivoTexto),k=copiar(id),u=owner(token);if(confirmado!==true||!vigente()||!clave(k)||!motivo(m))throw falla("Confirma intención, motivo y clave estable");
   if(!await validarReferencia(token,f.recibo,f.solicitud,vigente)||!vigente())throw falla("Referencia propia no verificable");validarPlan(u,f,p);
   const s={usuarioId:u,originalSolicitudId:f.recibo.solicitudId,tipoOperacion:f.recibo.tipo,tipo:p.siguienteTipo,solicitudId:k,solicitud:{confirmacion:true,motivo:m,versionContexto:p.versionContexto,...(p.anulada?{anulacionHash:p.anulacionHash}:{})}},c=await cargar(token,vigente),texto=serial(s),ref=serial(f),previo=c.p.entradas.find(e=>e.id===k);
   if(previo){if(previo.solicitudOriginal!==texto||previo.referenciaOriginal!==ref)throw falla("Clave de ciclo ya usada con otros datos");return copiar(previo);}
   if(c.instalacion.marca?.porVerificar.length)throw falla("Contrasta los recibos importados antes de otra intención");if(c.p.entradas.some(e=>e.reciboOriginal===null))throw falla("Consulta la intención conservada antes de otra");if(c.p.entradas.length>=LIMITE)throw falla("Diario completo; no se elimina historial");
   const e={id:k,solicitudOriginal:texto,referenciaOriginal:ref,creadaEn:new Date().toISOString(),solicitudHuella:await huellaSolicitud(s),reciboOriginal:null,reciboHuella:null};e.huella=await sello(e);escribir(c,{...c.p,entradas:[...c.p.entradas,e]},vigente);return copiar(e);
  }
  async function confirmar(token,id,recibo,vigente=()=>true){
   const r=copiar(recibo),c=await cargar(token,vigente),e=c.p.entradas.find(e=>e.id===id);if(!e)throw falla("Intención del ciclo ausente");const s=JSON.parse(e.solicitudOriginal),f=JSON.parse(e.referenciaOriginal);validarRecibo(r,s,f,e.solicitudHuella);if(r.version==="FP_CIERRE_CICLO_TARJETA_V1"&&e.cierreOriginal!==undefined&&e.cierreOriginal!==serial({...r.decision,solicitud:r.solicitud}))throw falla("Recibo contradice decisión de cierre");const texto=serial(r);
   if(e.reciboOriginal!==null){if(e.reciboOriginal!==texto)throw falla("Recibo distinto al conservado");await confirmarImportado(c,id,vigente);return{yaConfirmado:true};}
   const nuevo={...e,reciboOriginal:texto,reciboHuella:await digest(texto)};escribir(c,{...c.p,entradas:c.p.entradas.map(x=>x.id===id?nuevo:x)},vigente);return{yaConfirmado:false};
  }
  async function prepararCierre(token,id,motivoTexto,confirmado=false,vigente=()=>true){
   const m=copiar(motivoTexto),k=copiar(id);if(confirmado!==true||!clave(k)||!motivo(m))throw falla("Confirma el motivo de cierre");
   const c=await cargar(token,vigente),e=c.p.entradas.find(x=>x.id===k);if(!e||e.reciboOriginal!==null)throw falla("Intención pendiente requerida para cierre");
   const s=JSON.parse(e.solicitudOriginal),b={confirmacionCierre:true,motivoCierre:m,solicitud:{tipo:s.tipo,body:s.solicitud}},raw=serial(b);
   if(e.cierreOriginal!==undefined){if(e.cierreOriginal!==raw)throw falla("Conserva la misma decisión de cierre");return copiar(b);}
   const nuevo={...e,cierreOriginal:raw,cierreHuella:await digest(raw)};escribir(c,{...c.p,entradas:c.p.entradas.map(x=>x.id===k?nuevo:x)},vigente);return copiar(b);
  }
  async function verificarCierre(token,id,path,body,vigente=()=>true){
   const k=copiar(id),ruta=copiar(path),b=copiar(body),c=await cargar(token,vigente),e=c.p.entradas.find(x=>x.id===k);if(!e||e.reciboOriginal!==null||e.cierreOriginal===undefined)throw falla("Decisión de cierre no conservada");
   const s=JSON.parse(e.solicitudOriginal),f=JSON.parse(e.referenciaOriginal);
   if(ruta!==f.solicitud.path+"/ciclo/"+s.originalSolicitudId+"/cerrar-solicitud"||serial(b)!==e.cierreOriginal||!estable(c,vigente))throw falla("Cierre distinto a la decisión conservada");return true;
  }
  async function recuperarCierreServidor(token,referencia,recibo,confirmado=false,vigente=()=>true){
   const f=copiar(referencia),r=copiar(recibo),u=owner(token);if(confirmado!==true||!vigente())throw falla("Confirma conservar la constancia del servidor");
   if(!await validarReferencia(token,f.recibo,f.solicitud,vigente)||!vigente())throw falla("Original propio no verificable");
   const s={usuarioId:u,originalSolicitudId:r.originalSolicitudId,tipoOperacion:r.tipoOperacion,tipo:r.solicitud?.tipo,solicitudId:r.solicitudId,solicitud:r.solicitud?.body};validarCierre(r,s,f);
   const c=await cargar(token,vigente),previo=c.p.entradas.find(x=>x.id===s.solicitudId);
   if(previo){if(serial(JSON.parse(previo.solicitudOriginal))!==serial(s)||serial(JSON.parse(previo.referenciaOriginal))!==serial(f))throw falla("Referencia del servidor contradice la entrada conservada");await confirmar(token,s.solicitudId,r,vigente);return{yaRecuperada:true,origen:previo.origenRecuperacion??"DIARIO_EXISTENTE",creadaEn:previo.creadaEn};}
   if(c.p.entradas.length>=LIMITE)throw falla("Diario completo; no se elimina historial");
   const texto=serial(r),e={id:s.solicitudId,solicitudOriginal:serial(s),referenciaOriginal:serial(f),creadaEn:new Date().toISOString(),origenRecuperacion:"CIERRE_SERVIDOR",solicitudHuella:await huellaSolicitud(s),reciboOriginal:texto,reciboHuella:await digest(texto)};e.huella=await sello(e);
   escribir(c,{...c.p,entradas:[...c.p.entradas,e]},vigente);return{yaRecuperada:false,origen:"CIERRE_SERVIDOR",creadaEn:e.creadaEn};
  }
  const VERSION_COPIA="FP_DIARIO_CICLO_TARJETA_PORTABLE_V1";
  function leerPaquete(raw,u){
   let p;try{p=JSON.parse(raw);}catch{throw falla("Copia original no verificable");}
   if(!campos(p,"version,alcance,usuarioId,diarioOriginal")||p.version!==VERSION_COPIA||p.alcance!=="SOLO_DIARIO_CICLO_TARJETA"||p.usuarioId!==u||typeof p.diarioOriginal!=="string"||new TextEncoder().encode(p.diarioOriginal).length>MAX)throw falla("Copia de otro alcance o propietario");return p;
  }
  function conserva(actual,original){
   if(!campos(original,"version,usuarioId,entradas")||original.version!==VERSION||original.usuarioId!==actual.usuarioId||!Array.isArray(original.entradas)||original.entradas.length<1||original.entradas.length>LIMITE)return false;
   return original.entradas.every(e=>{const x=actual.entradas.find(x=>x.id===e.id);return x&&["solicitudOriginal","referenciaOriginal","creadaEn","huella","solicitudHuella"].every(k=>x[k]===e[k])&&(e.origenRecuperacion===undefined||x.origenRecuperacion===e.origenRecuperacion)&&(e.cierreOriginal===undefined||x.cierreOriginal===e.cierreOriginal&&x.cierreHuella===e.cierreHuella)&&(e.reciboOriginal===null||x.reciboOriginal===e.reciboOriginal&&x.reciboHuella===e.reciboHuella);});
  }
  async function confirmarImportado(c,id,vigente){
   const m=c.instalacion;if(!m.marca?.porVerificar.includes(id))return;
   if(!estable(c,vigente))throw falla("El diario o la instalación cambiaron antes de verificar recibo");const raw=serial({...m.marca,porVerificar:m.marca.porVerificar.filter(k=>k!==id)});
   try{almacenamiento.setItem(m.key,raw);if(!vigente()||owner(c.token)!==c.u||almacenamiento.getItem(m.key)!==raw||almacenamiento.getItem(c.key)!==c.raw||almacenamiento.getItem(m.originalKey)!==m.originalRaw)throw Error();}catch{marcasVerificadas.delete(c.u);cambio();throw falla("Verificación de recibo sin conservar; consulta la misma referencia");}
   marcasVerificadas.set(c.u,raw+"\n"+m.originalRaw);cambio();
  }
  async function extraer(token,vigente=()=>true){
   const c=await cargar(token,vigente);if(c.instalacion.marca?.porVerificar.length)throw falla("Contrasta los recibos importados antes de exportar");if(c.raw===null||!c.p.entradas.length)throw falla("No hay referencias del diario para copiar");if(!estable(c,vigente))throw falla("Diario cambió durante la copia");return{version:VERSION_COPIA,alcance:"SOLO_DIARIO_CICLO_TARJETA",usuarioId:c.u,diarioOriginal:c.raw};
  }
  async function validarPaquete(token,paquete,vigente){
   const p=copiar(paquete,2*MAX+4096),u=owner(token),validado=leerPaquete(serial(p),u),mapa=new Map([[key(u),p.diarioOriginal]]),temporal=crear({almacenamiento:{getItem:k=>mapa.get(k)??null,setItem(){throw falla("La validación no instala datos");}},usuarioDeToken,digerir,validarReferencia}),d=await temporal.leer(token,vigente);
   if(!d.entradas.length)throw falla("Copia vacía; conserva el diario original");const huella=await digest(validado);if(!vigente()||owner(token)!==u)throw falla("Sesión cambió durante la validación");return{p:validado,d,huella};
  }
  const planDe=v=>({version:1,usuarioId:v.p.usuarioId,huella:v.huella,entradas:v.d.entradas.length,pendientes:v.d.entradas.filter(e=>e.reciboOriginal===null).length,recibos:v.d.entradas.filter(e=>e.reciboOriginal!==null).length});
  async function planRecuperacion(token,paquete,vigente=()=>true){return planDe(await validarPaquete(token,paquete,vigente));}
  async function recuperar(token,paquete,plan,confirmado=false,vigente=()=>true){
   const p=copiar(paquete,2*MAX+4096),propuesto=copiar(plan);if(confirmado!==true||!vigente())throw falla("Confirma recuperación en una pestaña vacía");const v=await validarPaquete(token,p,vigente);if(serial(propuesto)!==serial(planDe(v)))throw falla("Plan de recuperación obsoleto");
   const u=v.p.usuarioId,k=key(u),m=instalacion(token),rootAntes=almacenamiento.getItem(k),orig=serial(v.p),previo=m.marca,porVerificar=v.d.entradas.filter(e=>e.reciboOriginal!==null).map(e=>e.id);
   if(previo&&(previo.huella!==v.huella||m.originalRaw!==null&&m.originalRaw!==orig))throw falla("Otra copia ocupa el destino; no se reemplazan originales");
   if(previo?.estado==="INSTALADA"){
    const c=await cargar(token,vigente);if(!conserva(c.p,v.d)||!estable(c,vigente))throw falla("El destino no conserva la misma copia");return{yaRecuperada:true,porVerificar:c.instalacion.marca.porVerificar.length};
   }
   if(!previo&&(rootAntes!==null||observados.has(u))||previo?.estado==="INCIERTA"&&rootAntes!==null&&rootAntes!==v.p.diarioOriginal)throw falla("Usa otra pestaña vacía; no se combina ni sobrescribe el diario");
   const vistos=new Map([[k,rootAntes],[m.key,m.raw],[m.originalKey,m.originalRaw]]),estableDestino=()=>vigente()&&owner(token)===u&&[...vistos].every(([a,b])=>almacenamiento.getItem(a)===b);
   function poner(a,b){if(!estableDestino())throw falla("Destino cambió durante instalación");try{almacenamiento.setItem(a,b);if(almacenamiento.getItem(a)!==b)throw Error();vistos.set(a,b);if(!estableDestino())throw Error();}catch{verificados.delete(u);marcasVerificadas.delete(u);cambio();throw falla("Instalación incompleta; conserva archivo y completa la misma copia");}cambio();}
   const marca={version:1,usuarioId:u,huella:v.huella,estado:"INCIERTA",porVerificar};
   poner(m.key,serial(marca));marcasObservadas.add(u);if(m.originalRaw===null)poner(m.originalKey,orig);if(rootAntes===null)poner(k,v.p.diarioOriginal);observados.add(u);
   if(!estableDestino())throw falla("Instalación cambió antes de confirmar");poner(m.key,serial({...marca,estado:"INSTALADA"}));await cargar(token,vigente);return{yaRecuperada:false,porVerificar:porVerificar.length};
  }
  return{leer,preparar,prepararCierre,verificarCierre,recuperarCierreServidor,confirmar,estado,extraer,planRecuperacion,recuperar};

 }
 const api={crear,validarPlan,validarCierre};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.DiarioCicloTarjetaPersonal=api;
})(typeof window!=="undefined"?window:globalThis);
