#!/bin/sh
# Run from the repository root with Blender 4.3 and ImageMagick 7.
set -eu
source_dir=media/blender/renders
output_dir=media/blender/exports
mkdir -p "$output_dir"
for side in imperium chaos; do
  for asset in ship troop garrison; do
    blender -b --factory-startup --python-exit-code 1 -P scripts/blender/render.py -- "$side" --asset "$asset"
  done
  for view in map orbit troop garrison; do
    magick "$source_dir/$side-$view.png" -resize 50% -strip -quality 83 \
      -define webp:method=6 -define webp:alpha-quality=100 "$output_dir/$side-$view.webp"
  done
done
