#!/bin/bash
# Makes Loki for the app, after his photos: shape, coat in Blender, and models. It needs Blender 4.5 and `npm install`.
#   app/tools/loki/loki.sh WORK_FOLDER [size of the coat, 2048, or `keep` to leave the coat as it was]
#   godot --headless --path app -s res://setup/build_assets.gd -- loki && godot --headless --path app -s res://setup/build_colors.gd -- loki_color
#   godot --headless --path app -s res://setup/build_scarf.gd && godot --headless --path app -s res://setup/build_statue.gd
# WORK_FOLDER is better inside Linux: the result is left in app/build/loki. The prototype is only read. BLENDER says where the program is.
set -eo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
WORK=$(mkdir -p "$1" && cd "$1" && pwd)
PROTOTYPE=${PROTOTYPE:-$HERE/../../../prototipo}
BLENDER=${BLENDER:-/mnt/c/Program Files/Blender Foundation/Blender 4.5/blender.exe}
mkdir -p "$WORK/tools/work" "$WORK/assets"
cp "$PROTOTYPE/tools/pack.mjs" "$PROTOTYPE/tools/stamp.mjs" "$WORK/tools/"
cp "$PROTOTYPE/package.json" "$WORK/"
[ -d "$WORK/node_modules" ] || (cd "$WORK" && npm install --silent)
python3 "$HERE/sculpt.py" "$PROTOTYPE/tools" "$WORK/tools"
cd "$WORK"
if [ "$2" != keep ]; then
  node tools/bake.mjs shapes
  SCRIPT=$WORK/tools/loki.py
  OUT=$WORK/tools/work
  case "$BLENDER" in *.exe) SCRIPT=$(wslpath -w "$SCRIPT"); OUT=$(wslpath -w "$OUT");; esac
  "$BLENDER" -b --factory-startup --python "$SCRIPT" -- "$OUT" "${2:-2048}" | grep -E "Error|error|GROWN|DONE"
fi
node tools/bake.mjs models
MADE=$HERE/../../build/loki
mkdir -p "$MADE"
cp assets/loki.bin assets/loki.json assets/loki_color.webp assets/loki_normal.webp "$MADE/"
cp "$MADE/loki_normal.webp" "$HERE/../../assets/"
