#!/bin/sh
# Serves dist/ on port 8140 for the browser tests.
cd "$(dirname "$0")/../dist" && exec python3 -m http.server ${PORT:-8140} >/dev/null 2>&1
