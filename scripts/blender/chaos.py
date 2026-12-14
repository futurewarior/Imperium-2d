"""Obsidian crescent with forked sails, a glowing central lens and radial ribs."""
from geometry import box, hull, lathe, material, plate


def build():
    dark = material('Obsidian', '20182d', .56)
    iron = material('Smoked metal', '665572', .73)
    copper = material('Copper edge', 'ef633c', .72)
    red = material('Crimson lacquer', 'b91632', .37)
    ember = material('Molten seams', 'ff3809', .05, 4)
    flame = material('Amber lens', 'ff9d34', .05, 6)

    hull(dark, [(-6.48, 0, 1.53, -.71, 1.75), (-4, 0, 2.85, -.95, 2.65),
                (-.7, 0, 2.09, -.75, 2.31), (3, 0, 1.31, -.42, 1.4),
                (8.33, 0, .04, -.04, .26)])
    for s in (-1, 1):
        # The wings sweep forward, past the narrower central body.
        wing = [(-5.96, 1.76, .35, -.03, 1.44), (-4.2, 2.5, 1.34, -.4, 2.1),
                (-1.79, 3.82, 1.49, -.83, 1.97), (1.3, 4.77, 1.21, -.47, 1.44),
                (4.38, 5.57, .62, -.08, .97), (6.28, 5.88, .04, .69, .08)]
        hull(dark, wing, s)
        hull(red, [(x, y + w * .13, w * .86, z + h * .54, h * .55)
                   for x, y, w, z, h in wing], s)
        hull(copper, [(x, y + w * .88, w * .12, z + h * .4, h * .4)
                      for x, y, w, z, h in wing], s, .01)
        hull(ember, [(x, y - w * .92, w * .12, z + h * .32, h * .45)
                     for x, y, w, z, h in wing], s, .01)
        # Repeated, descending rows of ridges across the outer mantle.
        for i in range(5):
            x = -4.13 + i * 1.33
            y = 2.18 + i * .77 - .04 * i * i
            h = 2.2 - .24 * i
            hull(iron, [(x - .35, y, .35, .02, h),
                        (x + .75, y + .81, .48, .18, h * .69),
                        (x + 1.68, y + 1.26, .04, .55, .12)], s)
            hull(ember, [(x - .13, y, .085, h - .18, .16),
                         (x + .91, y + .89, .04, h * .61, .24)], s, .01)
        hull(red, [(-4.3, 1.37, .98, .36, 1.59), (-.61, 2.1, .63, -.14, 1.5),
                   (3.81, 3.41, .05, .01, .19)], s)
        hull(copper, [(-1.48, 1.23, .63, .73, .85), (1.73, 1.36, .44, .54, .69),
                      (5.21, 2.47, .02, .11, .13)], s)
        hull(red, [(1.13, .86, .76, .13, 1.26), (3.88, .64, .62, -.31, 1.51),
                   (8.47, .02, .02, .04, .2)], s)
        hull(ember, [(.37, .35, .14, 1.03, .41), (4.4, .39, .13, .69, .39),
                     (7.94, .08, .018, .08, .25)], s, .02)
        for i in range(4):
            x = 1.5 + .81 * i
            plate(dark, [(x, .55), (x + .38, .56), (x + 1.02, 1.34 - .11 * i),
                         (x + .74, 1.41 - .11 * i)], .05, 1.28 - .13 * i, s)
        for i in range(3):
            y = (.83 + i * .91) * s
            x = -6.03 + i * .42
            lathe(iron, x, y, .32, [(-.82, .48), (.29, .71), (1.39, .54)], True)
            lathe(red, x, y, .32, [(-.98, .57), (-.77, .57)], True)
            lathe(ember, x, y, .32, [(-1.06, .37), (-.96, .37)], True)
        hull(red, [(-6.89, 1.61, .04, 2.85, .09), (-4.1, 1.15, .41, .7, 1.79),
                   (-2, 1.63, .14, .87, .84)], s)
        for i in range(4):
            box(ember, -5.73 + .54 * i, s * .55, 1.18 + i * .17, .18, .66, .22)
    lathe(iron, -1.08, 0, 1.31, [(0, 1.84), (.57, 1.68), (.71, 1.44)], sides=10)
    lathe(ember, -1.08, 0, 1.96, [(0, 1.55), (.14, 1.45)])
    lathe(dark, -1.08, 0, 2.1, [(0, 1.34), (.26, 1.22)])
    lathe(red, -1.08, 0, 2.24, [(0, .98), (.39, .83), (.53, .58)])
    lathe(flame, -1.08, 0, 2.77, [(0, .51), (.14, .31)])
    hull(dark, [(-5.94, 0, .04, 3.49, .08), (-3.82, 0, .52, 1.27, 1.15),
                (-2.23, 0, .24, 1.34, .71)])
