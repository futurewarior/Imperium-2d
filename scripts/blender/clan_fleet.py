"""Rivet clans. A forked salvage tug, a drum carrier and a floating dry dock."""
from geometry import box, hull, lathe, material, plate, relief, tiers


class Enamel:
    def __init__(self):
        self.sea = material('Patina', '0b996e', .48)
        self.mint = material('Chipped jade', '56d592', .45)
        self.black = material('Oiled steel', '1d2830', .68)
        self.rust = material('Kiln plate', 'ae4b22', .65)
        self.tin = material('Bare metal', '9da5a2', .73)
        self.gold = material('Amber glaze', 'ff9c22', .48)
        self.bone = material('Reclaimed ceramic', 'f9e3b2', .37)
        self.light = material('Furnace', '6affbf', .15, 5)
        self.lamp = material('Pilot light', 'ff7514', .15, 3)


def stack(p, x, y, z, h, r):
    lathe(p.black, x, y, z, [(0, r), (.4*h, r), (.5*h, .74*r), (h, .74*r)])
    lathe(p.rust, x, y, z+h, [(-.28, .89*r), (-.12, .89*r), (0, r)])
    lathe(p.black, x, y, z+h, [(0, .74*r), (.02, .74*r)])
    lathe(p.lamp, x, y, z+h, [(.02, .5*r), (.04, .5*r)])


def drum(p, x, y, z, r):
    lathe(p.black, x, y, z, [(-.6, r), (.3, r), (.55, .8*r)])
    lathe(p.gold, x, y, z, [(.35, r), (.59, .87*r)])
    lathe(p.sea, x, y, z, [(.55, .76*r), (.76, .64*r)])
    lathe(p.black, x, y, z, [(.7, .45*r), (.82, .45*r)])
    lathe(p.light, x, y, z, [(.8, .26*r), (.85, .26*r)])


def ship(p, rank):
    width = 1.12 + .38 * rank
    hull(p.black, [(-6, 0, width, -.87, 2.1), (-2, 0, width+.56, -1.15, 2.7),
                   (2.8, 0, width, -.75, 1.74), (5.8, 0, .82, -.46, 1.15)])
    # Framed glass on the bridge, with a bright line visible even at map scale.
    z = 2.22 + rank*.48
    tiers(p.rust, -2, 0, [(.3, 2, width), (1.7, 1.65, 1.3), (z, 1.2, 1)])
    tiers(p.black, -2, 0, [(z-.64, 1.68, 1.28), (z, 1.6, 1.24)])
    tiers(p.light, -2, 0, [(z-.41, 1.69, 1.3), (z-.2, 1.69, 1.3)])
    tiers(p.sea, -2, 0, [(z-.15, 1.87, 1.46), (z+.18, 1.36, 1.08)])
    for i in range(3):
        box(p.tin, -2.95+i*.48, 0, z+.19, .22, 1.34, .18)
    stack(p, -3.64, .62, 1.33, z-.78, .36)
    stack(p, -4.25, .6, 1, z-.7, .31)
    for s in (-1, 1):
        y = width+.48
        outer = 3.21+rank*.58
        # The two forward jaws surround an empty bay. White replaceable teeth.
        length = 7.14 - .59*(s == 1) - .27*rank
        plate(p.black, [(0, .9), (3.4, .58), (length, 1.24), (length-.4, outer-.33),
                        (1.5, outer), (-2, y)], -.84, 1.84, s)
        plate(p.sea, [(.4, 1.45), (4.72, .89), (6.3, 1.7), (5.6, outer-.27),
                     (.25, outer-.22)], -.35, 1.67, s)
        plate(p.gold, [(4.68, 1.35), (length, 1.19), (length-.33, outer-.37),
                       (5, outer-.13)], -.9, 2.17, s)
        for k in range(3):
            x = 5.14+k*.59
            if x+.38 < length:
                plate(p.black, [(x, 1.27), (x+.26, 1.27), (x+.61, outer-.4),
                                (x+.33, outer-.4)], 1.27, .04, s, .01)
        for k in range(3):
            yy = 1.36 + k*(outer-1.6)/3
            plate(p.bone, [(length-.4, yy), (length+1.4-k*.34, yy-.29),
                           (length-.47, yy+.46)], -.54, 1.36, s)
        for k in range(5):
            x = 1.4 + .67*k
            y0 = outer + .03 - (x-1.5)*.064
            box(p.rust if k % 2 else p.tin, x, s*y0, .08, .27, .23, 1.51)
            box(p.light, x, s*(y0+.14), .34, .18, .07, .27)
        if rank != 1:
            for k in range(2+rank):
                box(p.rust, -2.32+1.39*k, s*1.41, -.98, 1.2, 1.68, .68+rank*.39)
        # Exposed girders carry the engine pods and the rafts of scrap.
        box(p.black, -2, s*y, 0, 7.7, 2.2, 1.84, .19)
        for k in range(3):
            x = -4.8 + k*1.6
            box(p.sea if k != 1 else p.rust, x, s*y, .64, 1.46, 2.28, 1.44, .14)
            box(p.mint if k != 1 else p.gold, x-.46, s*y, 1.4, .19, 1.94, .08)
            for d in (-1, 1):
                lathe(p.tin, x+.43, s*y+.73*d, 1.34, [(0, .102), (.12, .102)], sides=6)
        for k in range(5):
            box(p.light if k == 1 else p.tin, -4.9+k*.77, s*(y+1.12), .17, .46, .22, .58)
        lathe(p.rust, -5.58, s*y, .04, [(-1.88, 1.06), (-.7, .7), (0, 1.12)], True)
        lathe(p.tin, -7.52, s*y, .04, [(0, 1.07), (.29, 1.07)], True)
        lathe(p.black, -7.55, s*y, .04, [(0, .89), (.18, .89)], True)
        lathe(p.light, -7.58, s*y, .04, [(0, .67), (.1, .67)], True)
        if rank:
            drum(p, 1.76, s*(outer-1.27), 1.5, 1.41)
        else:
            box(p.mint, 2.3, s*2.15, 1.36, 2.7, .45, .16)
        if rank == 2:
            box(p.rust, -.56, s*4.08, .1, 9.16, 1.54, 1.66, .16)
            for i in range(7):
                box(p.sea if i % 3 else p.gold, -4.39+i*1.19, s*4.21, .14, .94, 1.54, 1.98, .13)
            for i in range(3):
                stack(p, -3.63+i*.94, s*2.73, 1.1, 1.91-i*.32, .39)
    box(p.rust, 2.35, 0, .85, 5.53, 1.39, .87)
    for i in range(6):
        box(p.light if i % 3 == 2 else p.tin, .5+i*.74, 0, 1.3, .35, 1.28, .2)
    if rank == 2:
        drum(p, .64, 0, 2.11, 1.42)
        stack(p, -2.53, 0, z, 1.04, .59)
        tiers(p.black, -2.14, 0, [(3.38, 1.1, 1.05), (4.38, .73, .89)])
        tiers(p.gold, -2.14, 0, [(4.31, .94, 1.09), (4.65, .82, .91)])
        stack(p, -2.24, 0, 4.5, .82, .44)
    if rank == 1:
        # The crane straddles the deck with its hoist hanging over the bay.
        for s in (-1, 1):
            relief(p.gold, 1, [(-2.51, 1.16*s, 2.44), (-.34, 1.16*s, 4.87),
                                (2.31, 1.16*s, 4.62), (2.31, 1.16*s, 4.17),
                                (0, 1.16*s, 4.17), (-1.36, 1.16*s, 2.44)], .41)
        box(p.tin, 2.21, 0, 4.36, .51, 3.2, .53)
        box(p.black, 2.24, 0, 3.52, .16, .15, 1.28)
        box(p.rust, 2.24, 0, 2.91, .77, .77, .55)
        stack(p, -4.61, -1.92, 1, 3.09, .47)
