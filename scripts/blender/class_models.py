"""Original Vespera miniatures. Coordinates are arbitrary scene units."""
from math import cos, sin, tau

from geometry import box, hull, lathe, material, plate, relief, solid, tiers


class Palette:
    def __init__(self, side):
        self.dark = side == 'chaos'
        colors = (('94203d', '421833', 'ed8752', 'ffe490', 'ff361e', '241d39') if self.dark else
                  ('e6eced', '203d62', 'ffba54', 'e2ffff', '18cbff', '1c2a43'))
        self.shell, self.panel, self.rim, self.lamp, self.core, self.iron = [
            material(name, color, .48, glow)
            for name, color, glow in zip(('Enamel', 'Mantle', 'Etching', 'Light', 'Flux', 'Joints'),
                                         colors, (0, 0, .04, 5, 3.8, 0))]


def spine(p, x, y, z, size, lean):
    solid(p.rim, [[(x + lean*t + cos(i*tau/6)*r, y + sin(i*tau/6)*r, z + t*size)
                  for i in range(6)] for t, r in [(0, .26), (.5, .15), (1, .018)]], .012)


def starship(p, rank):
    """Split-bow courier, swept double deck cruiser, flying citadel."""
    w, h = ((.85, 1.05), (1.35, 1.7), (1.75, 2.45))[rank]
    s = 1 if p.dark else -1
    hull(p.iron, [(-6, 0, .72*w, -.54*h, h), (-3, 0, w, -.62*h, 1.2*h),
                  (3, 0, .85*w, -.37*h, .85*h), (7.5, 0, .15*w, -.15*h, .3*h)])
    hull(p.shell, [(-5.4, 0, .58*w, .08, .74*h), (.5, 0, .82*w, .12, .68*h),
                   (3.8, 0, .73*w, 0, .67*h), (7.8, 0, .06, -.15, .26)])
    for side in (-1, 1):
        wingtip = s * (5.6 if rank == 0 else 4.9)
        points = [(-4, .45), (1.7, .45), (wingtip+1.1, 2.8+rank*.62),
                  (wingtip-1.0, 3.06+rank*.58)]
        plate(p.rim, points, -.19, .36, side)
        plate(p.panel, [(x*.94, y*.91) for x, y in points], .16, .21, side)
        y = 1.02*w + .12
        for i in range(4+rank):
            x = -4.5 + i*1.5
            box(p.shell if i % 2 else p.panel, x, side*y, .11, 1.39, .48, .73*h)
            box(p.rim, x-.63, side*y, .1, .12, .56, .8*h)
            for j in range(3):
                box(p.lamp if j==1 else p.core, x-.32+j*.32, side*(y+.25), .2, .15, .045, .12, .008)
        hull(p.rim, [(2.6, y, .18, -.35, 1.0), (4.4, .79*y, .24, -.35, 1.0),
                     (7.68, .18*y, .05, -.13, .22)], side)
        for k in range(1+rank):
            off = .85 + k*.92
            hull(p.shell if k % 2 == 0 else p.panel, [
                 (-6.35, off, .55, -.64, 1.4), (-3, off, .69, -.3, 1.28),
                 (2.1 if rank==1 else -.52, off, .22, -.04, .63)], side)
            lathe(p.rim, -6.86, off*side, 0, [(0, .58), (.3, .56), (.7, .64)], True)
            lathe(p.core, -7.02, off*side, 0, [(0, .32), (.18, .46)], True)
        if rank:
            arc = [(-1.6, 1), (2, 1.5), (4.6 if p.dark else 1.65, 3.35),
                   (4.94 if p.dark else .12, 4.1), (1, 3)]
            plate(p.shell, arc, .41, .5, side)
            plate(p.rim, [(x*.94, y*.94) for x,y in arc], .91, .095, side)
        if p.dark:
            spine(p, -4.6, 1.5*side, .6, 1.25+rank*.55, -1.32)
            spine(p, 3, 1.1*side, .42, .94+rank*.27, .7)
        if rank == 2:
            plate(p.rim, [(-4.4, .9), (-1,.9), (3.2, 3.4), (5.1, 4.75), (.1, 4.2)], -.75, .53, side)
            plate(p.shell, [(-4, 1), (-1,1), (3.2, 3.7), (4.4, 4.55), (.1, 4)], -.25, .6, side)
            for i in range(3):
                box(p.panel, -3.4+i*1.4, 2.37*side, 1.18, 1.2, .88, .9)
                box(p.rim, -3.4+i*1.4, 2.37*side, 1.65, .95, .76, .12)
    box(p.rim, -.76, 0, .68*h, 7.3, .35, .29)
    for k in range(rank+1):
        x = -2.95 + 1.95*k
        top = h*.54 + .92 + rank*.39 + (.42 if k == 0 else 0)
        tiers(p.panel, x, 0, [(h*.46, 1.15, .83), (top, .71, .48)])
        box(p.core, x, 0, top, 1.36, 1, .17)
        box(p.shell, x, 0, top+.24, 1.6, 1.21, .29)
        if p.dark or rank == 2:
            spine(p, x, 0, top+.34, 1.13, -.64 if p.dark else 0)
    if rank == 0:
        hull(p.core, [(1.74, 0, .28, .74, .11), (6.6, 0, .09, .24, .1)])


def soldier(p, rank):
    """Line scout, mantle guard and broad two-legged expedition walker."""
    walker = rank == 2
    w = (.89, 1.39, 2.04)[rank]
    top = 5.85 if walker else 5.64
    for side in (-1, 1):
        x = (.68 + rank*.31)*side
        y = side*.37
        box(p.iron, x, y, 2.28, .74+rank*.31, 1.1, 3.6)
        tiers(p.shell, x*1.07, y, [(.35,.56+rank*.16,.71),(1.54,.48+rank*.16,.66),(2,.6+rank*.19,.68)])
        box(p.panel, x, y-.73, 1.85, .86+rank*.42, .38, 1.05)
        box(p.rim, x, y-.94, 1.96, .84+rank*.43, .14, .2)
        box(p.iron, x*1.09, y-.24, .36, 1.18+rank*.42, 1.76+rank*.27, .68, .12)
        for j in (-1,1):
            box(p.rim, x*1.09+j*(.29+rank*.1), y-1.04-rank*.14, .44, .24+rank*.12, .34, .41)
        if walker:
            lathe(p.panel, x*1.62, y, 2.28, [(-.32,.68),(.32,.68)], True)
            lathe(p.rim, x*1.62+side*.36, y, 2.28, [(-.09,.47),(.09,.47)], True)
    tiers(p.iron,0,0,[(2.34,w*.8,.79),(3.1,w*1.23,1),(4.5,w,1.08)])
    tiers(p.shell,0,0,[(3.07,w*.93,.84),(4.5,w*1.22,1.13),(top,w,1)])
    for side in (-1,1):
        for i in range(3):
            z = 4.03+i*.38
            relief(p.rim if i==2 else p.panel, side, [(0,-1.23,z-.32),(w,-1.15,z+.14),
                   (w,-1.1,z+.41),(.02,-1.26,z)],.19)
        radius = (.55, .91, 1.03)[rank]
        x = (w + radius*.78)*side
        tiers(p.panel,x,0,[(4.12,radius,1),(5.15,radius*1.15,1.02),(top+.22,radius*.7,.74)])
        box(p.rim,x,0,4.35,radius*2.15,2.1,.29)
        box(p.shell,x,-.97,5.08,radius*1.46,.24,.83)
        box(p.core,x,-1.12,5.1,radius*.88,.12,.19)
        if not walker:
            box(p.iron,x,0,3.54,.83,.97,1.9)
            box(p.shell,x,-.43,3.38,.95,.93,1.14,.11)
            box(p.panel,x,-.44,2.71,.9,.82,.59)
        if p.dark:
            spine(p,x,0,top-.12,1.15+rank*.36,side*.73)
        elif rank:
            box(p.panel,x,.68,5.71,.42,.49,2.3)
            box(p.rim,x,.68,6.99,.53,.52,.45)
    if walker:
        tiers(p.shell,0,0,[(5.3,1.71,1.2),(6.34,1.66,1.18),(6.91,1.15,.85)])
        box(p.iron,0,-1.16,5.97,2.56,.36,1.13)
        for j in (-1,0,1):
            box(p.core,j*.72,-1.39,5.97,.56,.14,.67)
            box(p.lamp,j*.72,-1.48,6.07,.35,.08,.2)
        for k in range(3):
            box(p.rim,0,-1.19,3.26+.26*k,1.91,.15,.115)
    else:
        tiers(p.iron,0,0,[(5.38,.61,.6),(6.48,.78,.72),(6.73,.54,.52)])
        tiers(p.shell,0,-.12,[(6.43,.88,.85),(6.92,.74,.72),(7.13,.37,.45)])
        box(p.panel,0,-.75,5.84,.77,.39,.87)
        for side in (-1,1):
            relief(p.core,side,[(.055,-.99,6.05),(.71,-.84,6.22),(.64,-.83,6.42),(.05,-.99,6.26)],.2)
            if p.dark and rank: spine(p,side*.51,0,6.76,1.07,side*.57)
        if rank==1:
            if not p.dark: box(p.rim,0,.03,7.23,.33,1.32,1.25)
            for side in (-1,1):
                relief(p.panel,side,[(.17,-1,3.1),(.89,-1.14,3.53),(.71,-1.44,1.41),(.12,-1.45,.87)])
        elif p.dark:
            spine(p,0,0,6.96,.89,-.29)
        else:
            box(p.panel, .72,.72,6.09,.085,.12,3.51)
            box(p.core, .72,.72,7.79,.19,.21,.23)
    box(p.rim,0,-1.22,4.59,.61,.19,.73)
    box(p.core,0,-1.34,4.62,.31,.12,.38)
