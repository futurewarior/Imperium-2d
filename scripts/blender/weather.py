"""Banded gas giant, separate annular meshes and an electrical storm."""
from math import cos, sin, tau

import bpy
from mathutils import Vector

from shading import Shader

AXIS = Vector((-.295, -.239, .925)).normalized()
LIGHT = Vector((-.72, -.4, .57)).normalized()


def helion(s, p, sun):
    latitude = s.vector('DOT_PRODUCT', p, tuple(AXIS))
    wind = s.noise(s.vector('MULTIPLY', p, (1.3, 1, 2.2)), 3.9, 6, .52, .45)
    stripes = s.math('ADD', latitude, s.math('MULTIPLY', .125, wind))
    bands = s.noise(s.vector('SCALE', (0, 0, 1), stripes), 4.3, 7, .54, .12)
    gas = s.ramp(bands, (.21, '4b2b38'), (.38, 'af5639'), (.48, 'ef9c5e'),
                 (.53, 'ffd998'), (.61, 'fff7d9'), (.73, 'db9a6e'))
    eye = s.vector('MULTIPLY', s.vector('SUBTRACT', p, (-.41, -.84, .35)), (1, .2, 2.1))
    d = s.math('ADD', s.vector('LENGTH', eye), s.math('MULTIPLY', wind, .09))
    spot = s.ramp(d, (0, 'ad421e'), (.15, 'b54816'), (.19, 'ff8740'), (.22, 'fff5d5'))
    cloud = s.mix(gas, spot, s.ramp(d, (.215, 1), (.27, 0)))
    # Intersect rays towards the sun with the ring plane.
    t = s.math('DIVIDE', latitude, -AXIS.dot(LIGHT))
    plane = s.vector('ADD', p, s.vector('SCALE', tuple(LIGHT), t))
    radius = s.vector('LENGTH', plane)
    belt = s.ramp(s.math('MULTIPLY', radius, .5), (0, 0), (.59, 0), (.615, .4),
                  (.75, .68), (.765, .18), (.78, .35), (.89, 0))
    shade = s.math('MULTIPLY', s.math('GREATER_THAN', t, 0), belt)
    light = s.ramp(sun, (0, .053), (.16, .37), (.74, 1.07), (1, 1.25))
    return s.vector('SCALE', cloud, s.math('MULTIPLY', light, s.math('SUBTRACT', 1, shade)))


def rings():
    s = Shader('Helion • ice and dust')
    p = s.node('NewGeometry', {}).outputs['Position']
    r = s.vector('LENGTH', p)
    grain = s.noise(s.vector('SCALE', (0, 0, 1), r), 84, 3)
    dust = s.ramp(grain, (.25, '572e22'), (.425, 'b37e4b'), (.51, 'e2b779'), (.68, 'fff3c8'))
    # Project the sphere's shadow on the back of the rings.
    d = s.vector('DOT_PRODUCT', p, tuple(LIGHT))
    tangent = s.vector('SUBTRACT', p, s.vector('SCALE', tuple(LIGHT), d))
    eclipse = s.math('MULTIPLY', s.math('LESS_THAN', d, 0),
                     s.ramp(s.math('MULTIPLY', s.vector('LENGTH', tangent), .5),
                            (.445, .86), (.53, 0)))
    mat = s.emit(s.vector('SCALE', dust, s.math('SUBTRACT', 1.25, eclipse)))
    orientation = Vector((0, 0, 1)).rotation_difference(AXIS)
    segments = 384
    for inner, outer in [(1.135, 1.154), (1.19, 1.24), (1.25, 1.47), (1.477, 1.51),
                         (1.556, 1.667), (1.683, 1.724), (1.783, 1.795)]:
        points = [orientation @ Vector((r * cos(tau*i/segments), r * sin(tau*i/segments), 0))
                  for i in range(segments) for r in (inner, outer)]
        faces = [(i, i+1, (i+3) % len(points), (i+2) % len(points)) for i in range(0, len(points), 2)]
        mesh = bpy.data.meshes.new(f'Belt {inner}')
        mesh.from_pydata(points, [], faces)
        mesh.materials.append(mat)
        bpy.context.collection.objects.link(bpy.data.objects.new(mesh.name, mesh))


def moros(s, p, sun):
    axis = tuple(Vector((-.23, -.96, .16)).normalized())
    distance = s.vector('DISTANCE', p, axis)
    spin = s.ramp(s.math('MULTIPLY', distance, .55), (0, 1), (.12, .57), (.44, .14), (.9, 0))
    wind = s.node('VectorRotate', {'Vector': p, 'Axis': axis, 'Angle': s.math('MULTIPLY', spin, 10.8)},
                  rotation_type='AXIS_ANGLE').outputs['Vector']
    cloud = s.noise(s.vector('MULTIPLY', wind, (1, 1.3, 3.5)), 2.3, 8, .57, .41)
    gas = s.ramp(cloud, (.25, '08061d'), (.44, '221247'), (.518, '65309d'),
                 (.57, 'b151de'), (.638, 'c9a7ff'), (.72, 'ffffff'))
    light = s.ramp(sun, (0, .14), (.22, .58), (.61, 1.26), (1, 1.52))
    body = s.vector('SCALE', gas, s.math('MULTIPLY', light, s.ramp(distance, (.05, .02), (.14, 1))))
    bolt = s.noise(p, 3.6, 8, .55, .55)
    arcs = s.ramp(bolt, (.47, 0), (.493, .24), (.5, 1), (.507, .24), (.53, 0))
    storm = s.ramp(s.noise(wind, 3.8, 3), (.51, 0), (.73, 1))
    flash = s.math('MULTIPLY', arcs, storm)
    core = s.ramp(distance, (0, .02), (.058, .07), (.092, 1), (.113, .32), (.18, 0))
    return s.mix(body, s.vector('SCALE', 'a789ff', 5), s.math('ADD', flash, core), 'ADD')
