import { parsePublish, PublishRequest } from "./contracts";

export type Role =
  | "owner"
  | "admin"
  | "operator"
  | "viewer";

export type Action =
  | "read"
  | "publish"
  | "audit"
  | "configure";

export interface Session {
  readonly userId: string;
  readonly tenantId: string;
  readonly role: Role;
  readonly expiresAt: number;
  readonly revoked: boolean;
}

export interface Principal {
  readonly userId: string;
  readonly tenantId: string;
  readonly role: Role;
}

export type SessionResolver =
  (token: string) => Promise<Session | null>;

export interface PublishPort {
  publish(
    principal: Principal,
    request: PublishRequest
  ): Promise<number>;
}

const identifier = /^[a-z0-9_-]{1,64}$/;

const permissions: Readonly<
  Record<Role, readonly Action[]>
> = Object.freeze({
  owner: Object.freeze<Action[]>([
    "read", "publish", "audit", "configure"
  ]),
  admin: Object.freeze<Action[]>([
    "read", "publish", "audit"
  ]),
  operator: Object.freeze<Action[]>([
    "read", "publish"
  ]),
  viewer: Object.freeze<Action[]>(["read"])
});

export class AccessError extends Error {
  constructor(
    public readonly code:
      | "UNAUTHENTICATED"
      | "FORBIDDEN"
      | "INVALID_REQUEST"
      | "BACKEND_UNAVAILABLE"
  ) {
    super(code);
  }
}

export async function authorize(
  token: string,
  action: Action,
  resolve: SessionResolver
): Promise<Principal> {
  if (
    typeof token !== "string" ||
    token.length < 32 ||
    token.length > 512
  ) {
    throw new AccessError("UNAUTHENTICATED");
  }

  let session: Session | null;

  try {
    session = await resolve(token);
  } catch {
    throw new AccessError("BACKEND_UNAVAILABLE");
  }

  if (
    !session ||
    session.revoked !== false ||
    !Number.isSafeInteger(session.expiresAt) ||
    session.expiresAt <= Date.now() ||
    typeof session.userId !== "string" ||
    typeof session.tenantId !== "string" ||
    !identifier.test(session.userId) ||
    !identifier.test(session.tenantId)
  ) {
    throw new AccessError("UNAUTHENTICATED");
  }

  if (
    !Object.prototype.hasOwnProperty.call(
      permissions, session.role
    ) ||
    !permissions[session.role].includes(action)
  ) {
    throw new AccessError("FORBIDDEN");
  }

  return Object.freeze({
    userId: session.userId,
    tenantId: session.tenantId,
    role: session.role
  });
}

export async function publishVersion(
  token: string,
  input: unknown,
  resolve: SessionResolver,
  port: PublishPort
): Promise<number> {
  const principal = await authorize(
    token, "publish", resolve
  );

  const parsed = parsePublish(input);

  if (!parsed.ok) {
    throw new AccessError("INVALID_REQUEST");
  }

  let version: number;

  try {
    version = await port.publish(
      principal, parsed.value
    );
  } catch {
    throw new AccessError("BACKEND_UNAVAILABLE");
  }

  if (
    !Number.isSafeInteger(version) ||
    version < 1 ||
    version !== parsed.value.expectedVersion + 1
  ) {
    throw new AccessError("BACKEND_UNAVAILABLE");
  }

  return version;
}
