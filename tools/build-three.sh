#!/bin/sh
# Rebuilds scripts/vendor/three.mjs: only the parts of three.js (MIT) the renderer uses, bundled and minified.
# Run from the repo's root; needs npm. Bump THREE to change the version, then run the render test.
set -e
THREE=0.187.0
T=$(mktemp -d)
cp tools/three-entry.mjs "$T/entry.mjs"
(cd "$T" && npm init -y >/dev/null && npm i -s three@$THREE esbuild@0.24.0 >/dev/null && npx esbuild entry.mjs --bundle --format=esm --minify --legal-comments=inline --outfile=three.mjs)
cp "$T/three.mjs" scripts/vendor/three.mjs
rm -rf "$T"
