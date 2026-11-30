#!/usr/bin/env bash
# Rebuild every generated data file from RAW_DIR (see fetch_raw.sh). Safe to re-run:
# build.py keeps layers it does not generate (water, terrain, tunnels, hubs, rings notes …).
# usage: tools/build_all.sh [RAW_DIR] [OUT_DIR]
set -euo pipefail
RAW=$(cd "${1:-raw}" && pwd); cd "$(dirname "$0")/.."; OUT=${2:-public/data}
python3 tools/build.py         "$RAW" "$OUT/nanjing.json"
python3 tools/build_rings.py   "$RAW" "$OUT/nanjing.json"
python3 tools/build_history.py "$RAW" "$OUT/history.json"
echo "done — bump DATA_V in src/data/load.ts so browsers fetch the new data"
