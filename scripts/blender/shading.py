"""Small builders for the procedural Cycles materials of Vespera."""
import bpy


def rgb(code):
    """sRGB swatch to a linear Blender socket value."""
    def channel(i):
        c = int(code[i:i + 2], 16) / 255
        return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return tuple(channel(i) for i in (0, 2, 4)) + (1,)


class Shader:
    def __init__(self, name):
        self.material = bpy.data.materials.new(name)
        self.material.use_nodes = True
        self.tree = self.material.node_tree
        self.tree.nodes.clear()
        self.columns = {}
        self.depth = {}

    def node(self, kind, inputs, **options):
        n = self.tree.nodes.new('ShaderNode' + kind)
        for key, value in options.items():
            setattr(n, key, value)
        column = 0
        for key, value in inputs.items():
            if isinstance(value, bpy.types.NodeSocket):
                self.tree.links.new(value, n.inputs[key])
                column = max(column, self.depth[value.node] + 1)
            else:
                n.inputs[key].default_value = rgb(value) if isinstance(value, str) else value
        self.depth[n] = column
        row = self.columns.get(column, 0)
        n.location = (column * 340, -row * 570)
        self.columns[column] = row + 1
        return n

    def math(self, operation, a, b=0):
        return self.node('Math', {0: a, 1: b}, operation=operation).outputs[0]

    def vector(self, operation, a, b=None):
        inputs = {0: rgb(a)[:3] if isinstance(a, str) else a}
        if b is not None:
            inputs[3 if operation == 'SCALE' else 1] = b
        n = self.node('VectorMath', inputs, operation=operation)
        return n.outputs['Value' if operation in ('DOT_PRODUCT', 'DISTANCE', 'LENGTH') else 'Vector']

    def noise(self, coord, scale, detail=6, rough=.58, warp=0, color=False):
        n = self.node('TexNoise', {'Vector': coord, 'Scale': scale, 'Detail': detail,
                                   'Roughness': rough, 'Distortion': warp})
        return n.outputs['Color' if color else 'Fac']

    def ramp(self, factor, *stops):
        n = self.node('ValToRGB', {'Fac': factor})
        elements = n.color_ramp.elements
        elements.remove(elements[1])
        for i, (pos, color) in enumerate(stops):
            point = elements.new(pos) if i else elements[0]
            point.position = pos
            point.color = rgb(color) if isinstance(color, str) else (color, color, color, 1)
        return n.outputs['Color']

    def mix(self, a, b, weight, blend='MIX'):
        return self.node('MixRGB', {0: weight, 1: a, 2: b}, blend_type=blend).outputs[0]

    def emit(self, color):
        result = self.node('Emission', {'Color': color}).outputs[0]
        self.node('OutputMaterial', {'Surface': result})
        return self.material
