"""Cargo trouser legs from the seat to the overlap with the shin."""

from math import cos, pi, sin


# Millimetres from the hip joint, top down. Positive lateral offset is
# outboard on both legs. Last fields are fold group, tilt and relief.
_CUT = (
    #  y   side   z   width/2  depth/2   group  tilt  relief
    (  65,  -15,  -6,    74,      86,      0,     0,    0),
    (  26,   -5,  -6,    91,     111,      0,     3,    0),
    ( -12,    0,  -5,    96,     115,      0,    11,    1),
    ( -43,    0,  -3,    95,     111,      0,    19,    3),
    ( -56,    0,  -2,    94,     109,      0,    19,   -5),
    ( -72,    0,  -1,    94,     108,      0,    16,    3),
    (-110,    1,   0,    93,     105,      0,     8,    0),
    (-161,    1,   2,    90,     100,      1,     0,    0),
    (-209,    0,   4,    88,      96,      1,    11,    1),
    (-249,   -1,   4,    86,      92,      1,    21,    3),
    (-272,   -1,   5,    84,      89,      1,    27,    6),
    (-285,   -1,   5,    83,      88,      1,    26,   -5),
    (-301,   -1,   6,    82,      86,      1,    20,    2),
    (-323,   -1,   6,    81,      84,      2,     3,    4),
    (-338,   -1,   7,    80,      83,      2,    11,    7),
    (-347,   -1,   7,    79,      82,      2,    12,   -6),
    (-358,   -1,   7,    78,      81,      2,    12,    2),
    (-370,    0,   7,    77,      80,      3,     4,    5),
    (-381,    0,   7,    76,      79,      3,    10,   -4),
    (-390,    0,   6,    75,      78,      3,    10,    4),
    (-403,    0,   5,    73,      76,      3,     6,    0),
    (-426,    0,   3,    70,      74,      3,     1,    0),
    (-447,    0,   1,    68,      71,      3,     0,    0),
    (-460,    0,   0,    62,      65,      3,     0,    0),
)


def build(a):
    if a.lite:
        rows = [_CUT[i] for i in (0, 1, 6, 10, 11, 14, 18, 21, 23)]
        samples = [(i * pi / 4, 0, 1) for i in range(-4, 4)]
    else:
        rows = _CUT
        # The turned outer seam shares its vertices with the leg. The
        # pressed edge, raised lap and tucked edge travel with every fold.
        samples = [(i * pi / 8, 0, 1) for i in range(-8, 8) if i]
        samples += [(-.082, -.4, .84), (-.054, 1.45, .99),
                    (0, 1.8, 1.04), (.043, 1.4, 1), (.066, -.7, .76)]
        samples.sort()

    n = len(samples)
    for side in (-1, 1):
        verts, faces, uv, ao = [], [], [], []
        phase = .71 * side + a.kind * .39
        for r, (y, dx, dz, rx, rz, group, tilt, ridge) in enumerate(rows):
            v = (y + 460) / 525
            end = min(1, 18 * v, 18 * (1 - v))
            twist = -.064 + .045 * sin(5 * v + phase)
            for angle, lap, shade in samples:
                t = angle + twist
                c, s = cos(t), sin(t)
                # Tension from the inside of the hip gives way to loose
                # fabric below the pocket and compression behind the knee.
                slant = (.70*c + .21*s + .17*cos(3*t + phase),
                         -.68*c - .26*s + .16*sin(2*t + phase),
                         .68*c - .24*s + .16*cos(2*t - phase),
                         .25*c - .54*s - .19*sin(2*t + phase))[group]
                strength = (.47 - .30*c + .19*cos(2*t - phase),
                            .48 - .23*c + .27*sin(2*t + phase),
                            .61 + .36*sin(2*t + phase) + .10*c,
                            .58 - .34*s + .08*c)[group]
                fold = ridge * strength
                grain = end * (1.35*sin(5*t + 2*v + phase)
                               + .82*cos(3*t - 4*v + phase))
                # Cloth pulled down by the pocket gathers unevenly above
                # the knee. Keep both attachment rings undisturbed.
                slack = max(0, 1 - abs(y + 289) / 114)
                grain += slack * (2.3*sin(6*t + phase + 9*v) + 1.7*cos(4*t - 6*v))
                relief = fold + grain + end*lap
                # Slightly flatter side panels leave room for the pockets.
                x = side * (dx + c * (rx + relief + 4*s*s))
                z = dz + s * (rz + relief + 6*c*c)
                h = y + tilt * slant + slack*(9*sin(phase) + 7*cos(3*t + phase))
                verts.append((x * .001, h * .001, z * .001))

                # Fold the texture at the inseam and outseam. The rear
                # panel has a different bias so the pattern varies across it.
                u = .10 + .77 * abs(angle) / pi + .065 * sin(angle)
                uv.append((u + .04*side + .022*sin(3*v + phase), v))
                shadow = min(fold, 0) * .037 - .11 * max(0, -c) * v
                ao.append((.97 + shadow + .006*max(0, fold)) * shade)

            if r:
                start = (r - 1) * n
                for i in range(n):
                    p, q = start + i, start + (i + 1) % n
                    faces.append((p, q, q + n, p + n))

        faces.append(tuple(reversed(range(n))))
        faces.append(tuple(range(len(verts) - n, len(verts))))
        if side < 0:
            faces = [f[::-1] for f in faces]
        a.mesh('thigh' + str(side), a.trousers, verts, faces, uv, True, ao)
