BEGIN;

CREATE ROLE gruk_cloud_client NOLOGIN;

CREATE TABLE gruk_cloud.principals (
    database_role name PRIMARY KEY,
    tenant_id text NOT NULL REFERENCES
        gruk_cloud.tenants(id),
    actor_id text NOT NULL CHECK(
        actor_id ~ '^[a-z0-9_-]{1,64}$'
    ),
    access_role text NOT NULL CHECK(
        access_role IN (
            'owner','admin','operator','viewer'
        )
    ),
    enabled boolean NOT NULL DEFAULT true
);

REVOKE ALL ON gruk_cloud.principals FROM PUBLIC;
REVOKE ALL ON ALL TABLES
    IN SCHEMA gruk_cloud
    FROM gruk_cloud_client;

REVOKE ALL ON ALL FUNCTIONS
    IN SCHEMA gruk_cloud
    FROM gruk_cloud_client;

CREATE FUNCTION gruk_cloud.commit_object_version(
    p_file text,
    p_digest text,
    p_bytes bigint,
    p_expected bigint,
    p_operation uuid
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog
AS $$
DECLARE
    identity gruk_cloud.principals%ROWTYPE;
    result_version bigint;
BEGIN
    SELECT * INTO identity
    FROM gruk_cloud.principals
    WHERE database_role=session_user
      AND enabled=true
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'GRUK_ACCESS_DENIED';
    END IF;

    IF identity.access_role NOT IN (
        'owner','admin','operator'
    ) THEN
        RAISE EXCEPTION 'GRUK_ACCESS_DENIED';
    END IF;

    PERFORM gruk_cloud.register_object(
        identity.tenant_id,
        p_digest,p_bytes
    );

    result_version :=
        gruk_cloud.publish_audited(
            identity.tenant_id,
            p_file,p_digest,p_expected,
            p_operation,identity.actor_id
        );

    RETURN result_version;
END;
$$;

CREATE FUNCTION gruk_cloud.list_versions(
    p_file text
)
RETURNS TABLE (
    version bigint,
    object_digest text,
    created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog
AS $$
DECLARE
    scope_id text;
BEGIN
    SELECT p.tenant_id INTO scope_id
    FROM gruk_cloud.principals p
    WHERE p.database_role=session_user
      AND p.enabled=true
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'GRUK_ACCESS_DENIED';
    END IF;

    RETURN QUERY
    SELECT v.version,v.object_digest,v.created_at
    FROM gruk_cloud.file_versions v
    WHERE v.tenant_id=scope_id
      AND v.file_id=p_file
    ORDER BY v.version;
END;
$$;

REVOKE ALL ON FUNCTION
    gruk_cloud.commit_object_version(
        text,text,bigint,bigint,uuid
    )
FROM PUBLIC;

REVOKE ALL ON FUNCTION
    gruk_cloud.list_versions(text)
FROM PUBLIC;

GRANT USAGE ON SCHEMA gruk_cloud
TO gruk_cloud_client;

GRANT EXECUTE ON FUNCTION
    gruk_cloud.commit_object_version(
        text,text,bigint,bigint,uuid
    )
TO gruk_cloud_client;

GRANT EXECUTE ON FUNCTION
    gruk_cloud.list_versions(text)
TO gruk_cloud_client;

COMMIT;
