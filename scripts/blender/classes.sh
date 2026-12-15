#!/bin/sh
# From the project root. Only the twelve optimized exports are game assets.
set -eu
blender -b --factory-startup --python-exit-code 1 -P scripts/blender/classes.py
for side in imperium chaos; do
  for role in frigate cruiser battleship infantry elite walker; do
    file="$side-$role"
    magick "media/blender/renders/$file.png" -resize 50% -strip -quality 86 \
      -define webp:method=6 -define webp:alpha-quality=100 "src/assets/sprites/$file.webp"
  done
done
