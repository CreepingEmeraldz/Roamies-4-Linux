#!/usr/bin/env bash
# Checks the web pages and the sidecar for names that are used but not defined. Run from anywhere; needs `npm ci` in this
# folder first. Copies the files next to the config (ESLint only checks files under the config's folder).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
show="${SHOWCASE:-$here/../../showcase}"
work="$here/work"
rm -rf "$work"; mkdir -p "$work/web" "$work/sidecar"
trap 'rm -rf "$work"' EXIT
cp "$show"/roamies/*.js "$show"/panel/*.js "$show"/onboarding/*.js "$work/web/" 2>/dev/null || cp "$show"/roamies/*.js "$show"/panel/*.js "$work/web/"
cp "$show"/tauri/sidecar/*.mjs "$work/sidecar/"
cp "$here/eslint.config.mjs" "$work/eslint.config.mjs"
cd "$here"
node node_modules/eslint/bin/eslint.js --config work/eslint.config.mjs --no-config-lookup work/web work/sidecar || { echo "lint: a name is used but never defined (see above)"; exit 1; }
echo "lint: ok"
