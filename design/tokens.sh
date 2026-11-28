#!/usr/bin/env bash
# Writes src/app/tokens.css from the design file (design/amor.fig): the design is the source of truth.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export NODE_NO_WARNINGS=1
{
  echo "/* GENERATED from design/amor.fig by design/tokens.sh. Do not edit by hand: change the design, then run pnpm design:tokens. */"
  openpencil tokens "$ROOT/design/amor.fig" --collection Primitives --format css
  openpencil tokens "$ROOT/design/amor.fig" --collection Color --format css
} > "$ROOT/src/app/tokens.css"
echo "wrote src/app/tokens.css"
