#!/bin/bash
# tools/art/fx/strip.sh POOL OUT_PREFIX 'the FX object as JavaScript' [shoot.cjs arguments…]  -> OUT_PREFIX-POOL-dump.png
pool=$1 out=$2 fx=$3; shift 3
js="const FX = $fx; $(cat "$(dirname "$0")/strip.js")"
NODE_PATH=$(npm root -g) node "$(dirname "$0")/../shoot.cjs" --pools "$pool" --views "${VIEWS:-wide}" --out "$out" --js "$js" "$@"
