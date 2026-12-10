BEGIN;

CREATE TABLE gruk_cloud.files (
    tenant_id text NOT NULL REFERENCES
        gruk_cloud.tenants(id),
    file_id text NOT NULL CHECK(
        file_id ~ '^[a-z0-9_-]{1,64}$'
    ),
    current_version bigint NOT NULL DEFAULT 0
        CHECK(current_version>=0),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY(tenant_id,file_id)
);

CREATE TABLE gruk_cloud.file_versions (
    tenant_id text NOT NULL,
    file_id text NOT NULL,
    version bigint NOT NULL CHECK(version>0),
    object_digest text NOT NULL,
    operation_id uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),

    PRIMARY KEY(tenant_id,file_id,version),

    UNIQUE(tenant_id,file_id,operation_id),

    FOREIGN KEY(tenant_id,file_id)
        REFERENCES gruk_cloud.files(
            tenant_id,file_id
        ),

    FOREIGN KEY(tenant_id,object_digest)
        REFERENCES gruk_cloud.objects(
            tenant_id,digest
        )
);

CREATE FUNCTION gruk_cloud.publish_version(
    p_tenant text,
    p_file text,
    p_digest text,
    p_expected bigint,
    p_operation uuid
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $$
DECLARE
    actual bigint;
    previous_version bigint;
    previous_digest text;
BEGIN
    IF p_tenant IS NULL
       OR p_file IS NULL
       OR p_digest IS NULL
       OR p_expected IS NULL
       OR p_operation IS NULL
       OR p_expected<0
       OR p_tenant !~ '^[a-z0-9_-]{1,64}$'
       OR p_file !~ '^[a-z0-9_-]{1,64}$'
       OR p_digest !~ '^[a-f0-9]{64}$'
    THEN
        RAISE EXCEPTION 'GRUK_INVALID_VERSION';
    END IF;

    PERFORM 1 FROM gruk_cloud.objects
    WHERE tenant_id=p_tenant
      AND digest=p_digest;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'GRUK_UNKNOWN_OBJECT';
    END IF;

    INSERT INTO gruk_cloud.files(
        tenant_id,file_id
    )
    VALUES(p_tenant,p_file)
    ON CONFLICT(tenant_id,file_id) DO NOTHING;

    SELECT current_version INTO actual
    FROM gruk_cloud.files
    WHERE tenant_id=p_tenant
      AND file_id=p_file
    FOR UPDATE;

    SELECT version,object_digest
    INTO previous_version,previous_digest
    FROM gruk_cloud.file_versions
    WHERE tenant_id=p_tenant
      AND file_id=p_file
      AND operation_id=p_operation;

    IF FOUND THEN
        IF previous_digest<>p_digest
           OR previous_version-1<>p_expected
        THEN
            RAISE EXCEPTION 'GRUK_OPERATION_CONFLICT';
        END IF;

        RETURN previous_version;
    END IF;

    IF actual<>p_expected THEN
        RAISE EXCEPTION 'GRUK_VERSION_CONFLICT';
    END IF;

    INSERT INTO gruk_cloud.file_versions(
        tenant_id,file_id,version,
        object_digest,operation_id
    )
    VALUES(
        p_tenant,p_file,actual+1,
        p_digest,p_operation
    );

    UPDATE gruk_cloud.files
    SET current_version=actual+1
    WHERE tenant_id=p_tenant
      AND file_id=p_file;

    RETURN actual+1;
END;
$$;

REVOKE ALL ON gruk_cloud.files FROM PUBLIC;
REVOKE ALL ON gruk_cloud.file_versions FROM PUBLIC;

REVOKE ALL ON FUNCTION
    gruk_cloud.publish_version(
        text,text,text,bigint,uuid
    )
    FROM PUBLIC;

COMMIT;
