#!/bin/sh
# From the project root. Only change the ten optimized Rivet Clan sprites.
set -eu
blender -b --factory-startup --python-exit-code 1 -P scripts/blender/clans.py
for view in map orbit troop garrison frigate cruiser battleship infantry elite walker; do
  file="klans-$view"
  magick "media/blender/renders/$file.png" -resize 50% -strip -quality 86 \
    -define webp:method=6 -define webp:alpha-quality=100 "src/assets/sprites/$file.webp"
done
