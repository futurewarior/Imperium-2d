"""Build the miniatures from scratch in a fresh background Blender process."""
import argparse
from pathlib import Path
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
MEDIA = HERE.parents[1] / 'media' / 'blender'
sys.path.insert(0, str(HERE))


def aim(obj, position, focus):
    obj.location = position
    obj.rotation_euler = (Vector(focus) - Vector(position)).to_track_quat('-Z', 'Y').to_euler()


def softbox(name, xyz, power, size, color):
    light = bpy.data.lights.new(name, 'AREA')
    light.energy, light.size, light.color = power, size, color
    obj = bpy.data.objects.new(name, light)
    bpy.context.collection.objects.link(obj)
    aim(obj, xyz, (0, 0, 0))


def render(side, draft, asset):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if asset == 'troop':
        import troop
        troop.build(side)
    elif asset == 'garrison':
        import garrison
        garrison.build(side)
    elif side == 'imperium':
        import imperium
        imperium.build()
    else:
        import chaos
        chaos.build()

    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 4 if draft else 24
    scene.cycles.max_bounces = 3
    scene.cycles.use_denoising = False
    scene.cycles.seed = 152
    scene.render.film_transparent = True
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.world = bpy.data.worlds.new('Deep sky')
    scene.world.color = (.23, .29, .45)
    softbox('Key', (4, -5, 13), 1570, 9, (1, .83, .67))
    softbox('Rim', (-3, 9, 6), 2150, 6, (.65, .85, 1))
    softbox('Edge', (10, 4, 2), 1450, 5, (1, .60, .32))
    softbox('Fill', (-6, -8, 3), 980, 4, (.55, .72, 1))

    cam = bpy.data.cameras.new('Orthographic')
    cam.type = 'ORTHO'
    scene.camera = bpy.data.objects.new('Camera', cam)
    bpy.context.collection.objects.link(scene.camera)
    if asset == 'troop':
        frames = [('troop', 256, 224, 10.1, (-9, -26, 7.8), (0, -.2, 3.9))]
    elif asset == 'garrison':
        frames = [('garrison', 288, 224, 14.1, (-9, -26, 13), (0, 0, 3.74))]
    else:
        frames = [
            ('map', 192, 120, 32, (-4, 0, 30), (-4, 0, 0)),
            ('orbit', 448, 224, 18.8, (-8, -26, 15), (.45, 0, .24)),
        ]
    for view, width, height, span, location, center in frames:
        aim(scene.camera, location, center)
        cam.ortho_scale = span
        scene.render.resolution_x = width * (1 if draft else 2)
        scene.render.resolution_y = height * (1 if draft else 2)
        path = MEDIA / 'renders' / f'{side}-{view}.png'
        path.parent.mkdir(parents=True, exist_ok=True)
        scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
    if not draft:
        name = side if asset == 'ship' else f'{side}-{asset}'
        path = MEDIA / 'scenes' / f'{name}.blend'
        path.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True)


if __name__ == '__main__':
    args = argparse.ArgumentParser()
    args.add_argument('side', choices=['imperium', 'chaos'])
    args.add_argument('--asset', choices=['ship', 'troop', 'garrison'], default='ship')
    args.add_argument('--draft', action='store_true')
    if not bpy.app.background:
        raise RuntimeError('Run in a separate background process to preserve open scenes.')
    options = args.parse_args(sys.argv[sys.argv.index('--') + 1:])
    render(options.side, options.draft, options.asset)
