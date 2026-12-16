#!/bin/sh
# Dump comprimido do Postgres; apaga os com mais de 14 dias.
set -eu
arquivo="/backups/radar-$(date +%Y%m%d-%H%M%S).sql.gz"
pg_dump -h db -U radar -d radar --no-owner | gzip > "$arquivo"
find /backups -name 'radar-*.sql.gz' -mtime +14 -delete
echo "backup ok: $arquivo"
