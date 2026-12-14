"""Pale, vaulted hull with swept lateral galleries and a stepped command spire."""
from geometry import box, hull, lathe, material, plate


def build():
    steel = material('Midnight steel', '28364a')
    slate = material('Slate plating', '536579')
    gold = material('Gilded ribs', 'e49b39', .70)
    ivory = material('Ivory enamel', 'ffe3a2', .34)
    glass = material('Arc lamps', '41dfff', .1, 4)
    warm = material('Port lights', 'ffc052', .1, 3)

    hull(steel, [(-6, 0, 1.94, -.69, 1.85), (-3, 0, 2.45, -.85, 2.04),
                 (3.4, 0, 1.66, -.66, 1.55), (8.35, 0, .05, -.32, 1.35)])
    hull(gold, [(2.6, 0, 1.61, -.69, 1.8), (4.1, 0, 1.72, -.91, 2.12),
                (7.57, 0, .45, -.31, 1.48), (8.48, 0, .07, .66, .52)])
    hull(ivory, [(3.38, 0, 1.55, .12, 1.3), (4.05, 0, 1.60, .12, 1.45),
                 (8.21, 0, .06, .37, .82)])
    hull(slate, [(-5.65, 0, 1.72, .46, .97), (-.8, 0, 1.42, .65, .71),
                 (3.2, 0, 1.05, .6, .69)])
    for s in (-1, 1):
        # Three staggered, engraved vanes on either side give a winged silhouette.
        for i in range(3):
            x, y = -5.95 + i * 1.91, 5.34 - i * .91
            plate(gold, [(x, y), (x + 1.04, y - .08), (.6 + i, 1.52),
                         (-2.2 + i, 1.42)], -.05, .43, s)
            plate(ivory, [(x + .44, y - .19), (x + 1, y - .22),
                          (.28 + i, 1.62), (-1.9 + i, 1.52)], .37, .1, s)
        hull(steel, [(-6, 2.78, .87, -.57, 1.68), (-3.35, 2.73, .84, -.46, 1.78),
                     (1.2, 1.84, .39, -.22, .83)], s)
        for i in range(3):
            x = -5.62 + i * 1.08
            hull(gold if i == 0 else ivory, [(x, 2.74, .83, .51, .87),
                 (x + .94, 2.68, .75, .51, .69)], s)
            box(steel, x + .5, s * 2.72, 1.30, .11, .96, .1)
        for y in (.9, 2.74):
            lathe(steel, -6, s * y, .21, [(-.64, .62), (-.12, .75), (.54, .72)], True)
            lathe(gold, -6, s * y, .21, [(-.73, .69), (-.49, .69)], True)
            lathe(glass, -6, s * y, .21, [(-.80, .50), (-.73, .51)], True)
        plate(steel, [(-4.48, 1.8), (-3.73, 1.32), (3.67, .72),
                      (3.73, 1.45), (-.9, 2.31)], .05, .89, s)
        for i in range(6):
            x, y = -1.8 + .87 * i, 1.91 - .114 * i
            box(gold, x, s * y, .77, .23, .95, 1.14)
            box(ivory, x + .37, s * (y - .21), 1.02, .44, .75, .27)
            box(warm, x + .4, s * (y + .24), .71, .35, .14, .14, .014)
        plate(glass, [(-2.44, 1.31), (-2.41, 1.16), (3.22, .64),
                      (3.21, .79)], 1.31, .06, s)
        plate(steel, [(3.85, 1.79), (4.26, 1.8), (7.92, .4),
                      (7.18, .42), (3.85, 1.3)], -.16, .64, s)
        plate(glass, [(4.16, 1.81), (4.31, 1.81), (7.5, .61),
                      (7.14, .62)], .07, .09, s)
        plate(gold, [(3.88, 1.19), (4, 1.29), (7.2, .28),
                     (6.56, .28)], .78, .43, s)
        for i in range(5):
            box(steel, 4.24 + i * .49, s * (1.71 - .19 * i), .3, .11, .26, .92)
            box(gold, 4.24 + i * .49, s * (1.78 - .19 * i), .3, .07, .21, .71)
        for i in range(4):
            box(warm, -4.7 + .64 * i, s * 1.36, 1.37, .34, .1, .15)
    hull(gold, [(-5.5, 0, .66, 1.21, .59), (3.44, 0, .53, 1, .72),
                (8.3, 0, .03, .86, .51)])
    for i in range(5):
        box(ivory, -1.17 + .87 * i, 0, 1.59, .68, 1.3, .46)
    box(gold, 1.2, 0, 1.82, 5.74, .23, .22)
    for x, radius, base in ((-4.45, .8, 1.48), (-2.86, 1.04, 1.44), (3.37, .54, 1.51)):
        lathe(steel, x, 0, base, [(0, radius), (.47, radius), (.81, radius * .78)], sides=8)
        lathe(gold, x, 0, base, [(.41, radius * 1.08), (.6, radius * 1.08)], sides=8)
        lathe(glass, x, 0, base, [(.69, radius * .91), (.84, radius * .91)], sides=8)
        lathe(ivory, x, 0, base, [(.85, radius * .98), (1.2, radius * .61)], sides=8)
        lathe(gold, x, 0, base, [(1.2, radius * .48), (1.38 + radius ** 3, .03)], sides=8)
    for s in (-1, 1):
        for i in range(3):
            x, y = -4.69 + i * .82, 1.12 * s
            lathe(steel, x, y, 1.22, [(0, .27), (.81, .21)], sides=8)
            lathe(gold, x, y, 2.01, [(0, .23), (.65 + .2 * i, .01)], sides=8)
