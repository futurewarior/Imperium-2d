"""Original worlds for Vespera. Render in Blender 4.3 background mode."""
import argparse
from pathlib import Path
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
MEDIA = HERE.parents[1] / 'media' / 'blender'
sys.path.insert(0, str(HERE))

from shading import Shader
from surfaces import karth, lyra, nivis, silex
from weather import helion, moros, rings


def ocean(s, p, sun):
    # The archipelagos, currents and settlement lights share a single coastline.
    shore = s.noise(s.vector('ADD', p, (2.1, 4.7, -7.3)), 2.45, 9, .61, .22)
    sea = s.ramp(shore, (.23, '020e40'), (.4, '032986'), (.49, '006aba'),
                 (.512, '04b2b9'), (.527, '78ebcc'), (.531, 'f8cf82'),
                 (.542, '479368'), (.59, '15504a'), (.644, '94845f'), (.73, 'f4f4ed'))
    relief = s.ramp(shore, (.53, 0), (.72, 1))
    normal = s.node('Bump', {'Height': relief, 'Strength': .52, 'Distance': .033}).outputs['Normal']
    direct = s.vector('DOT_PRODUCT', normal, (-.72, -.4, .57))
    body = s.vector('SCALE', sea, s.ramp(direct, (0, .027), (.14, .33), (.78, 1.18), (1, 1.36)))
    glint = s.vector('DOT_PRODUCT', p, (-.439, -.852, .288))
    specular = s.ramp(glint, (.935, 0), (.982, .18), (.997, .76), (1, 1.52))
    water = s.ramp(shore, (.49, 1), (.532, 0))
    body = s.mix(body, 'ace6ff', s.math('MULTIPLY', water, specular), 'ADD')

    coast = s.ramp(shore, (.51, 0), (.531, 1), (.579, .84), (.628, 0))
    sparks = s.math('ADD', s.noise(p, 82, 2), s.math('MULTIPLY', .55, s.noise(p, 11, 3)))
    lights = s.ramp(sparks, (.86, '000000'), (.94, '793309'), (.99, 'ffa31b'), (1, 'fff7ad'))
    dusk = s.ramp(sun, (0, 1), (.34, 0))
    body = s.mix(body, s.vector('SCALE', lights, 3), s.math('MULTIPLY', coast, dusk), 'ADD')

    # Twist a cloud deck around the local vertical of a low-pressure system.
    pole = tuple(Vector((-.54, -.81, -.24)).normalized())
    distance = s.vector('DISTANCE', p, pole)
    angle = s.ramp(distance, (0, 1), (.12, .59), (.25, .24), (.44, .03), (.58, 0))
    vortex = s.node('VectorRotate', {'Vector': p, 'Axis': pole, 'Angle': s.math('MULTIPLY', angle, -5.3)},
                    rotation_type='AXIS_ANGLE').outputs['Vector']
    turbulence = s.vector('SCALE', s.noise(p, 14, 5, .61, color=True), .073)
    wind = s.vector('MULTIPLY', s.vector('ADD', vortex, turbulence), (1.3, 1.1, 3.7))
    fronts = s.noise(wind, 2.9, 8, .57, .46)
    swirl = s.ramp(distance, (0, 0), (.034, 0), (.073, .14), (.152, .06), (.42, 0))
    vapor = s.math('ADD', fronts, swirl)
    clouds = s.ramp(vapor, (.49, 0), (.551, .2), (.597, .73), (.65, 1))
    clouds = s.math('MULTIPLY', clouds, s.ramp(distance, (0, 0), (.03, 0), (.057, 1)))
    daylight = s.ramp(sun, (0, '26385a'), (.19, '9eb2c7'), (.62, 'e2f5ff'), (.9, 'ffffff'))
    return s.mix(body, daylight, clouds)


def volcano(s, p, sun):
    # Distort two different fault networks so hot seams branch across plates.
    warp = s.vector('SCALE', s.noise(p, 3.5, 6, .56, color=True), .48)
    shifted = s.vector('ADD', p, warp)

    def edges(scale):
        return s.node('TexVoronoi', {'Vector': shifted, 'Scale': scale},
                      feature='DISTANCE_TO_EDGE').outputs['Distance']

    ridges = s.noise(p, 9, 8, .61, .23)
    rock = s.ramp(ridges, (.31, '080917'), (.5, '2e1d29'), (.67, '925343'), (.81, 'e1a685'))
    normal = s.node('Bump', {'Height': ridges, 'Strength': .72, 'Distance': .064}).outputs['Normal']
    direct = s.vector('DOT_PRODUCT', normal, (-.72, -.4, .57))
    body = s.vector('SCALE', rock, s.ramp(direct, (0, .09), (.32, .68), (.94, 1.8)))
    heat = s.noise(s.vector('ADD', p, (5, 7, 0)), 2.1, 5, .61)
    faults = s.math('MINIMUM', edges(2.64), s.math('MULTIPLY', edges(9.2), 5.1))
    vein = s.math('SUBTRACT', faults, s.math('MULTIPLY', s.math('SUBTRACT', heat, .51), .23))
    magma = s.ramp(s.math('ADD', vein, .1), (.069, 'fff7ad'), (.094, 'ff9615'),
                   (.108, 'ff3703'), (.124, 'aa0802'), (.174, '340005'), (.25, '000000'))
    intensity = s.ramp(sun, (0, .34), (.25, .93), (.68, 1.65))
    body = s.mix(body, s.vector('SCALE', magma, intensity), 1, 'ADD')

    # A collapsed basin lit from within, with a second smaller vent.
    for pole, radius in [((-.31, -.84, .42), .235), ((.58, -.8, -.19), .14)]:
        d = s.vector('DISTANCE', p, tuple(Vector(pole).normalized()))
        ring = s.math('ADD', s.math('MULTIPLY', d, .52 / radius), s.math('MULTIPLY', ridges, .49))
        rim = s.ramp(ring, (.22, 'fff36a'), (.4, 'ff7403'), (.49, 'b93404'), (.59, '230f1b'),
                     (.707, '43171b'), (.748, 'ff5505'), (.78, '6f1306'), (.92, '000000'))
        body = s.mix(body, s.vector('SCALE', rim, 2.25), s.ramp(ring, (.49, 1), (.91, 0)))
    ash = s.noise(s.vector('MULTIPLY', p, (1, 1.1, 4.5)), 2.9, 6, .59, .66)
    smoke = s.ramp(ash, (.54, 0), (.68, .49), (.77, .92))
    dust = s.ramp(sun, (0, '281327'), (.78, 'bf5d4b'))
    return s.mix(body, dust, smoke)


WORLDS = {
    'asterion': (ocean, '083583', '0083ff', '40dcff', 'e0f6ff'),
    'varkos': (volcano, '6d0818', 'ff3200', 'ff8836', 'ffed7e'),
    'helion': (helion, '683128', 'e58c56', 'ffcd86', 'fff3c8'),
    'nivis': (nivis, '095393', '23adee', '89ecff', 'f1ffff'),
    'karth': (karth, '70200e', 'f56116', 'ffb150', 'fff5cc'),
    'lyra': (lyra, '005754', '19b98b', 'aeed85', 'ffffb7'),
    'silex': (silex, '893122', 'f39333', 'ffd888', 'fff4bd'),
    'moros': (moros, '372392', '7c32df', 'ec8aff', 'faf3ff'),
}


def planet(name):
    s = Shader(name.title())
    p = s.node('NewGeometry', {}).outputs['Position']
    sun = s.vector('DOT_PRODUCT', p, (-.72, -.4, .57))
    material, dark, middle, bright, rim = WORLDS[name]
    body = material(s, p, sun)
    facing = s.vector('DOT_PRODUCT', p, (0, -1, 0))
    scatter = s.ramp(facing, (.04, 1), (.22, .58), (.41, .15), (.74, .012), (1, 0))
    haze = s.ramp(sun, (0, dark), (.35, middle), (.77, bright))
    body = s.mix(body, s.vector('SCALE', haze, 1.65), scatter, 'ADD')
    limb = s.ramp(facing, (.03, 1), (.13, .32), (.21, 0))
    glow = s.math('MULTIPLY', limb, s.ramp(sun, (0, .08), (.54, 1)))
    return s.emit(s.mix(body, rim, glow, 'ADD'))


def render(name, draft):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=256, ring_count=128)
    globe = bpy.context.object
    globe.name = name.title()
    globe.data.materials.append(planet(name))
    bpy.ops.object.shade_smooth()
    if name == 'helion':
        rings()
    cam = bpy.data.cameras.new('Planet portrait')
    cam.type = 'ORTHO'
    cam.ortho_scale = 4 if name == 'helion' else 2.25
    scene.camera = bpy.data.objects.new(cam.name, cam)
    bpy.context.collection.objects.link(scene.camera)
    scene.camera.location = (0, -5, 0)
    scene.camera.rotation_euler = Vector((0, 1, 0)).to_track_quat('-Z', 'Y').to_euler()
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 2 if draft else 8
    scene.cycles.use_denoising = False
    scene.cycles.seed = 152
    scene.view_settings.view_transform = 'Standard'
    scene.render.film_transparent = True
    # One radius is 448 pixels in every master, including the wider ring portrait.
    scene.render.resolution_percentage = 50 if draft else 100
    scene.render.resolution_x = 1792 if name == 'helion' else 1008
    scene.render.resolution_y = 1120 if name == 'helion' else 1008
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    path = MEDIA / 'renders' / f'{name}.png'
    path.parent.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    if not draft:
        path = MEDIA / 'scenes' / f'{name}.blend'
        path.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True)


if __name__ == '__main__':
    args = argparse.ArgumentParser()
    args.add_argument('name', choices=WORLDS)
    args.add_argument('--draft', action='store_true')
    if not bpy.app.background:
        raise RuntimeError('Run in a separate background process to preserve open scenes.')
    options = args.parse_args(sys.argv[sys.argv.index('--') + 1:])
    render(options.name, options.draft)
