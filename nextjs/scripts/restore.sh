#!/usr/bin/env bash
# バックアップから復元する（既存データは上書きされる）
# 例: ./scripts/restore.sh backups/db-20260101T000000Z.json

set -euo pipefail

if [[ $# -ne 1 ]]; then
  echo "Usage: $0 <backup.json>" >&2
  exit 1
fi

SRC="$(realpath "$1")"
if [[ ! -f "$SRC" ]]; then
  echo "File not found: $SRC" >&2
  exit 1
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
COMPOSE=(docker compose -f "$ROOT/docker-compose.prod.yml")

python3 - "$SRC" <<'PY'
import json, sys
json.load(open(sys.argv[1]))
print("backup JSON ok")
PY

echo "Restoring $SRC into the running app container..."
"${COMPOSE[@]}" exec -T app sh -c 'cat > "$DATA_DIR/db.json.tmp" && mv "$DATA_DIR/db.json.tmp" "$DATA_DIR/db.json"' <"$SRC"
"${COMPOSE[@]}" restart app
echo "Restored. App restarted."
