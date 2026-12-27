#!/bin/sh
# build.sh ESBUILD: needs three 0.188 on NODE_PATH
cd "$(dirname "$0")" && "$1" objects.js --bundle --minify --format=esm --outfile=objects.bundle.js
