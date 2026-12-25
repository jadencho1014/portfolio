#!/usr/bin/env bash
# Optional: bundle js/ and style.css into dist/ with esbuild. The site also runs unbundled.
set -e; cd "$(dirname "$0")/.."
E="npx --yes esbuild@0.25"
$E js/main.js --bundle --format=esm --external:three --external:'three/addons/*' --minify --target=es2022 --outfile=dist/app.js --log-level=warning
$E style.css --minify --outfile=dist/style.css --log-level=warning
sed 's#src="js/main.js"#src="app.js"#' index.html > dist/index.html
cp -r img dist/ 2>/dev/null || true
