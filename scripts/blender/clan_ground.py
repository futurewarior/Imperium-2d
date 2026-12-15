"""A masked yard crew, a heavy foreman, a walking smelter and the clan tollgate."""
from geometry import box, lathe, relief, tiers
from clan_fleet import drum, stack


def jaw(p, x, y, z, width):
    box(p.rust, x, y, z, width, .37, .82, .13)
    for i in range(5):
        cx = x + (i-2)*width*.18
        half = width*.077
        relief(p.bone, 1, [(cx-half, y-.26, z-.29), (cx+half, y-.26, z-.29),
                          (cx+half, y-.26, z+.09), (cx, y-.26, z+.48+.07*abs(2-i)),
                          (cx-half, y-.26, z+.09)], .19)


def band(p, x, y, z, w):
    box(p.gold, x, y, z, w, .29, .45)
    for i in range(3):
        cx = x+(i-1)*w*.29
        relief(p.black, 1, [(cx-.18, y-.16, z-.21), (cx, y-.16, z-.21),
                           (cx+.21, y-.16, z+.21), (cx+.03, y-.16, z+.21)], .05, .01)


def arm(p, s, w, z, heavy):
    x = s*w
    box(p.black, x, -.07, z-.94, 1.03, 1.41, 2.49, .19)
    tiers(p.rust, x, 0, [(z-.56, .93, 1.22), (z+.32, .94, 1.16), (z+.66, .64, .93)])
    tiers(p.sea if s < 0 else p.gold, x, 0, [(z-.25, .97, 1.28), (z+.51, .95, 1.23),
                                           (z+.86, .59, .87)])
    for i in (-1, 0, 1):
        box(p.tin, x+i*.45, -1.29, z+.07, .16, .14, .16)
    if heavy:
        for i in (-1, 1):
            lathe(p.bone, x+.38*i, 0, z+.7, [(0, .23), (.79, .04)], sides=6)
    box(p.sea, x, -.63, z-1.82, 1.46, 1.89, 1.38, .18)
    band(p, x, -1.5, z-1.48, 1.39)
    if s < 0:
        # A pair of blunt grapples on the left gauntlet.
        for sign in (-1, 1):
            pts = [(.14, -.92), (.66, -.53), (.68, .25), (.45, .55), (.23, .42), (.32, -.31)]
            relief(p.tin, 1, [(x+sign*a, -2.02, z-2.37+b) for a, b in pts], .74, .065)
        box(p.light, x, -1.67, z-2.06, .46, .2, .22)
    else:
        for i in range(3):
            box(p.black, x-.44+i*.44, -1.21, z-2.37, .4, 1.18, .8, .075)
            box(p.tin, x-.44+i*.44, -1.75, z-2.33, .29, .24, .33)


def crew(p, rank):
    heavy = rank == 1
    w = 2.29 if heavy else 1.62
    for s in (-1, 1):
        x = s*.82
        box(p.black, x, 0, 1.72, 1.23, 1.48, 2.62, .2)
        box(p.tin, x, -.87, 1.38, 1.09, .43, 1.22, .09)
        box(p.sea, x, -.95, 1.62, .85, .55, .81, .1)
        box(p.rust, x, -.22, .49, 1.42, 2.14, .89, .14)
        box(p.black, x, -.22, .18, 1.51, 2.25, .28)
        stack(p, s*1.41, 1, 3.32, 3.27 + .34*s + int(heavy)*.45, .41)
        arm(p, s, w, 4.68+.21*int(heavy), heavy)
    tiers(p.black, 0, 0, [(2.13, 1.24, .74), (3.89, 1.62, 1), (5.19, w, 1.16)])
    tiers(p.sea, 0, -.2, [(2.87, 1.15, .95), (4.11, 1.44, 1.15), (5.26, 1.64, .94)])
    for i in range(3):
        box(p.tin if i == 2 else p.black, 0, -1.19, 2.8+.28*i, 2.31, .29, .2)
    for s in (-1, 1):
        relief(p.gold if heavy else p.mint, s, [(.12, -1.47, 3.53), (1.36, -1.47, 4.16),
              (1.34, -1.47, 4.73), (.12, -1.47, 4.17)], .38)
    box(p.black, 0, -1.51, 3.79, .61, .38, .61, .14)
    box(p.light, 0, -1.72, 3.79, .29, .08, .27)
    # Helmet and external visor. The foreman wears a high ceramic comb.
    tiers(p.black, 0, -.62, [(4.42, .78, .82), (5.33, 1.07, 1.05), (6.45, .88, .85)])
    tiers(p.sea, 0, -.62, [(5.86, 1.16, 1.17), (6.49, .97, .91), (6.85, .49, .59)])
    box(p.gold, 0, -1.75, 5.94, 2.01, .31, .22)
    box(p.light, 0, -1.71, 5.59, 1.38, .19, .23)
    for s in (-1, 1):
        lathe(p.rust, s*1.02, -.68, 5.56, [(-.22, .57), (.22, .57)], True)
        if heavy:
            box(p.bone, .32*s, -1.78, 5.54, .12, .22, .6)
    jaw(p, 0, -1.83, 4.83, 1.87 if heavy else 1.53)
    if heavy:
        box(p.rust, -2.04, .47, 5.29, .16, .16, 4.68)
        relief(p.sea, 1, [(-2.13, .43, 7.48), (-3.73, .43, 7.19),
                           (-3.3, .43, 6.71), (-3.72, .43, 6.21), (-2.03, .43, 6.49)], .1)
        box(p.bone, -2.61, .32, 6.94, .46, .18, .46)
        for i in range(4):
            box(p.bone, 0, -1.28+.5*i, 6.93, .26, .38, .96-abs(i-1)*.18)
    else:
        box(p.rust, -.68, -1.51, 6.35, .59, .54, .49)
        box(p.lamp, -.68, -1.79, 6.35, .38, .11, .26)


def walker(p):
    for s in (-1, 1):
        x = s*1.67
        box(p.black, x, 0, 1.88, 1.31, 1.72, 2.78)
        box(p.rust, x, -.12, .49, 2.04, 2.62, .8, .13)
        for k in (-1, 0, 1):
            box(p.tin, x+.62*k, -1.27, .32, .5, 1.3, .61)
        box(p.sea, x, -.92, 1.97, 1.55, .87, 1.55, .21)
        band(p, x, -1.39, 2.09, 1.54)
        arm(p, s, 3.07, 4.87, False)
        stack(p, s*1.91, .42, 4.12, 3.28, .53)
    tiers(p.black, 0, 0, [(2.73, 1.8, 1.21), (4.5, 2.71, 1.86), (5.81, 2.06, 1.56)])
    tiers(p.sea, 0, 0, [(5, 2.61, 2.19), (6.17, 1.94, 1.33), (6.51, 1.4, 1.2)])
    drum(p, 0, 0, 6.28, 1.47)
    box(p.gold, 0, -2.04, 4.94, 3.72, .6, .39)
    box(p.light, 0, -1.94, 4.46, 2.82, .39, .48)
    for i in range(4):
        box(p.black, -.87+.58*i, -2.16, 4.47, .12, .19, .62)
    jaw(p, 0, -2.03, 3.67, 3.31)


def gate(p):
    tiers(p.black, 0, 0, [(.1, 5.43, 3.63), (.91, 5.16, 3.28), (1.16, 4.75, 2.85)])
    box(p.rust, 0, -.84, 2.26, 7.89, 3.13, 3.32)
    for s in (-1, 1):
        x = 3.57*s
        tiers(p.sea, x, -.16, [(.52, 1.6, 2.62), (4.2, 1.24, 2.14), (4.75, .91, 1.84)])
        band(p, x, -2.44, 3.37, 1.77)
        drum(p, x, -.3, 4.57, 1.29)
        stack(p, 1.69*s, 1.33, .8, 5.53+s*.67, .69)
        for i in range(4):
            box(p.tin, x, -2.72+i*.06, 1.18+.48*i, 1.32, .16, .26)
    box(p.black, 0, -2.56, 1.93, 3.37, .42, 2.74)
    for k in range(5):
        box(p.light, 0, -2.78, 1.39+.31*k, 2.73, .13, .13)
    jaw(p, 0, -2.62, 3.48, 4.57)
    tiers(p.sea, 0, 0, [(3.38, 2.18, 2), (5.03, 1.59, 1.77), (5.78, 1.44, 1.54)])
    band(p, 0, -1.96, 4.66, 2.53)
    stack(p, 0, 0, 5, 3.21, .94)
