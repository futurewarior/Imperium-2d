"""Six local approval renders for the Nietklans. Blender 5.2, from repository root:
blender -b --factory-startup --offline-mode --disable-autoexec --python-exit-code 1 -P scripts/blender/preview_klans.py
Append e.g. -- lastkran hochofen --draft for low sample masters only.
"""
from pathlib import Path
import sys
import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from preview import ASSETS, render_view
from preview_shipyard import Shipyard
from preview_materials import linear
from geometry import material

# Sheet coordinates of the orthographic axis, frame width and camera roll.
CREW = {
    'klauber': ((588, 1302), 2016, 0),
    'pfandwacht': ((419, 998), 1330, 0),
    'kesselgaenger': ((752, 938), 1470, 0),
}
FLEET = {
    'beisskiel': ((853, 879), 1850, -9),
    'lastkran': ((885, 864), 1860, -8),
    'hochofen': ((903, 914), 2130, 11.5),
}


def swatches(image, key):
    """Sample the pigment, not the paper between pencil strokes. Blender's byte
    JPEG pixels are sRGB, in bottom-up order. Hochofen has a single row."""
    w, h = image.size
    if (w, h) != (1752, 2336):
        raise ValueError(f'Unexpected dimensions for {key}: {w} x {h}')
    positions = ([(x, 2189) for x in (963, 1097, 1227, 1356, 1486, 1617)]
                 if key == 'hochofen' else
                 [(x,y) for y in (2036,2178) for x in (1267,1430,1594)])
    data = np.empty(w*h*4, dtype=np.float32)
    image.pixels.foreach_get(data)
    colors = data.reshape(h,w,4)[::-1,:,:3]
    result = []
    for x,y in positions:
        pigment = colors[y-35:y+35,x-39:x+39]
        rgb = np.rint(255*np.median(pigment, axis=(0,1))).astype(int)
        result.append('%02x%02x%02x' % tuple(rgb))
    print(key, 'sRGB', *result, flush=True)
    return result


class Foundry(Shipyard):
    def __init__(self, image, center, key):
        # Warm engine and glass emission, with independently sampled clan paints.
        super().__init__(image, center, True)
        swatch = swatches(image,key)
        bpy.context.scene['swatches_srgb'] = ' '.join(swatch)
        for name, i in [('olive',0),('red',1),('dark',2),('brass',3),('steel',4),
                        ('cloth',0),('leather',3)]:
            mat = self.p[name]
            pigment = linear(swatch[i])
            mat.diffuse_color = pigment
            # Untethered colour on the two mix sockets is the underlying enamel
            # and its edge colour. The projected engraving stays in place.
            for node in mat.node_tree.nodes:
                if node.type == 'MIX_RGB' and node.blend_type == 'MIX':
                    for socket in list(node.inputs)[1:3]:
                        if not socket.is_linked:
                            socket.default_value = pigment
            bs = mat.node_tree.nodes['Principled BSDF']
            bs.inputs['Emission Strength'].default_value = .23 if name in ('olive','red') else .18
        self.p['iris'] = material('Forge',swatch[5],.09,2.1)
        self.p['copper'] = material('Worn copper','b47849',.58,.04)
        self.p['tin'] = material('Bright weld','8d7863',.57,.035)
        self.p['canvas'] = material('Face of gauge','d7bc93',.03,.22)

    def pin(self,x,y,z,w,h=None):
        h = h if h is not None else w
        self.oval('dark',x,y,z,w,h,w*.42)
        self.oval('brass',x,y,z+w*.29,w*.8,h*.8,w*.3)
        self.oval('steel',x,y,z+w*.53,w*.46,h*.46,w*.17)

    def patch(self,m,z,*coords,studs=4):
        self.plate(m,z,*coords,h=9,b=2)
        pts = list(zip(coords[::2],coords[1::2]))
        mx = sum(p[0] for p in pts)/len(pts)
        my = sum(p[1] for p in pts)/len(pts)
        for x,y in pts:
            self.stud(.82*x+.18*mx,.82*y+.18*my,z+1,studs,'tin')


def draw(key, draft):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ship = key in FLEET
    center, extent, roll = (FLEET if ship else CREW)[key]
    image = bpy.data.images.load(str(ASSETS/'references'/(key+'.jpeg')))
    g = Foundry(image,center,key)
    if ship:
        import preview_salvage
        build = getattr(preview_salvage, key)
    elif key == 'kesselgaenger':
        from preview_boiler import kesselgaenger as build
    else:
        import preview_debtors
        build = getattr(preview_debtors, key)
    build(g)
    scene = bpy.context.scene
    scene['portrait'] = key
    scene['render_objects'] = len(scene.objects)
    print(key, scene['render_objects'], 'objects', flush=True)
    render_view(key,image,extent,ship,True,draft,roll)


if __name__ == '__main__':
    if not bpy.app.background or bpy.app.online_access:
        raise RuntimeError('Run in Blender background with --offline-mode')
    args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    subjects = [arg for arg in args if arg!='--draft'] or list(CREW)+list(FLEET)
    if not set(subjects) <= (CREW.keys() | FLEET.keys()):
        raise ValueError('Unknown clan portrait')
    for subject in subjects:
        draw(subject, '--draft' in args)
