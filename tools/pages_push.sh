#!/bin/sh
# Builds and pushes the playable game to the public repo madebyjoao/runeforge-play (GitHub Pages).
set -e
cd "$(dirname "$0")/.."
npm run build >/dev/null
VER=$(grep -o 'app.js?v=[a-f0-9]*' dist/index.html | cut -d= -f2)
P=/home/claude/runeforge-play
if [ ! -d "$P/.git" ]; then mkdir -p "$P" && cd "$P" && git init -q -b main && git remote add origin https://github.com/madebyjoao/runeforge-play.git && (git fetch -q --depth 1 origin main 2>/dev/null && git reset -q origin/main || true) && cd - >/dev/null; fi
find "$P" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -r dist/* "$P/"
touch "$P/.nojekyll"
cd "$P" && git add -A && (git commit -qm "Release $VER" || true) && git -c push.negotiate=true push -q -u origin HEAD:main
echo "pushed $VER"
