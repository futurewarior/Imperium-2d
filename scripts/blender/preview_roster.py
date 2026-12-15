"""Local second approval batch only. Run from the repository root with Blender 5.2:
blender -b --factory-startup --offline-mode --python-exit-code 1 -P scripts/blender/preview_roster.py
Use -- aurelia koloss --draft for a subset of quick masters without publishing previews.
"""
from pathlib import Path
import sys
import bpy

sys.path.insert(0,str(Path(__file__).resolve().parent))
from preview import ASSETS, VIEWS, render_view
from preview_platework import Armoury

# key -> model, faction, square framing. Never accept names from the approved quartet.
ROSTER = {
    'aurelia':       ('cruiser',    False, (850,794), 1830),
    'bastion':       ('battleship', False, (870,846), 1920),
    'nachtwind':     ('cruiser',    True,  (884,963), 1760),
    'abgrund':       ('battleship', True,  (875,940), 2020),
    'goldene-wacht': ('elite',      False, (477,1184), 1700),
    'blutgarde':     ('elite',      True,  (680,945), 1390),
    'koloss':        ('walker',     False, (737,941), 1470),
    'malmer':        ('walker',     True,  (751,941), 1470),
}


def draw(key, draft):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    kind,chaos,center,extent=ROSTER[key]
    ship=kind in ('cruiser','battleship')
    image=bpy.data.images.load(str(ASSETS/'references'/(key+'.jpeg')))
    if tuple(image.size)!=(1752,2336):
        raise ValueError(f'Unexpected dimensions for {key}')
    if ship:
        from preview_shipyard import Shipyard
        if chaos:
            from preview_chaos_ships import nachtwind, abgrund
            build=abgrund if kind=='battleship' else nachtwind
        else:
            from preview_imperial_ships import aurelia, bastion
            build=bastion if kind=='battleship' else aurelia
        build(Shipyard(image,center,chaos))
    else:
        g=Armoury(image,center,chaos)
        if kind=='elite':
            from preview_elite_sheets import elite
            elite(g)
        else:
            from preview_walker_sheets import walker
            walker(g)
    roll={'bastion':-4.5,'abgrund':8.5}.get(key,0)
    render_view(key,image,extent,ship,chaos,draft,roll)


if __name__=='__main__':
    if not bpy.app.background or bpy.app.online_access:
        raise RuntimeError('Use blender -b --factory-startup --offline-mode')
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    subjects=[a for a in args if a!='--draft'] or list(ROSTER)
    if set(ROSTER)&set(VIEWS) or not set(subjects)<=ROSTER.keys():
        raise ValueError('Allowed: '+', '.join(ROSTER))
    for subject in subjects:
        draw(subject,'--draft' in args)
