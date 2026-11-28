#!/usr/bin/env bash
# Rebuilds design/amor.fig from design/scripts/*.js with the OpenPencil CLI, then exports PNGs.
#   bash design/build.sh            # full rebuild from a blank file
#   bash design/build.sh 03-home    # run only scripts whose name starts with 03-home (on the existing file)
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
FIG="$DIR/amor.fig"
export NODE_USE_ENV_PROXY="${NODE_USE_ENV_PROXY:-1}" NODE_NO_WARNINGS=1
[ -f /root/.ccr/ca-bundle.crt ] && export NODE_EXTRA_CA_CERTS="${NODE_EXTRA_CA_CERTS:-/root/.ccr/ca-bundle.crt}"
ONLY="${1:-}"
if [ -z "$ONLY" ]; then
  TMP="$(mktemp -d)"; echo '<html><body></body></html>' > "$TMP/blank.html"
  openpencil import "$TMP/blank.html" -o "$FIG" >/dev/null; rm -rf "$TMP"
fi
for s in "$DIR"/scripts/[0-9]*.js; do
  name="$(basename "$s" .js)"
  [ -n "$ONLY" ] && [[ "$name" != "$ONLY"* ]] && continue
  echo "▶ $name"
  extra=""; [[ "$name" > "02" ]] && extra="$DIR/scripts/_screen.js"
  out="$( { printf 'const SITE = %s;\nconst APP = %s;\n' "$(cat "$DIR/../src/content/site.json")" "$(cat "$DIR/../src/content/app.json")"; [[ "$name" == 08* ]] && printf 'const PATTERNS = { light: "%s", dark: "%s" };\n' "$(base64 -w0 "$DIR/patterns/doodles-light.png")" "$(base64 -w0 "$DIR/patterns/doodles-dark.png")"; cat "$DIR/scripts/_prelude.js" $extra; echo; echo "return await (async () => {"; cat "$s"; echo; echo "})();"; } | openpencil eval "$FIG" --stdin -w --json 2>&1 )" || { echo "$out" | grep -v '^\s*at ' | tail -20; exit 1; }
  echo "$out" | grep -v "Written to" | tr -d '\n' | sed 's/  */ /g' | cut -c1-400; echo
done

# Export every top-level frame on the Website and App pages, plus the Design system page.
mkdir -p "$DIR/exports"
openpencil export "$FIG" --page "Design system" -o "$DIR/exports/design-system.png" >/dev/null
openpencil eval "$FIG" --json -c 'const out=[]; for (const p of figma.root.children) { if (p.name==="Design system") continue; await figma.setCurrentPageAsync(p); for (const n of p.children) if (n.type==="FRAME") out.push([n.id, n.name]); } return out;' 2>/dev/null \
  | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=s.slice(s.indexOf("["), s.lastIndexOf("]")+1);for(const [id,n] of JSON.parse(j)) console.log(id+"\t"+n.toLowerCase().replace(/[^a-z0-9]+/g,"-"));})' \
  | while IFS=$'\t' read -r id slug; do openpencil export "$FIG" --node "$id" -o "$DIR/exports/$slug.png" >/dev/null && echo "  exported $slug.png"; done
