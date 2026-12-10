import re
import sys
from pathlib import Path

EXPECTED = {
    "version": "1",
    "product": "gruk-empresarial",
    "environment": "synthetic",
    "production_enabled": "false",
    "real_backup_enabled": "false",
    "real_credentials_enabled": "false",
    "external_listener_enabled": "false",
    "database_migration_enabled": "false",
    "independent_custody_required": "true",
    "tenant_isolation_required": "true",
    "site_scope_required": "true",
    "signed_manifest_required": "true",
    "encrypted_objects_required": "true",
    "additional_budget_cop": "0",
}

def validate(raw):
    if not isinstance(raw, str) or len(raw)>8192:
        raise ValueError("INVALID_POLICY_SIZE")

    policy={}

    for line in raw.splitlines():
        if not line.strip():
            continue

        match=re.fullmatch(
            r"([a-z_]+): ([a-z0-9-]+)",
            line
        )

        if not match:
            raise ValueError("UNSUPPORTED_POLICY_SYNTAX")

        key,value=match.groups()

        if key in policy:
            raise ValueError("DUPLICATE_POLICY_KEY")

        policy[key]=value

    if policy!=EXPECTED:
        raise ValueError("UNAUTHORIZED_POLICY")

    return policy

def self_test(raw):
    validate(raw)
    print("PASS VALID_POLICY")

    cases={
      "PRODUCTION_ACTIVATION_REJECTED":
        raw.replace(
          "production_enabled: false",
          "production_enabled: true"
        ),
      "REAL_BACKUP_REJECTED":
        raw.replace(
          "real_backup_enabled: false",
          "real_backup_enabled: true"
        ),
      "REAL_CREDENTIALS_REJECTED":
        raw.replace(
          "real_credentials_enabled: false",
          "real_credentials_enabled: true"
        ),
      "EXTERNAL_LISTENER_REJECTED":
        raw.replace(
          "external_listener_enabled: false",
          "external_listener_enabled: true"
        ),
      "DATABASE_MIGRATION_REJECTED":
        raw.replace(
          "database_migration_enabled: false",
          "database_migration_enabled: true"
        ),
      "ADDITIONAL_COST_REJECTED":
        raw.replace(
          "additional_budget_cop: 0",
          "additional_budget_cop: 1"
        ),
      "DUPLICATE_KEY_REJECTED":
        raw+"\nversion: 1\n",
      "UNKNOWN_KEY_REJECTED":
        raw+"\nunknown_setting: true\n",
      "MISSING_KEY_REJECTED":
        raw.replace("version: 1\n",""),
      "CUSTODY_BYPASS_REJECTED":
        raw.replace(
          "independent_custody_required: true",
          "independent_custody_required: false"
        ),
      "TENANT_BYPASS_REJECTED":
        raw.replace(
          "tenant_isolation_required: true",
          "tenant_isolation_required: false"
        ),
      "SITE_BYPASS_REJECTED":
        raw.replace(
          "site_scope_required: true",
          "site_scope_required: false"
        ),
      "ENCRYPTION_BYPASS_REJECTED":
        raw.replace(
          "encrypted_objects_required: true",
          "encrypted_objects_required: false"
        ),
      "SIGNATURE_BYPASS_REJECTED":
        raw.replace(
          "signed_manifest_required: true",
          "signed_manifest_required: false"
        )
    }

    for name,value in cases.items():
        try:
            validate(value)
        except ValueError:
            print("PASS "+name)
        else:
            raise RuntimeError(name)

if __name__=="__main__":
    if len(sys.argv) not in (2,3):
        raise SystemExit("INVALID_ARGUMENTS")

    if len(sys.argv)==3 and sys.argv[2]!="--self-test":
        raise SystemExit("INVALID_ARGUMENTS")

    raw=Path(sys.argv[1]).read_text()
    validate(raw)

    if len(sys.argv)==3:
        self_test(raw)

    print("GRUK_CLOUD_POLICY_VALID")
