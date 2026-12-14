"""Bastions built around a processional gate, watchtowers and a beacon."""
from geometry import box, lathe, material, relief, solid, tiers


def build(side):
    rift = side == 'chaos'
    dark = material('Gate recess', '150e24' if rift else '132139', .12)
    stone = material('Foundation', '302238' if rift else '475771', .33)
    wall = material('Gatehouse', '67182d' if rift else 'edd8ab', .35)
    roof = material('Roof facets', 'd01631' if rift else '34608b', .48)
    trim = material('Moulding', 'ff6e28' if rift else 'ecad42', .72)
    light = material('Arcade', 'ff3104' if rift else '33caff', .1, 4)
    glow = material('Beacon', 'ffb12f' if rift else '95f6ff', .07, 6)

    def tower(x, y, h, size):
        def level(mat, *profile):
            tiers(mat, x, y, [(h + z * size, w * size, w * size) for z, w in profile])
        tiers(stone, x, y, [(.35, 1.18 * size, 1.18 * size),
                             (h, .87 * size, .87 * size)])
        level(wall, (-2.85, 1.16), (-.8, 1.04))
        level(trim, (-.91, 1.1), (-.68, 1.09))
        level(dark, (-.68, 1.04), (-.14, 1.04))
        level(light, (-.59, 1.065), (-.33, 1.065))
        level(trim, (-.22, 1.16), (0, 1.17))
        if rift:
            level(roof, (0, 1.12), (.73, .5), (1.05, .43))
            for s in (-1, 1):
                solid(dark, [[(x + size * (s * u + a * w), y + size * b * w, h + size * z)
                               for a, b in ((1, 0), (0, 1.7), (-1, 0), (0, -1.7))]
                              for z, w, u in ((-1.6, .35, 1.15), (-.13, .57, 1.01),
                                              (.68, .47, 1.02), (2.57, .018, 1.44))], .02)
            level(light, (.91, .39), (1.49, .016))
        else:
            level(roof, (0, 1.12), (.83, .67), (1.12, .55))
            level(trim, (1.1, .61), (1.33, .61))
            level(roof, (1.33, .5), (1.87, .21))
            lathe(trim, x, y, h, [(1.74 * size, .22 * size), (2.76 * size, .02)], sides=8)
        for s in (-1, 1):
            box(stone, x + .32 * size * s, y - size * 1.13, h - 1.82 * size,
                .28 * size, .14, 1.65 * size)
            box(light, x + .32 * size * s, y - size * 1.21, h - 1.72 * size,
                .12 * size, .13, 1.24 * size)

    # A shallow stair silhouette keeps the entrance legible in the small icon.
    tiers(dark, 0, 0, [(0, 5.78, 3.25), (.43, 5.78, 3.25), (.66, 5.45, 3.08)])
    tiers(trim, 0, 0, [(.54, 5.59, 3.13), (.72, 5.59, 3.13)])
    tiers(stone, 0, 0, [(.71, 5.46, 3.03), (2.2, 4.93, 2.81)])
    tiers(wall, 0, .4, [(1.92, 4.69, 2.35), (3.4, 4.56, 2.19)])
    tiers(roof, 0, .4, [(3.38, 4.71, 2.31), (3.94, 4.45, 2.15)])
    tower(0, .7, 4.42 if rift else 5.54, 1.09)
    for s in (-1, 1):
        tower(s * 2.64, 1.04, 5.78 if rift else 4.6, .86)
        tower(s * 4.13, -1.09, 3.33, .91)
        tower(s * 1.81, -2.04, 3.84, .66)
        for i in range(3):
            y = -1.3 + i * 1.26
            box(stone, s * 4.56, y, 2.61, .22, .45, 1.11)
            box(light, s * 4.73, y, 2.82, .09, .24, .65)
        for x in (2.88, 3.44, 4):
            tiers(wall, s * x, -2.44, [(.69, .26, .62), (2.78, .23, .29)])
            box(trim, s * x, -2.98, 1.48, .19, .23, 1.48)
    for i in range(4):
        box(stone, 0, -3.2 - .23 * i, .57 - .14 * i, 3.48 + i * .14, .6, .22)

    # Successive archways in front of the keep.
    for mat, w, h, y in [(stone, 1.76, 4.88, -3.07), (trim, 1.49, 4.45, -3.26),
                         (dark, 1.24, 4.08, -3.42), (light, .91, 3.37, -3.49),
                         (roof, .7, 3.05, -3.55), (dark, .53, 2.78, -3.59)]:
        relief(mat, 1, [(-w, y, .64), (w, y, .64), (w, y, h * .72),
                        (0, y, h), (-w, y, h * .72)], .71)
    box(glow, 0, -3.62, 1.47, .12, .1, 1.66)
    relief(glow, 1, [(0, -3.39, 4.52), (.28, -3.39, 4), (0, -3.39, 3.58), (-.28, -3.39, 4)], .18)
