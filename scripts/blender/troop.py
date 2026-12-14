"""Survey guard and rift sentinel. Short portrait busts facing camera right."""
from geometry import box, lathe, material, relief, solid, tiers


def crown(s, iron, trim, enamel):
    # Twin swept crystal prongs with a short outer tine.
    for size, x, y, z in [(1, 1.08, .03, 5.42), (.45, 1.29, .41, 5.15)]:
        def tip(t, u, r):
            return [(s * (x + (u + a * r) * size), y + (b * r + .36 * t) * size, z + t * size)
                    for a, b in ((1, 0), (0, 1.3), (-1, 0), (0, -1.3))]
        solid(iron, [tip(0, 0, .39), tip(.83, .67, .42), tip(1.34, .89, .22),
                     tip(2.15, .81, .02)], .02)
        solid(trim, [tip(.76, .61, .46), tip(1, .74, .41)], .018)
        solid(enamel, [tip(1, .74, .39), tip(1.34, .89, .235), tip(2.15, .81, .02)], .014)


def build(side):
    rift = side == 'chaos'
    dark = material('Flexible joints', '150f1e' if rift else '101d30', .2)
    iron = material('Burnished steel', '443445' if rift else '344967', .58)
    trim = material('Fine edge', 'ef6632' if rift else 'f3ad3d', .72)
    enamel = material('Ceramic plates', 'ab0929' if rift else 'ffe7b0', .32)
    light = material('Luminous inlay', 'ff3506' if rift else '36deff', .07, 4)
    core = material('Visor', 'ff9b14' if rift else '66f9ff', .12, 6)

    # Truncated torso, gorget and an arched collar behind the mask.
    tiers(dark, 0, 0, [(.17, 1.38, 1), (.96, 2.45, 1.31), (2.9, 2.17, 1.27), (3.4, 1, 1)])
    tiers(iron, 0, -.54, [(.25, 1.45, .75), (1.51, 2.08, 1.12), (2.77, 1.99, 1.12)])
    tiers(trim, 0, .71, [(2.4, 2.21, .94), (4.72, 2.01, .79), (5.46, 1.6, .69)])
    tiers(iron, 0, .58, [(2.41, 2, .92), (4.7, 1.88, .78), (5.33, 1.51, .68)])
    lathe(dark, 0, -.37, 2.7, [(0, 1.36), (1.45, 1.25)])
    lathe(trim, 0, -.38, 2.62, [(0, 1.7), (.31, 1.84), (.42, 1.77)])
    lathe(iron, 0, -.39, 3, [(0, 1.81), (.26, 1.73), (.43, 1.49)])

    # A segmented helmet with a recessed horizontal light band.
    tiers(dark, 0, -.52, [(3.38, .77, 1.06), (4.75, 1.31, 1.32), (5.86, 1.33, 1.32)])
    tiers(iron if rift else enamel, 0, -.51, [(5.28, 1.45, 1.42), (5.96, 1.38, 1.37),
                                             (6.6, .92, 1.01), (6.84, .39, .46)])
    tiers(trim, 0, -.51, [(5.22, 1.47, 1.46), (5.43, 1.47, 1.46)])
    tiers(iron, 0, -1.65, [(3.31, .49, .47), (3.76, .69, .58), (4.58, .36, .51)])
    for s in (-1, 1):
        for i in range(2):
            box(dark, s * (.115 + .2 * i), -2.215, 3.87, .115, .085, .68 - .13 * i)
        for mat, pos, radius in [(iron, 1.27, .64), (trim, 1.5, .47), (dark, 1.6, .34), (light, 1.65, .21)]:
            lathe(mat, s * pos, -.41, 4.93, [(-.12, radius), (.12, radius)], True)
        relief(enamel, s, [(.47, -2.19, 3.36), (1.19, -1.58, 3.84), (1.39, -1.35, 4.86),
                            (.98, -1.83, 4.65), (.41, -2.08, 4.38)], .38)
        relief(trim, s, [(.48, -2.24, 4.22), (1.28, -1.62, 4.66), (1.35, -1.53, 4.87),
                         (.37, -2.18, 4.44)])
        relief(light, s, [(.13, -2, 4.66), (.85, -1.95, 4.77), (1.25, -1.61, 5.18),
                          (.66, -1.96, 5.14), (.12, -2.02, 4.96)])
        relief(core, s, [(.19, -2.04, 4.77), (.79, -2, 4.89), (.99, -1.84, 5.05), (.18, -2.05, 4.9)], .07, .01)
        relief(trim, s, [(.04, -2.15, 4.92), (1.33, -1.83, 5.19), (1.31, -1.78, 5.55),
                         (.06, -2.13, 5.43)], .24)
        if rift:
            crown(s, iron, trim, enamel)
            relief(enamel, s, [(.05, -2.07, 5.19), (1.3, -1.72, 5.52),
                              (1.56, -1.56, 6.7), (.56, -1.97, 6.07), (.05, -1.73, 7.24)], .64)
            relief(trim, s, [(.41, -2.24, 4.35), (.72, -2.18, 3.13),
                             (.99, -1.92, 4.09), (.85, -2, 4.49)], .23)
        else:
            relief(trim, s, [(.1, -2.08, 5.51), (1.89, -1.24, 6.74), (1.39, -1.37, 5.88),
                             (.36, -2.08, 5.4)], .12)

        # Layered spaulders flank a broad V-shaped chest badge.
        x = 2.75 * s
        tiers(iron, x, 0, [(.9, 1.06, 1.17), (1.85, 1.56, 1.51), (3.15, 1.24, 1.35)])
        tiers(trim, x, 0, [(1.72, 1.66, 1.65), (2.01, 1.68, 1.65)])
        tiers(enamel, x, 0, [(2, 1.61, 1.61), (2.87, 1.43, 1.51), (3.62, .84, .93), (3.77, .31, .46)])
        tiers(trim, x, 0, [(2.63, 1.53, 1.6), (2.82, 1.51, 1.6)])
        if rift:
            for i in range(2):
                x0 = 2.24 + i * .72
                solid(iron, [[(s * (x0 + dx + a * w), -.21 + b * w, z)
                              for a, b in ((1, 0), (0, 1.5), (-1, 0), (0, -1.5))]
                             for dx, w, z in ((.41, .81, 2.73), (.9, .52, 3.38 - i * .35),
                                              (1.84, .014, 5.12 - i * .97))], .012)
                relief(light, s, [(x0, -1.33, 2.95), (x0 + 1.58, -1.09, 4.8 - i * .94),
                                         (x0 + .39, -1.37, 2.98)], .27, .01)
        for i in range(3):
            box(trim, x + s * (i - 1) * .52, -1.596, 2.36, .17, .15, .17)
        for i in range(2):
            z = 1.22 - i * .57
            relief(iron if rift else enamel, s, [(.32, -1.91, z), (1.31, -1.69, z + .59),
                                                (1.82, -1.47, z + 1.2), (.33, -1.94, z + .51)], .35)
        relief(trim, s, [(.19, -2, 1.67), (1.76, -1.67, 2.44), (1.86, -1.62, 2.73),
                         (.2, -2.02, 2.1)], .26)

    if not rift:
        tiers(trim, 0, -.59, [(6.33, .24, 1.26), (7.19, .23, .95), (7.44, .21, .54)])
    for mat, y, z, w, h in [(trim, -2.09, 1.55, .65, 1.01), (dark, -2.16, 1.55, .43, .73),
                             (light, -2.23, 1.55, .25, .48), (trim, -2.21, 5.36, .31, .83),
                             (light, -2.26, 5.68, .105, .29)]:
        relief(mat, 1, [(0, y, z + h), (w, y, z), (0, y, z - h), (-w, y, z)], .31)
