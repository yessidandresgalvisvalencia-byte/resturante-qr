export type PublishRequest = Readonly<{
  fileId: string;
  digest: string;
  expectedVersion: number;
  operationId: string;
}>;

export type RequestError =
  | "INVALID_REQUEST"
  | "INVALID_FILE_ID"
  | "INVALID_DIGEST"
  | "INVALID_VERSION"
  | "INVALID_OPERATION";

export type Result =
  | { ok: true; value: PublishRequest }
  | { ok: false; error: RequestError };

const identifier = /^[a-z0-9_-]{1,64}$/;
const digest = /^[a-f0-9]{64}$/;
const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

export function parsePublish(input: unknown): Result {
  if (
    typeof input !== "object" ||
    input === null ||
    Array.isArray(input)
  ) {
    return { ok: false, error: "INVALID_REQUEST" };
  }

  const v = input as Record<string, unknown>;
  const fields = [
    "fileId",
    "digest",
    "expectedVersion",
    "operationId"
  ];

  const keys = Reflect.ownKeys(v);

  if (
    keys.length !== fields.length ||
    fields.some(
      k => !Object.prototype.hasOwnProperty.call(v, k)
    )
  ) {
    return { ok: false, error: "INVALID_REQUEST" };
  }

  if (
    typeof v.fileId !== "string" ||
    !identifier.test(v.fileId)
  ) {
    return { ok: false, error: "INVALID_FILE_ID" };
  }

  if (
    typeof v.digest !== "string" ||
    !digest.test(v.digest)
  ) {
    return { ok: false, error: "INVALID_DIGEST" };
  }

  if (
    typeof v.expectedVersion !== "number" ||
    !Number.isSafeInteger(v.expectedVersion) ||
    v.expectedVersion < 0
  ) {
    return { ok: false, error: "INVALID_VERSION" };
  }

  if (
    typeof v.operationId !== "string" ||
    !uuid.test(v.operationId)
  ) {
    return { ok: false, error: "INVALID_OPERATION" };
  }

  return {
    ok: true,
    value: Object.freeze({
      fileId: v.fileId,
      digest: v.digest,
      expectedVersion: v.expectedVersion,
      operationId: v.operationId
    })
  };
}

export function parsePublishJSON(raw: string): Result {
  if (raw.length > 4096) {
    return { ok: false, error: "INVALID_REQUEST" };
  }

  try {
    return parsePublish(JSON.parse(raw));
  } catch {
    return { ok: false, error: "INVALID_REQUEST" };
  }
}
