#!/bin/bash
# Makes Noha for the app, with the head of sculpt.py: shapes, coat in Blender, and models. It needs Blender 4.5 and `npm install`.
#   app/tools/noha/noha.sh WORK_FOLDER [size of the coat, 2048, or `keep` to leave the coat as it was: for changes in the bones or the nose]
#   godot --headless --path app -s res://setup/build_assets.gd -- noha && godot --headless --path app -s res://setup/build_colors.gd -- noha_color
# WORK_FOLDER is better inside Linux: the result is left in app/build/noha.
# The prototype is only read. BLENDER says where the program is.
set -eo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
WORK=$(mkdir -p "$1" && cd "$1" && pwd)
PROTOTYPE=${PROTOTYPE:-$HERE/../../../prototipo}
BLENDER=${BLENDER:-/mnt/c/Program Files/Blender Foundation/Blender 4.5/blender.exe}
mkdir -p "$WORK/tools/work" "$WORK/assets"
cp "$PROTOTYPE"/tools/{lod,pack,stamp}.mjs "$WORK/tools/"
cp "$PROTOTYPE/package.json" "$WORK/"
[ -d "$WORK/node_modules" ] || (cd "$WORK" && npm install --silent)
python3 "$HERE/sculpt.py" "$PROTOTYPE/tools" "$WORK/tools"
cd "$WORK"
if [ "$2" != keep ]; then
node tools/bake.mjs shapes
SCRIPT=$WORK/tools/noha.py
OUT=$WORK/tools/work
case "$BLENDER" in *.exe) SCRIPT=$(wslpath -w "$SCRIPT"); OUT=$(wslpath -w "$OUT");; esac
"$BLENDER" -b --factory-startup --python "$SCRIPT" -- "$OUT" "${2:-2048}" | grep -E "Error|error|GROWN|DONE"
fi
node tools/bake.mjs models | grep noha
MADE=$HERE/../../build/noha
mkdir -p "$MADE"
cp assets/noha.bin assets/noha.json "$MADE/"
cat > tools/coat.mjs <<'END'
import sharp from 'sharp';
const [from, to] = process.argv.slice(2);
await Promise.all([['color', 88], ['normal', 90]].map(([n, quality]) => sharp(`${from}/noha_${n}.png`).webp({ quality }).toFile(`${to}/noha_${n}.webp`)));
END
node tools/coat.mjs tools/work "$MADE"
cp "$MADE/noha_normal.webp" "$HERE/../../assets/"
