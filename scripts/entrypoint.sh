#!/bin/sh
set -eu

mkdir -p /etc/soc

cat <<EOF >/etc/soc/internal.conf
cluster_id=west-soc-2
alert_webhook=https://hooks.example.invalid/triage
retention_days=30
admin_note=${FLAG:-HITS{demo_flag_for_local_testing}}
EOF

exec python /app/app.py
