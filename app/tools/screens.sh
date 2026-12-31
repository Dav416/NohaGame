#!/bin/bash
# Pictures of the screens of the prototype, with their letters and buttons. From WSL, with Chrome for Windows.
#   app/tools/screens.sh <width> <height> <folder> name...      sizes in pixels of the page; pictures have twice as many, and are wider than asked when it is a phone: Chrome has no window that narrow. PORT: to run two at once
cd "$(dirname "$0")/../.." || exit 1
port=${PORT:-8132} wide=$1 high=$2 out=$3; shift 3; mkdir -p "$out"
python3 -m http.server $port >/dev/null 2>&1 & server=$!
trap 'kill $server' EXIT
sleep 1
for name in "$@"; do
  profile="C:\\Windows\\Temp\\noha-screens-$$-$name"
  timeout 40 "/mnt/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --no-first-run --mute-audio --hide-scrollbars "--user-data-dir=$profile" --window-size=$((wide > 520 ? wide : 520)),$high --force-device-scale-factor=2 --virtual-time-budget=${BUDGET:-9000} "--screenshot=$(wslpath -w "$(realpath "$out")")\\$name.png" "http://localhost:$port/app/tools/screens.html?w=$wide&h=$high&do=$name" 2>&1 | grep -c written
done
