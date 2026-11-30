#!/usr/bin/env bash
# Download every raw input the build scripts need into RAW_DIR (default: ./raw, git-ignored).
# usage: tools/fetch_raw.sh [RAW_DIR]
set -euo pipefail
RAW=${1:-raw}; Q="$(dirname "$0")/queries"; mkdir -p "$RAW"
OSM=https://overpass-api.de/api/interpreter
OHM=https://overpass-api.openhistoricalmap.org/api/interpreter
fetch() {   # query-file output-file endpoint
  for i in 1 2 3 4 5 6; do
    curl -s --max-time 400 -A "nanjing-roads-build" --data-urlencode "data@$Q/$1" "$3" -o "$RAW/$2"
    head -c 1 "$RAW/$2" | grep -q '{' && { echo "ok  $2"; return; }
    echo "retry $2 ($i)"; sleep $((i * 20))
  done
  echo "FAILED $2" >&2; exit 1
}
fetch admin.overpassql              admin.json    $OSM
fetch metro.overpassql              metro.json    $OSM
fetch wall.overpassql               wall.json     $OSM
fetch roads.overpassql              roads.json    $OSM
fetch old.overpassql                old.json      $OSM
fetch subdistricts.overpassql       sub.json      $OSM
fetch rings.overpassql              ring2.json    $OSM
fetch ohm_pukou_jiangpu.overpassql  ohm_geom.json $OHM
