BEGIN;

CREATE SCHEMA gruk_cloud;

CREATE TABLE gruk_cloud.tenants (
    id text PRIMARY KEY CHECK(
        id ~ '^[a-z0-9_-]{1,64}$'
    ),
    quota_bytes bigint NOT NULL CHECK(
        quota_bytes > 0
    ),
    used_bytes bigint NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK(used_bytes BETWEEN 0 AND quota_bytes)
);

CREATE TABLE gruk_cloud.objects (
    tenant_id text NOT NULL REFERENCES
        gruk_cloud.tenants(id),
    digest text NOT NULL CHECK(
        digest ~ '^[a-f0-9]{64}$'
    ),
    bytes bigint NOT NULL CHECK(
        bytes BETWEEN 1 AND 67108864
    ),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY(tenant_id,digest)
);

CREATE FUNCTION gruk_cloud.register_object(
    p_tenant text,
    p_digest text,
    p_bytes bigint
)
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $$
DECLARE
    current_used bigint;
    current_quota bigint;
    existing_bytes bigint;
BEGIN
    IF p_tenant IS NULL
       OR p_digest IS NULL
       OR p_bytes IS NULL
       OR p_tenant !~ '^[a-z0-9_-]{1,64}$'
       OR p_digest !~ '^[a-f0-9]{64}$'
       OR p_bytes NOT BETWEEN 1 AND 67108864
    THEN
        RAISE EXCEPTION 'GRUK_INVALID_OBJECT';
    END IF;

    SELECT used_bytes,quota_bytes
    INTO current_used,current_quota
    FROM gruk_cloud.tenants
    WHERE id=p_tenant
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'GRUK_UNKNOWN_TENANT';
    END IF;

    SELECT bytes INTO existing_bytes
    FROM gruk_cloud.objects
    WHERE tenant_id=p_tenant
      AND digest=p_digest;

    IF FOUND THEN
        IF existing_bytes<>p_bytes THEN
            RAISE EXCEPTION 'GRUK_OBJECT_CONFLICT';
        END IF;
        RETURN 'EXISTS';
    END IF;

    IF p_bytes>current_quota-current_used THEN
        RAISE EXCEPTION 'GRUK_QUOTA_EXCEEDED';
    END IF;

    INSERT INTO gruk_cloud.objects(
        tenant_id,digest,bytes
    )
    VALUES(p_tenant,p_digest,p_bytes);

    UPDATE gruk_cloud.tenants
    SET used_bytes=used_bytes+p_bytes
    WHERE id=p_tenant;

    RETURN 'CREATED';
END;
$$;

REVOKE ALL ON SCHEMA gruk_cloud FROM PUBLIC;
REVOKE ALL ON ALL TABLES
    IN SCHEMA gruk_cloud FROM PUBLIC;
REVOKE ALL ON FUNCTION
    gruk_cloud.register_object(text,text,bigint)
    FROM PUBLIC;

COMMIT;
