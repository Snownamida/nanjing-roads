#!/usr/bin/env bash
# Rebuild every generated data file from RAW_DIR (see fetch_raw.sh). Safe to re-run:
# build.py keeps layers it does not generate (water, terrain, tunnels, hubs, rings notes …).
# usage: tools/build_all.sh [RAW_DIR]
set -euo pipefail
RAW=${1:-raw}; cd "$(dirname "$0")/.."
python3 tools/build.py         "$RAW" data/nanjing.json
python3 tools/build_rings.py   "$RAW" data/nanjing.json
python3 tools/build_history.py "$RAW" data/history.json
echo "done — bump DATA_V in index.html so browsers fetch the new data"
