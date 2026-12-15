"""Export the 18 approved PNGs and their matching orbit and landing views.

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
# WebP suffix, approved portraits in faction order, target dimensions.
FACTIONS = ('imperium', 'chaos', 'klans')
CLASSES = (
    ('frigate', ('lichtfalke', 'dorn', 'beisskiel'), (320, 192)),
    ('cruiser', ('aurelia', 'nachtwind', 'lastkran'), (320, 192)),
    ('battleship', ('bastion', 'abgrund', 'hochofen'), (320, 192)),
    ('infantry', ('legionaer', 'aschenbund', 'klauber'), (224, 224)),
    ('elite', ('goldene-wacht', 'blutgarde', 'pfandwacht'), (224, 224)),
    ('walker', ('koloss', 'malmer', 'kesselgaenger'), (224, 224)),
)
PANELS = {'frigate': ('orbit', (448, 224)), 'infantry': ('troop', (256, 224))}


def pixels(image, size):
    if tuple(image.size) != size or image.channels != 4 or image.depth != 32:
        raise ValueError(f'Unexpected dimensions or channels for {image.filepath}')
    data = np.empty((size[1], size[0], 4), dtype=np.float32)
    image.pixels.foreach_get(data.ravel())
    alpha = data[:, :, 3]
    if (alpha.max() != 1 or alpha[[0, -1], :].any() or alpha[:, [0, -1]].any()):
        raise ValueError(f'Empty or clipped portrait: {image.filepath}')
    # Lossless WebP can discard hidden RGB at alpha zero.
    data[alpha == 0] = 0
    return data


def panel(data, role, size):
    """Keep the original panel aspect ratios, without stretching the figures."""
    w, h = size
    src_h, src_w, _ = data.shape
    frame = bpy.data.images.new(role, width=w, height=h, alpha=True)
    rgba = np.zeros((h, w, 4), dtype=np.float32)
    x, y = (w-src_w)//2, (h-src_h)//2
    rgba[y:y+src_h, x:x+src_w] = data
    frame.pixels.foreach_set(rgba.ravel())
    return frame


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
        def stage(image, side, role, size):
            dest = SPRITES / f'{side}-{role}.webp'
            staged = Path(directory) / dest.name
            approved = pixels(image, size)
            image.save_render(str(staged), scene=scene)
            exported = bpy.data.images.load(str(staged))
            if not np.array_equal(approved, pixels(exported, size)):
                raise ValueError(f'Lossless pixel comparison failed for {dest.name}')
            batch.append((staged, dest))
            print(f'{image.name} -> {dest.name} ({staged.stat().st_size} bytes)')
            return approved

        for role, names, size in CLASSES:
            for side, name in zip(FACTIONS, names, strict=True):
                image = bpy.data.images.load(str(PREVIEWS / (name + '.png')))
                data = stage(image, side, role, size)
                if role in PANELS:
                    view, bounds = PANELS[role]
                    stage(panel(data, view, bounds), side, view, bounds)
        # Replace the game files only after every WebP round trip succeeded.
        for staged, dest in batch:
            staged.replace(dest)


if __name__ == '__main__':
    publish()
