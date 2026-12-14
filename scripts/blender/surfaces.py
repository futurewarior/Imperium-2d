"""Distinct procedural terrain for the four rocky secondary worlds."""


def terrain_light(s, relief, distance):
    normal = s.node('Bump', {'Height': relief, 'Strength': .68, 'Distance': distance}).outputs['Normal']
    direct = s.vector('DOT_PRODUCT', normal, (-.72, -.4, .57))
    return s.ramp(direct, (0, .048), (.12, .29), (.75, 1.07), (1, 1.25))


def fault(s, p, scale, warp):
    bend = s.vector('SCALE', s.noise(p, 5, 6, color=True), warp)
    return s.node('TexVoronoi', {'Vector': s.vector('ADD', p, bend), 'Scale': scale},
                  feature='DISTANCE_TO_EDGE').outputs['Distance']


def nivis(s, p, sun):
    # The fractured shell is partially submerged. Blue light escapes through the cracks.
    ice = s.noise(p, 2.44, 8, .59, .32)
    fissures = s.math('MINIMUM', fault(s, p, 3.8, .18), s.math('MULTIPLY', fault(s, p, 11, .13), 4))
    plate = s.ramp(fissures, (0, .04), (.013, .46), (.03, 1), (.086, .91))
    blocks = s.math('MULTIPLY', ice, plate)
    frost = s.ramp(blocks, (.09, '006995'), (.34, '087090'), (.397, '3bbad1'),
                   (.414, 'a1f2ff'), (.453, 'd5faff'), (.58, 'f8ffff'), (.78, '94c8fb'))
    body = s.vector('SCALE', frost, terrain_light(s, blocks, .032))
    twilight = s.ramp(sun, (0, .09), (.25, .48), (.56, .17))
    emission = s.math('MULTIPLY', twilight, s.ramp(fissures, (0, 1), (.016, .21), (.04, 0)))
    return s.mix(body, '1bfffa', emission, 'ADD')


def karth(s, p, sun):
    # Copper plate districts and glowing factory corridors, aligned to local meridians.
    u = s.vector('DOT_PRODUCT', p, (.94, .08, .33))
    v = s.vector('DOT_PRODUCT', p, (-.33, 0, .94))
    depth = s.vector('DOT_PRODUCT', p, (0, -1, 0))
    longitude = s.math('ARCTAN2', u, depth)
    latitude = s.math('ARCSINE', v)

    def stripe(a, k):
        return s.math('ABSOLUTE', s.math('SINE', s.math('MULTIPLY', a, k)))

    seams = s.math('MINIMUM', stripe(longitude, 13), stripe(latitude, 12))
    lines = s.math('MINIMUM', stripe(longitude, 52), stripe(latitude, 48))
    district = s.node('CombineXYZ', {'X': longitude, 'Y': latitude}).outputs[0]
    tile = s.vector('SCALE', district, 16)
    grid = s.vector('FLOOR', tile)
    alloy = s.noise(grid, .88, 2)
    copper = s.ramp(alloy, (.28, '171621'), (.43, '342431'), (.5, '784230'),
                    (.561, 'd57942'), (.75, 'edaf78'))
    mask = s.ramp(lines, (0, .11), (.22, 1))
    rivets = s.noise(p, 98, 3)
    panel = s.math('MULTIPLY', mask, s.math('ADD', .4, rivets))
    relief = s.math('MULTIPLY', panel, s.ramp(seams, (0, .06), (.17, 1)))
    steel = s.vector('SCALE', copper, s.math('MULTIPLY', relief, terrain_light(s, relief, .006)))
    foundry = s.ramp(s.noise(p, 4.3, 5), (.44, 0), (.59, .68), (.71, 1))
    furnace = s.ramp(seams, (0, 1), (.094, .42), (.22, .05), (.41, 0))
    glow = s.math('ADD', furnace, s.ramp(rivets, (.61, 0), (.73, 1)))
    return s.mix(steel, s.vector('SCALE', 'ff9e38', 4.5), s.math('MULTIPLY', foundry, glow), 'ADD')


def lyra(s, p, sun):
    # Branching rivers cut through the canopy. Mist collects along the lowlands.
    height = s.noise(p, 2.8, 8, .59, .44)
    river = fault(s, p, 2.13, 1.18)
    water = s.ramp(river, (.015, 0), (.031, .4), (.042, 1))
    basin = s.ramp(height, (.359, 0), (.406, 1))
    dry = s.math('MULTIPLY', water, basin)
    jungle = s.ramp(height, (.36, '70d645'), (.456, '18883e'), (.53, '10453a'),
                    (.616, '4da53d'), (.686, 'c9de43'), (.773, '7faf53'))
    riverbed = s.ramp(height, (.18, '021938'), (.38, '008d86'), (.42, '66eac0'), (.58, '198ea4'))
    leaves = s.noise(p, 52, 4, .63)
    relief = s.math('MULTIPLY', dry, s.math('ADD', height, s.math('MULTIPLY', leaves, .214)))
    surface = s.mix(riverbed, jungle, dry)
    haze = s.noise(s.vector('MULTIPLY', p, (1.3, 1, 3.74)), 3.8, 6, .54, .83)
    clouds = s.ramp(haze, (.536, 0), (.614, .15), (.73, .94))
    land = s.vector('SCALE', surface, terrain_light(s, relief, .048))
    light = s.ramp(sun, (0, '0f2422'), (.28, '9bd6bb'), (.76, 'fbffe2'))
    return s.mix(land, light, clouds)


def silex(s, p, sun):
    # An eroded escarpment crosses wind-swept dunes and salt flats.
    normal = (.43, -.16, .888)
    latitude = s.vector('DOT_PRODUCT', p, normal)
    strata = s.noise(p, 2.7, 7, .54, .32)
    course = s.math('ADD', latitude, s.math('MULTIPLY', strata, 1.55))
    cleft = s.math('ABSOLUTE', s.math('SUBTRACT', course, 1.04))
    rock = s.ramp(cleft, (.02, '68262c'), (.053, '993827'), (.095, 'd87031'), (.112, '823822'),
                  (.162, 'f0a74c'), (.193, 'bc5a2a'), (.274, 'f3b257'))
    sand = s.ramp(strata, (.24, 'a64520'), (.45, 'f19737'), (.58, 'ffd77c'), (.67, 'fff1b7'))
    shore = s.ramp(cleft, (.16, 0), (.32, 1))
    desert = s.mix(rock, sand, shore)
    wind = s.noise(s.vector('MULTIPLY', p, (1.7, 1, 2.7)), 1.75, 5)
    dunes = s.math('ADD', latitude, s.math('MULTIPLY', wind, .57))
    crests = s.math('SINE', s.math('MULTIPLY', dunes, 92))
    relief = s.math('ADD', s.math('MULTIPLY', shore, .22), s.math('MULTIPLY', crests, .033))
    stone = s.math('ADD', strata, relief)
    return s.vector('SCALE', desert, terrain_light(s, stone, .061))
