"""Cycles materials for the four approval views. The sheet supplies paint and engraving;
the model supplies silhouette, normals, highlights, occlusion and light sources.
The orthographic paint projection is specific to the approval camera.
"""
import bpy
from geometry import material


def linear(hexcode):
    return [((int(hexcode[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)]+[1]


def enamel(name, color, metal, rough, sheet, center, pigment, fiber=False):
    m = material(name, color, metal)
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bs = nodes['Principled BSDF']
    bs.location = (540, 320)
    nodes['Material Output'].location = (890, 320)
    def node(t, x, y):
        n = nodes.new('ShaderNode'+t)
        n.location = x, y
        return n

    pos = node('NewGeometry', -1420, 360).outputs['Position']
    # Coordinates are from the hero view. No sheet is ever mapped onto a background plane.
    mapping = node('VectorMath', -1170, 640)
    mapping.operation = 'MULTIPLY_ADD'
    w, h = sheet.size
    mapping.inputs[1].default_value = 100/w, 100/h, 0
    mapping.inputs[2].default_value = center[0]/w, 1-center[1]/h, 0
    links.new(pos, mapping.inputs[0])
    paint = node('TexImage', -940, 650)
    paint.image, paint.extension = sheet, 'CLIP'
    links.new(mapping.outputs[0], paint.inputs[0])
    tint = node('MixRGB', -575, 630)
    tint.inputs[0].default_value = pigment
    tint.inputs[1].default_value = linear(color)
    if fiber or name in ('dark','leather') or color=='a32520':
        # Keep bright parchment outside the paint range of the dark textiles.
        shade = node('MixRGB', -720, 930)
        shade.blend_type = 'DARKEN'
        shade.inputs[0].default_value = 1
        shade.inputs[2].default_value = linear('97775b' if color in ('453834','26211f') else 'dbb484')
        links.new(paint.outputs['Color'], shade.inputs[1])
        links.new(shade.outputs[0], tint.inputs[2])
    else:
        links.new(paint.outputs['Color'], tint.inputs[2])
    def texture(scale, x, y, detail):
        n = node('TexNoise', x, y)
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = .68
        links.new(pos, n.inputs['Vector'])
        return n.outputs[0]
    grit = texture(38 if fiber else 19, -920, -160, 3)
    stain = texture(2.6, -920, 210, 4)
    ramp = node('ValToRGB', -585, 240)
    low, high = ramp.color_ramp.elements
    low.position, high.position = .27, .73
    low.color = (.31,.24,.21,1)
    high.color = (1,.99,.97,1)
    links.new(stain, ramp.inputs[0])
    soot = node('MixRGB', -320, 570)
    soot.blend_type = 'MULTIPLY'
    soot.inputs[0].default_value = .45
    links.new(tint.outputs[0], soot.inputs[1])
    links.new(ramp.outputs[0], soot.inputs[2])
    weather = node('MapRange', -560, -80)
    for i, v in enumerate([.665, .758, 0., .20 if fiber else .57], 1):
        weather.inputs[i].default_value = v
    links.new(grit, weather.inputs[0])
    chips = node('MixRGB', -74, 560)
    links.new(weather.outputs[0], chips.inputs[0])
    links.new(soot.outputs[0], chips.inputs[1])
    chips.inputs[2].default_value = linear('c9a477' if fiber else 'c89d6e')
    links.new(chips.outputs[0], bs.inputs['Base Color'])
    variation = node('MapRange', -260, 145)
    variation.inputs[3].default_value = rough-.19
    variation.inputs[4].default_value = min(rough+.19,1)
    links.new(stain, variation.inputs[0])
    links.new(variation.outputs[0], bs.inputs['Roughness'])
    bump = node('Bump', 182, -110)
    bump.inputs['Strength'].default_value = .42 if fiber else .24
    bump.inputs['Distance'].default_value = .017 if fiber else .009
    links.new(grit, bump.inputs['Height'])
    links.new(bump.outputs[0], bs.inputs['Normal'])
    if fiber:
        bs.inputs['Sheen Weight'].default_value = .16
    return m


def palette(sheet, center, chaos, ship):
    p = {}
    def shade(key, col, metal=.44, rough=.42, pigment=.82, fiber=False):
        p[key] = enamel(key, col, metal, rough, sheet, center, pigment, fiber)
    shade('armor', 'a32520' if chaos else ('e9cda6' if ship else '535831'), .37,.45,.68 if chaos else (.79 if ship else .69))
    shade('dark', '392c27' if chaos else '33363b',.58,.44,.84)
    shade('brass', '955627' if chaos else 'bd8746',.72,.38,.54)
    shade('steel', '60534a', .63,.4,.8)
    shade('navy', '142b4e', .32,.51,.42)
    shade('olive', '606036', .39,.49,.65)
    shade('leather', '44291e',.06,.57,.83)
    shade('cloth', '453834' if chaos else 'ae8755',.01,.82,.86,True)
    shade('scarf', '26211f' if chaos else '776043',.02,.76,.85,True)
    shade('wax', '932015', .1,.43,.48)
    shade('paper', 'e7ca98', .02,.71,.75,True)
    shade('glass', '66acbc',.39,.19,.61)
    for key, col, metal, glow in (
        ('gold','d8a05a',.67,.09),('iron','2d2521',.58,0),('slot','100e0e',.1,0),
        ('vermilion','942e21',.3,0),('amber','ff6821',.18,1.55),
        ('light','ffb95a' if chaos else 'b2e8ff',.1,1.05),
        ('fire','f04106' if chaos else '2277c0',.18,1.14),
        ('hot','ffe393' if chaos else 'e6faff',.08,2.6)):
        p[key] = material(key, col, metal, glow)
    return p
