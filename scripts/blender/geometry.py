"""Small modelling primitives for Vespera miniatures (Blender 4.3)."""
from math import cos, sin, tau

import bmesh
import bpy


def material(name, hex_color, metallic=.52, glow=0):
    mat = bpy.data.materials.new(name)
    color = [((int(hex_color[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4
             for i in (0, 2, 4)] + [1]
    mat.use_nodes = True
    inputs = mat.node_tree.nodes.get('Principled BSDF').inputs
    inputs['Base Color'].default_value = mat.diffuse_color = color
    inputs['Roughness'].default_value = .33
    inputs['Metallic'].default_value = metallic
    inputs['Emission Color'].default_value = color
    inputs['Emission Strength'].default_value = glow
    return mat


def solid(mat, rings, bevel=.04):
    """Stitch cross-sections, including both caps. Allow mirrored components."""
    count = len(rings[0])
    last = (len(rings) - 1) * count
    faces = [list(range(count)), list(range(last, last + count))]
    for level in range(len(rings) - 1):
        for i in range(count):
            a = count * level + i
            b = count * level + (i + 1) % count
            faces.append([a, b, b + count, a + count])
    vertices = [v for ring in rings for v in ring]
    mesh = bpy.data.meshes.new(mat.name)
    mesh.from_pydata(vertices, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(mat.name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(mat)
    if bevel:
        edge = obj.modifiers.new('Chamfer', 'BEVEL')
        edge.width = bevel
        edge.segments = 2
        edge.harden_normals = True
        obj.modifiers.new('Face normals', 'WEIGHTED_NORMAL')


def plate(mat, points, base, height, side=1, bevel=.045):
    solid(mat, [[(x, side * y, z) for x, y in points]
                for z in (base, base + height)], bevel)


def box(mat, x, y, z, length, width, height, bevel=.04):
    plate(mat, [(x + a * length / 2, y + b * width / 2)
                for a, b in ((1, 1), (-1, 1), (-1, -1), (1, -1))],
          z - height / 2, height, bevel=bevel)


def hull(mat, sections, side=1, bevel=.055):
    """Loft from stern to bow using center, half-beam and keel height."""
    profile = [(-1, .2), (-.94, .7), (-.6, .9), (0, 1), (.6, .9),
               (.94, .7), (1, .2), (.62, 0), (-.62, 0)]
    solid(mat, [[(x, side * (y + a * w), z + b * h) for a, b in profile]
                for x, y, w, z, h in sections], bevel)


def lathe(mat, x, y, z, profile, axial=False, sides=12):
    def point(radius, d, angle):
        u, v = radius * cos(angle), radius * sin(angle)
        return (x + d, y + u, z + v) if axial else (x + u, y + v, z + d)
    solid(mat, [[point(r, d, tau * i / sides) for i in range(sides)]
                for d, r in profile], .02)


def tiers(mat, x, y, sections, bevel=.036):
    """Bevelled octagonal levels. Sections use height and two half-widths."""
    plan = [(-.62, -1), (.62, -1), (1, -.62), (1, .62),
            (.62, 1), (-.62, 1), (-1, .62), (-1, -.62)]
    solid(mat, [[(x + a * w, y + b * d, z) for a, b in plan]
                for z, w, d in sections], bevel)


def relief(mat, side, points, depth=.15, bevel=.026):
    """Mirror an inset, inlay or raised ornament on the face towards the camera."""
    solid(mat, [[(side * x, y + offset, z) for x, y, z in points]
                for offset in (0, depth)], bevel)
