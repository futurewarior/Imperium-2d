"""Render the twelve original unit portraits with Blender 4.3 Cycles."""
import sys
from pathlib import Path
import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from class_models import Palette, soldier, starship
from render import MEDIA, aim, softbox

if not bpy.app.background:
    raise RuntimeError('Run in a fresh background process.')


def draw(side, role, rank, space):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    (starship if space else soldier)(Palette(side), rank)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 12
    scene.cycles.max_bounces = 3
    scene.cycles.use_denoising = False
    scene.cycles.seed = 152
    scene.render.film_transparent = True
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.world = bpy.data.worlds.new('Sapphire sky')
    scene.world.color = (.19,.24,.37)
    softbox('Dawn', (4,-7,14), 1680, 8, (1,.83,.7))
    softbox('Horizon', (-3,8,7), 2200, 6, (.63,.78,1))
    softbox('Glow', (9,3,4), 1150, 4, (1,.42,.17))
    softbox('Bounce', (-8,-9,4), 1020, 5, (.49,.77,1))
    cam = bpy.data.cameras.new('Portrait')
    cam.type = 'ORTHO'
    scene.camera = bpy.data.objects.new('Camera', cam)
    bpy.context.collection.objects.link(scene.camera)
    if space:
        aim(scene.camera, (-12,-27,15), (0,0,.44+rank*.25))
        cam.ortho_scale = 16.9
        scene.render.resolution_x, scene.render.resolution_y = 640, 384
    else:
        aim(scene.camera, (-10,-28,9), (0,0,3.86))
        cam.ortho_scale = 9.4
        scene.render.resolution_x, scene.render.resolution_y = 448, 448
    path = MEDIA / 'renders' / f'{side}-{role}.png'
    path.parent.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


for faction in ('imperium', 'chaos'):
    for idx, name in enumerate(('frigate', 'cruiser', 'battleship', 'infantry', 'elite', 'walker')):
        draw(faction, name, idx % 3, idx < 3)
