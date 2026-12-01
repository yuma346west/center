#!/usr/bin/env bash
# 作品データのバックアップ（VPS 上で実行）
# 例: ./scripts/backup.sh
# 例: BACKUP_DIR=/var/backups/novel ./scripts/backup.sh

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
COMPOSE=(docker compose -f "$ROOT/docker-compose.prod.yml")
BACKUP_DIR="${BACKUP_DIR:-$ROOT/backups}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DEST="$BACKUP_DIR/db-$STAMP.json"

mkdir -p "$BACKUP_DIR"

"${COMPOSE[@]}" exec -T app node -e "
const fs = require('fs');
const src = process.env.DATA_DIR + '/db.json';
try {
  process.stdout.write(fs.readFileSync(src));
} catch (e) {
  if (e.code === 'ENOENT') process.stdout.write(JSON.stringify({ novels: [], episodes: [], memos: [], maps: [] }, null, 2));
  else throw e;
}
" >"$DEST"

# keep last 30 backups
ls -1t "$BACKUP_DIR"/db-*.json 2>/dev/null | tail -n +31 | xargs -r rm --

echo "Wrote $DEST"
