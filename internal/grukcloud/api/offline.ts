export type Pending = Readonly<{
  fileId: string;
  digest: string;
  expectedVersion: number;
  operationId: string;
}>;

type RecordEntry = Pending & {
  key: string;
  scope: string;
  state: "pending" | "conflict";
  createdAt: number;
};

const identifier = /^[a-z0-9_-]{1,64}$/;
const digestPattern = /^[a-f0-9]{64}$/;
const operationPattern =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

function validate(v: Pending): Pending {
  if (
    !v ||
    typeof v.fileId !== "string" ||
    !identifier.test(v.fileId) ||
    typeof v.digest !== "string" ||
    !digestPattern.test(v.digest) ||
    !Number.isSafeInteger(v.expectedVersion) ||
    v.expectedVersion < 0 ||
    v.expectedVersion >= Number.MAX_SAFE_INTEGER ||
    typeof v.operationId !== "string" ||
    !operationPattern.test(v.operationId)
  ) throw Error("INVALID_OPERATION");

  // Explicit projection: never persist tokens,
  // passwords or additional request properties.
  return Object.freeze({
    fileId: v.fileId,
    digest: v.digest,
    expectedVersion: v.expectedVersion,
    operationId: v.operationId
  });
}

function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve,reject)=>{
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>reject(r.error);
  });
}

function complete(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve,reject)=>{
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(tx.error ?? Error("TX_ABORT"));
    tx.onerror=()=>reject(tx.error);
  });
}

export class OfflineQueue {
  private constructor(
    private readonly db: IDBDatabase,
    private readonly scope: string
  ) {}

  static async open(
    tenant: string,user: string
  ): Promise<OfflineQueue> {
    if (!identifier.test(tenant)||!identifier.test(user))
      throw Error("INVALID_SCOPE");

    const r=indexedDB.open("gruk-cloud-queue-v1",1);

    r.onupgradeneeded=()=>{
      const table=r.result.createObjectStore(
        "operations",{keyPath:"key"}
      );
      table.createIndex("scope","scope");
    };

    const db=await request(r);
    db.onversionchange=()=>db.close();

    return new OfflineQueue(
      db,JSON.stringify([tenant,user])
    );
  }

  close(): void { this.db.close(); }

  private key(operationId: string): string {
    if (!operationPattern.test(operationId))
      throw Error("INVALID_OPERATION");
    return this.scope+":"+operationId;
  }

  async enqueue(value: Pending): Promise<void> {
    const v=validate(value);
    const tx=this.db.transaction("operations","readwrite");
    const done=complete(tx);
    const table=tx.objectStore("operations");

    try {
      const key=this.key(v.operationId);
      const old=await request<RecordEntry|undefined>(
        table.get(key)
      );

      if (old) {
        if (
          old.fileId!==v.fileId ||
          old.digest!==v.digest ||
          old.expectedVersion!==v.expectedVersion
        ) throw Error("OPERATION_CONFLICT");
      } else {
        await request(table.add({
          ...v,key,scope:this.scope,
          state:"pending",
          createdAt:Date.now()
        }));
      }

      await done;
    } catch(e) {
      try { tx.abort(); } catch {}
      await done.catch(()=>{});
      throw e;
    }
  }

  async list(): Promise<RecordEntry[]> {
    const tx=this.db.transaction("operations","readonly");
    const done=complete(tx);

    const rows=await request<RecordEntry[]>(
      tx.objectStore("operations")
        .index("scope").getAll(this.scope)
    );

    await done;

    return rows.sort((a,b)=>
      a.createdAt-b.createdAt ||
      a.operationId.localeCompare(b.operationId)
    );
  }

  async confirm(
    operationId: string,
    version: number
  ): Promise<void> {
    await this.update(operationId,version,false);
  }

  async markConflict(operationId: string): Promise<void> {
    await this.update(operationId,0,true);
  }

  private async update(
    operationId: string,
    version: number,
    conflict: boolean
  ): Promise<void> {
    const key=this.key(operationId);
    const tx=this.db.transaction("operations","readwrite");
    const done=complete(tx);
    const table=tx.objectStore("operations");

    try {
      const row=await request<RecordEntry|undefined>(
        table.get(key)
      );

      if (!row) throw Error("OPERATION_NOT_FOUND");

      if (conflict) {
        await request(table.put({...row,state:"conflict"}));
      } else {
        if (
          row.state!=="pending" ||
          !Number.isSafeInteger(version) ||
          version!==row.expectedVersion+1
        ) throw Error("INVALID_CONFIRMATION");

        await request(table.delete(key));
      }

      await done;
    } catch(e) {
      try {tx.abort();}catch{}
      await done.catch(()=>{});
      throw e;
    }
  }
}
