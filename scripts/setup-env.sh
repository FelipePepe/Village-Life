#!/usr/bin/env bash
set -euo pipefail

read -rp "GitHub Client ID: " RAW

# Normalizar: trim espacios, tabs y saltos de línea
GITHUB_CLIENT_ID=$(echo "$RAW" | tr -d '[:space:]')

if [ -z "$GITHUB_CLIENT_ID" ]; then
  echo "Error: el valor está vacío"
  exit 1
fi

# Validar formato: GitHub Client IDs son alfanuméricos (Ov23li... o similar)
if ! echo "$GITHUB_CLIENT_ID" | grep -qE '^[A-Za-z0-9_-]{10,}$'; then
  echo "Advertencia: el valor no parece un Client ID válido de GitHub — continuando de todas formas"
fi

cat > "$(dirname "$0")/../.env.local" << EOF
# GitHub OAuth App — Device Flow (no client secret needed)
GITHUB_CLIENT_ID=$GITHUB_CLIENT_ID

# iron-session encryption key — must be at least 32 characters
SESSION_SECRET=7f3bce2d65b1eba37adae74355b65ebacab00274e40a098cbd0997f60e33c561
EOF

echo ".env.local creado → GITHUB_CLIENT_ID=${GITHUB_CLIENT_ID}"
