"""Independent, transparent sprite set for the Rivet Clans."""
from pathlib import Path
import sys
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from render import MEDIA, aim, softbox
from clan_fleet import Enamel, ship
from clan_ground import crew, gate, walker

if not bpy.app.background:
    raise RuntimeError('Run in an empty Blender background process.')

DRAFT = '--draft' in sys.argv
# Name, output pixels, camera width, camera position, point of interest.
frames = [
    ('map', 192, 120, 32, (-4, 0, 30), (-4, 0, 0)),
    ('orbit', 448, 224, 18.6, (-8, -26, 15), (0, 0, .52)),
    ('frigate', 320, 192, 18.2, (-13, -28, 18), (0, 0, .55)),
    ('cruiser', 320, 192, 18.5, (-12, -28, 14), (0, 0, 1.37)),
    ('battleship', 320, 192, 19.4, (-12, -28, 14), (0, 0, 1.44)),
    ('infantry', 224, 224, 8.44, (-10, -28, 9), (0, 0, 3.46)),
    ('elite', 224, 224, 8.98, (-10, -28, 9), (0, 0, 3.79)),
    ('walker', 224, 224, 9.94, (-10, -28, 9), (0, 0, 3.73)),
    ('troop', 256, 224, 8.95, (9, -28, 8), (0, 0, 3.48)),
    ('garrison', 288, 224, 13.9, (-9, -26, 13), (0, 0, 3.58)),
]


def render(name, width, height, span, location, center):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    colors = Enamel()
    if name in ('map', 'orbit', 'frigate', 'cruiser', 'battleship'):
        ship(colors, {'cruiser': 1, 'battleship': 2}.get(name, 0))
    elif name == 'garrison':
        gate(colors)
    elif name == 'walker':
        walker(colors)
    else:
        crew(colors, int(name == 'elite'))
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 3 if DRAFT else 18
    scene.cycles.max_bounces = 3
    scene.cycles.use_denoising = False
    scene.cycles.seed = 152
    scene.render.film_transparent = True
    scene.render.resolution_percentage = 50 if DRAFT else 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.world = bpy.data.worlds.new('Freight lane')
    scene.world.color = (.23, .3, .46)
    softbox('Copper', (4, -7, 14), 1710, 8, (1, .83, .67))
    softbox('Silhouette', (-3, 9, 6), 2380, 6, (.65, .88, 1))
    softbox('Furnace', (11, 3, 4), 1410, 5, (1, .52, .22))
    softbox('Fill', (-8, -9, 4), 1120, 5, (.62, .83, 1))
    camera = bpy.data.cameras.new('Portrait')
    camera.type = 'ORTHO'
    camera.ortho_scale = span
    scene.camera = bpy.data.objects.new('Camera', camera)
    bpy.context.collection.objects.link(scene.camera)
    aim(scene.camera, location, center)
    scene.render.resolution_x, scene.render.resolution_y = width*2, height*2
    path = MEDIA / ('drafts' if DRAFT else 'renders') / ('klans-' + name + '.png')
    path.parent.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


for frame in frames:
    render(*frame)
