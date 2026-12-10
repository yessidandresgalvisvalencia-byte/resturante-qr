export type CloudSnapshot = Readonly<{
  environment: "synthetic" | "production";
  observedAt: string;
  usedBytes: number | null;
  quotaBytes: number | null;
  healthy: boolean | null;
  lastVerifiedBackup: string | null;
  independentCustody: boolean;
  bytesPerSecond: number | null;
}>;

function validNumber(value: unknown): boolean {
  return value===null || (
    typeof value==="number" &&
    Number.isFinite(value) &&
    value>=0
  );
}

function validDate(value: unknown): boolean {
  return typeof value==="string" &&
    Number.isFinite(Date.parse(value));
}

export function validateSnapshot(
  value: unknown
): CloudSnapshot {
  if (!value || typeof value!=="object")
    throw Error("INVALID_SNAPSHOT");

  const s=value as CloudSnapshot;

  if (
    !["synthetic","production"].includes(s.environment) ||
    !validDate(s.observedAt) ||
    !validNumber(s.usedBytes) ||
    !validNumber(s.quotaBytes) ||
    !validNumber(s.bytesPerSecond) ||
    !(s.healthy===null || typeof s.healthy==="boolean") ||
    typeof s.independentCustody!=="boolean" ||
    !(s.lastVerifiedBackup===null ||
      validDate(s.lastVerifiedBackup))
  ) throw Error("INVALID_SNAPSHOT");

  if (
    s.usedBytes!==null &&
    !Number.isSafeInteger(s.usedBytes)
  ) throw Error("INVALID_CAPACITY");

  if (
    s.quotaBytes!==null &&
    (!Number.isSafeInteger(s.quotaBytes) ||
     s.quotaBytes<=0)
  ) throw Error("INVALID_QUOTA");

  if (
    s.lastVerifiedBackup!==null &&
    Date.parse(s.lastVerifiedBackup)>
    Date.parse(s.observedAt)
  ) throw Error("INVALID_BACKUP_DATE");

  if (
    s.environment==="production" &&
    s.lastVerifiedBackup!==null &&
    !s.independentCustody
  ) throw Error("UNVERIFIED_PRODUCTION_BACKUP");

  return Object.freeze({
    environment:s.environment,
    observedAt:s.observedAt,
    usedBytes:s.usedBytes,
    quotaBytes:s.quotaBytes,
    healthy:s.healthy,
    lastVerifiedBackup:s.lastVerifiedBackup,
    independentCustody:s.independentCustody,
    bytesPerSecond:s.bytesPerSecond
  });
}

function bytes(value:number|null):string {
  if(value===null)return "Sin datos";
  return new Intl.NumberFormat("es-CO",{
    maximumFractionDigits:2
  }).format(value/1048576)+" MiB";
}

export function renderCloudDashboard(
  container:HTMLElement,
  input:unknown
):void {
  const root=document.createElement("section");
  root.className="gruk-cloud-panel";

  function text(
    parent:HTMLElement,
    tag:string,
    value:string,
    className=""
  ):HTMLElement {
    const node=document.createElement(tag);
    node.textContent=value;
    node.className=className;
    parent.appendChild(node);
    return node;
  }

  text(root,"h2","GRUK Cloud");

  let s:CloudSnapshot;

  try {
    s=validateSnapshot(input);
  } catch {
    text(root,"p",
      "Información operativa no disponible.",
      "gruk-cloud-warning"
    );
    container.replaceChildren(root);
    return;
  }

  const synthetic=s.environment==="synthetic";

  text(root,"p",
    synthetic
    ? "Entorno de pruebas. No contiene datos productivos."
    : "Información operativa empresarial.",
    synthetic?"gruk-cloud-warning":""
  );

  const grid=document.createElement("div");
  grid.className="gruk-cloud-grid";
  root.appendChild(grid);

  function card(label:string,value:string):void {
    const item=document.createElement("article");
    item.className="gruk-cloud-card";
    text(item,"h3",label);
    text(item,"p",value,"gruk-cloud-value");
    grid.appendChild(item);
  }

  card("Almacenamiento utilizado",bytes(s.usedBytes));
  card("Cuota asignada",bytes(s.quotaBytes));

  const usage=s.usedBytes!==null && s.quotaBytes!==null
    ? (100*s.usedBytes/s.quotaBytes).toFixed(1)+" %"
    : "Sin datos";

  card("Utilización de capacidad",usage);

  card("Integridad",
    s.healthy===null?"Sin verificar":
    s.healthy?"Verificada":"Requiere revisión"
  );

  card("Custodia independiente",
    !synthetic&&s.independentCustody
      ?"Acreditada":"No acreditada"
  );

  card(
    synthetic?"Último respaldo de prueba":
      "Último respaldo verificado",
    s.lastVerifiedBackup??"Sin registro"
  );

  card("Rendimiento observado",
    s.bytesPerSecond===null?"Sin datos":
    (s.bytesPerSecond/1000000).toFixed(2)+" MB/s"
  );

  card("Fecha de observación",s.observedAt);

  if(s.usedBytes!==null && s.quotaBytes!==null &&
     s.usedBytes>s.quotaBytes){
    text(root,"p",
      "La capacidad utilizada supera la cuota asignada.",
      "gruk-cloud-warning"
    );
  }

  container.replaceChildren(root);
}
