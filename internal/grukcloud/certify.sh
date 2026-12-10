#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ $# -ne 0 ]]; then
  echo "INVALID_ARGUMENTS" >&2
  exit 2
fi

BASE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
API="$BASE/api"
ROOT="$(cd "$BASE/../.." && pwd -P)"

BUILD="$(mktemp -d)"
trap 'rm -rf -- "$BUILD"' EXIT

export NODE_ENV=test

python3 "$BASE/validate_policy.py" \
  "$BASE/cloud-policy.yaml" --self-test

tsc --strict --noEmitOnError \
  --target ES2022 \
  --module CommonJS \
  --lib ES2022,DOM \
  --outDir "$BUILD/cjs" \
  "$API/dashboard.ts" \
  "$API/offline.ts"

tsc --strict --noEmitOnError \
  --target ES2022 \
  --module ES2022 \
  --lib ES2022,DOM \
  --outDir "$BUILD/esm" \
  "$API/dashboard.ts"

cmp "$BUILD/esm/dashboard.js" \
  "$ROOT/public/gruk-cloud-dashboard.js"

cmp "$API/dashboard.css" \
  "$ROOT/public/gruk-cloud-dashboard.css"

echo "PASS PUBLIC_ASSET_REPRODUCIBLE"

node --check "$ROOT/public/admin.js"

node "$API/dashboard.test.cjs" \
  "$BUILD/cjs/dashboard.js" |
  tee "$BUILD/dashboard.txt"

node "$API/offline.test.cjs" \
  "$BUILD/cjs/offline.js" |
  tee "$BUILD/offline.txt"

python3 - "$BUILD" <<'PY'
import sys
from pathlib import Path

root=Path(sys.argv[1])

expected={
 "dashboard.txt":{
    "PANEL_RENDER",
    "CAPACITY_CALCULATION",
    "SYNTHETIC_LABEL",
    "CUSTODY_NOT_FAKED",
    "NEGATIVE_CAPACITY_REJECTED",
    "ZERO_QUOTA_REJECTED",
    "INVALID_PERFORMANCE_REJECTED",
    "UNVERIFIED_BACKUP_REJECTED",
    "OVER_QUOTA_ALERT",
    "UNKNOWN_DATA_NOT_FABRICATED",
    "UNTRUSTED_CONTENT_REJECTED",
    "INVALID_SNAPSHOT_FAIL_CLOSED"
 },
 "offline.txt":{
    "QUEUE_INSERT",
    "QUEUE_DEDUP_32",
    "SECRET_NOT_PERSISTED",
    "CONFLICT_REJECTED",
    "TENANT_SCOPE",
    "USER_SCOPE",
    "PAGE_RELOAD_PERSISTENCE",
    "INVALID_ACK_REJECTED",
    "OFFLINE_WRITE",
    "CONFLICT_PERSISTED",
    "ACK_REMOVES_ONLY_CONFIRMED"
 }
}

for name,required in expected.items():
    actual=[
        x[5:] for x in
        (root/name).read_text().splitlines()
        if x.startswith("PASS ")
    ]

    if len(actual)!=len(required) or set(actual)!=required:
        raise SystemExit("CERTIFICATION_INCOMPLETE: "+name)

print("PASS WEB_CERTIFICATION_COMPLETE")
PY

echo "GRUK_CLOUD_WEB_POLICY_CERTIFICATION_OK"
