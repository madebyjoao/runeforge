#!/bin/sh
# Serves dist/ on port 8140 for the browser tests (survives rebuilds).
cd "$(dirname "$0")/.." && exec python3 -m http.server ${PORT:-8140} --directory "$(pwd)/dist" >/dev/null 2>&1
