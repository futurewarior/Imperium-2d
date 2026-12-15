"""Publish the twelve approved PNGs as lossless, inline-ready class portraits.

From the project root:
blender -b --factory-startup --offline-mode --python-exit-code 1 -P scripts/blender/export_approved.py
"""
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
import numpy as np


ROOT = Path(__file__).resolve().parents[2]
PREVIEWS = ROOT / 'assets' / 'preview'
SPRITES = ROOT / 'src' / 'assets' / 'sprites'
# File suffix in classes.ts, imperial preview, Chaos preview, target dimensions.
CLASSES = (
    ('frigate', 'lichtfalke', 'dorn', (320, 192)),
    ('cruiser', 'aurelia', 'nachtwind', (320, 192)),
    ('battleship', 'bastion', 'abgrund', (320, 192)),
    ('infantry', 'legionaer', 'aschenbund', (224, 224)),
    ('elite', 'goldene-wacht', 'blutgarde', (224, 224)),
    ('walker', 'koloss', 'malmer', (224, 224)),
)


def pixels(image, size):
    if tuple(image.size) != size or image.channels != 4:
        raise ValueError(f'Unexpected dimensions or channels for {image.filepath}')
    data = np.empty((size[1], size[0], 4), dtype=np.float32)
    image.pixels.foreach_get(data.ravel())
    alpha = data[:, :, 3]
    if (alpha.max() != 1 or alpha[[0, -1], :].any() or alpha[:, [0, -1]].any()):
        raise ValueError(f'Empty or clipped portrait: {image.filepath}')
    # Lossless WebP can discard hidden RGB at alpha zero.
    data[alpha == 0] = 0
    return data


def publish():
    if not bpy.app.background or bpy.app.online_access:
        raise RuntimeError('Run Blender in background with --offline-mode')
    scene = bpy.context.scene
    scene.view_settings.view_transform = 'Standard'
    settings = scene.render.image_settings
    settings.file_format = 'WEBP'
    settings.color_mode = 'RGBA'
    settings.quality = 100
    with TemporaryDirectory(dir=ROOT / 'media' / 'blender') as directory:
        batch = []
        for role, imperial, chaos, size in CLASSES:
            for side, name in [('imperium', imperial), ('chaos', chaos)]:
                dest = SPRITES / f'{side}-{role}.webp'
                staged = Path(directory) / dest.name
                image = bpy.data.images.load(str(PREVIEWS / (name + '.png')))
                approved = pixels(image, size)
                image.save_render(str(staged), scene=scene)
                exported = bpy.data.images.load(str(staged))
                if not np.array_equal(approved, pixels(exported, size)):
                    raise ValueError(f'Lossless pixel comparison failed for {name}')
                batch.append((staged, dest))
                print(f'{name} -> {dest.name} ({staged.stat().st_size} bytes)')
        # Publish only after all twelve round trips succeeded.
        for staged, dest in batch:
            staged.replace(dest)


if __name__ == '__main__':
    publish()
