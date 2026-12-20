#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
cluster=$(mktemp -d)
export QR_TEST_PORT=$(( 30000 + RANDOM ))
trap 'pg_ctl -D "$cluster" -m immediate stop >/dev/null || true; rm -rf "$cluster"' EXIT
initdb -D "$cluster" --auth=trust --no-locale -E UTF8 >/dev/null
pg_ctl -D "$cluster" -o "-h 127.0.0.1 -p $QR_TEST_PORT -k /tmp" -l "$cluster/log" start
createdb -h 127.0.0.1 -p "$QR_TEST_PORT" qr_expiration_test
pnpm exec tsx --test scripts/test-qr-expiration.ts
