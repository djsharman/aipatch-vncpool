#!/usr/bin/env bash
# generate-cert.sh — produce a self-signed TLS cert for vncPool.
#
# Writes server.{crt,key} into ./certs/ by default (override with $CERT_DIR).
# Idempotent: skips if both files already exist.

set -euo pipefail
cd "$(dirname "$0")/.."

CERT_DIR="${CERT_DIR:-./certs}"
mkdir -p "$CERT_DIR"

CRT="$CERT_DIR/server.crt"
KEY="$CERT_DIR/server.key"

if [[ -f "$CRT" && -f "$KEY" ]]; then
  echo "cert already present at $CRT — skipping"
  exit 0
fi

openssl req -x509 -newkey rsa:2048 -nodes -days 825 \
  -keyout "$KEY" -out "$CRT" \
  -subj "/CN=localhost" \
  -addext "subjectAltName = DNS:localhost,IP:127.0.0.1" \
  >/dev/null 2>&1

# Key needs to be readable by the in-container node user (uid 1000 on the
# node:bookworm-slim base image). World-readable is fine for a self-signed
# localhost cert; tighten to a specific group on production hosts.
chmod 644 "$CRT"
chmod 644 "$KEY"

echo "wrote self-signed cert: $CRT"
echo "wrote self-signed key:  $KEY"
