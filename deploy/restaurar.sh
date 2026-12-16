#!/bin/sh
# Restaura um backup: sh deploy/restaurar.sh backups/radar-20261216-030000.sql.gz
# ATENÇÃO: sobrescreve o banco atual. Pare a API antes: docker compose stop api
set -eu
[ -f "${1:-}" ] || { echo "uso: $0 caminho/do/backup.sql.gz"; exit 1; }
gunzip -c "$1" | docker compose exec -T db psql -U radar -d radar -v ON_ERROR_STOP=1
echo "restaurado. Suba a API: docker compose start api"
