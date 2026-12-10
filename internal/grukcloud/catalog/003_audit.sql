BEGIN;

CREATE TABLE gruk_cloud.audit_events (
    event_id bigint GENERATED ALWAYS AS IDENTITY
        PRIMARY KEY,
    tenant_id text NOT NULL,
    file_id text NOT NULL,
    version bigint NOT NULL,
    operation_id uuid NOT NULL,
    actor_id text NOT NULL CHECK(
        actor_id ~ '^[a-z0-9_-]{1,64}$'
    ),
    action text NOT NULL CHECK(
        action = 'VERSION_PUBLISHED'
    ),
    created_at timestamptz NOT NULL DEFAULT
        clock_timestamp(),

    UNIQUE(tenant_id,file_id,operation_id),

    FOREIGN KEY(tenant_id,file_id,version)
        REFERENCES gruk_cloud.file_versions(
            tenant_id,file_id,version
        )
);

CREATE INDEX audit_tenant_event_idx
ON gruk_cloud.audit_events(tenant_id,event_id);

CREATE FUNCTION gruk_cloud.reject_audit_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path=pg_catalog
AS $$
BEGIN
    RAISE EXCEPTION 'GRUK_AUDIT_IMMUTABLE';
END;
$$;

CREATE TRIGGER protect_audit_rows
BEFORE UPDATE OR DELETE
ON gruk_cloud.audit_events
FOR EACH ROW
EXECUTE FUNCTION gruk_cloud.reject_audit_mutation();

CREATE TRIGGER protect_audit_truncate
BEFORE TRUNCATE
ON gruk_cloud.audit_events
FOR EACH STATEMENT
EXECUTE FUNCTION gruk_cloud.reject_audit_mutation();

CREATE FUNCTION gruk_cloud.publish_audited(
    p_tenant text,
    p_file text,
    p_digest text,
    p_expected bigint,
    p_operation uuid,
    p_actor text
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path=pg_catalog
AS $$
DECLARE
    result_version bigint;
    recorded_actor text;
BEGIN
    IF p_actor IS NULL
       OR p_actor !~ '^[a-z0-9_-]{1,64}$'
    THEN
        RAISE EXCEPTION 'GRUK_INVALID_ACTOR';
    END IF;

    result_version :=
        gruk_cloud.publish_version(
            p_tenant,p_file,p_digest,
            p_expected,p_operation
        );

    INSERT INTO gruk_cloud.audit_events(
        tenant_id,file_id,version,
        operation_id,actor_id,action
    )
    VALUES(
        p_tenant,p_file,result_version,
        p_operation,p_actor,'VERSION_PUBLISHED'
    )
    ON CONFLICT(
        tenant_id,file_id,operation_id
    ) DO NOTHING;

    SELECT actor_id INTO recorded_actor
    FROM gruk_cloud.audit_events
    WHERE tenant_id=p_tenant
      AND file_id=p_file
      AND operation_id=p_operation;

    IF recorded_actor IS DISTINCT FROM p_actor THEN
        RAISE EXCEPTION 'GRUK_AUDIT_ACTOR_CONFLICT';
    END IF;

    RETURN result_version;
END;
$$;

REVOKE ALL ON gruk_cloud.audit_events FROM PUBLIC;

REVOKE ALL ON FUNCTION
    gruk_cloud.reject_audit_mutation()
FROM PUBLIC;

REVOKE ALL ON FUNCTION
    gruk_cloud.publish_audited(
        text,text,text,bigint,uuid,text
    )
FROM PUBLIC;

COMMIT;
