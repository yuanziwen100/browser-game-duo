"""Tapered field trousers, in the local frame of each knee."""

from math import cos, pi, sin


# Sections in mm. Height, centre Z, half width/depth, bias of fold, gathering,
# and shade. The first two sections disappear inside the boot collar. The
# upper rings tuck 2 mm inside the 70 x 74 mm half-section of the thigh.
_SECTIONS = (
    (-306,  -8, 48, 56,  0, 0.0, .70),
    (-272,  -9, 53, 62,  0, 0.0, .76),
    (-266,  -9, 54, 63,  0, 0.0, .83),
    (-262,  -9, 56, 65,  1, 0.1, .96),
    (-253,  -9, 56, 65,  3, 0.2, .95),
    (-251,  -9, 55, 64,  3, 0.3, .72),
    (-247,  -9, 64, 72,  5, 2.1, .88),
    (-237,  -9, 67, 75, 10, 4.3, 1.0),
    (-223, -10, 63, 71, 16, 3.8, .89),
    (-206, -11, 65, 73,  7, 3.6, 1.0),
    (-188, -12, 64, 74, -7, 2.8, .96),
    (-161, -13, 68, 79,-14, 1.8, 1.0),
    (-124, -13, 72, 83, -6, 1.1, 1.0),
    ( -83, -10, 71, 80,  6, 2.5, 1.0),
    ( -63,  -6, 70, 78, 13, 2.3, 1.0),
    ( -50,  -5, 67, 76, 12, 2.1, .93),
    ( -39,  -3, 69, 75,  7, 1.3, 1.0),
    ( -27,   1, 68, 72,  3, 0.7, .92),
    ( -21,   1, 68, 71,  0, 0.0, .78),
    ( -14,   2, 67, 70,  1, 0.1, .95),
    (   0,   3, 68, 72,  0, 0.0, 1.0),
    (  17,   3, 65, 69,  1, 0.5, 1.0),
    (  34,   0, 58, 61,  0, 0.0, .98),
    (  45,   0, 45, 47,  0, 0.0, .95),
)
_LITE = (0, 2, 5, 7, 10, 12, 16, 20, 23)


def build(a):
    # Match the angular spacing and rolled seam of the neighbouring thigh.
    if a.lite:
        samples = [(i * pi / 4, 0, 1) for i in range(-4, 4)]
    else:
        samples = [(i * pi / 8, 0, 1) for i in range(-8, 8) if i]
        samples += [(-.082, -.4, .84), (-.054, 1.45, .99),
                    (0, 1.8, 1.04), (.043, 1.4, 1), (.066, -.7, .76)]
        samples.sort()

    n = len(samples)
    for side in (-1, 1):
        contour = samples[::-side]
        verts, faces, uv, ao = [], [], [], []
        knee_phase = .71 * side + .39 * a.kind
        phase = .71 * a.kind + 1.31 * side
        for j in (_LITE if a.lite else range(len(_SECTIONS))):
            y, z, width, depth, bias, gather, shade = _SECTIONS[j]
            base = len(verts)
            # The common ring is 13 mm up a 525 mm trouser panel.
            v = (-8 - y) / 525 if y <= -21 else (45 - y) * 13 / (66 * 525)
            twist = -.064 + .045 * sin(5 * v + knee_phase)
            for k, (raw, lap, shade_lap) in enumerate(contour):
                angle = side * (pi / 2 - raw - twist)
                xdir, zdir = sin(angle), cos(angle)
                outside = side * xdir
                # One continuous panel with a rolled seam down the outside.
                # Stagger the compressed folds of the two legs.
                tilt = .74 * outside + .26 * sin(2 * angle + phase)
                height = y + bias * tilt
                p = angle + .002 * y
                fold = gather * (.77 * sin(5*p + phase) + .45 * cos(7*p - phase))
                if 6 <= j <= 11:
                    fold += (0, 2.2, -1.4, 2.7, -1.8, .7)[j-6] * cos(2*angle + phase)
                if j in (8, 10):
                    fold -= (1 + sin(angle + phase)) * 1.5
                if 14 <= j <= 17:
                    # The cloth at the kneecap is taut. It bunches behind it.
                    fold += (1 - zdir) * (1.0, -2.0, 1.4, -.2)[j - 14]
                if j == 12:
                    height += 8 * outside
                value = shade
                rounding = 0
                # At rest, the two meshes meet exactly along this ring.
                if y == -21:
                    angle_knee = raw + twist
                    end = 18 * v
                    fold = end * (1.35*sin(5*angle_knee + 2*v + knee_phase)
                                  + .82*cos(3*angle_knee - 4*v + knee_phase) + lap)
                    rounding = 1
                    value *= shade_lap
                elif 3 <= j <= 20:
                    fold += lap
                    value *= shade_lap
                    rounding = min(1, max(0, (y + 80) / 53))
                verts.append((xdir * (width + fold + 4*rounding*zdir**2) * .001,
                              height * .001,
                              (z + zdir * (depth + fold + 6*rounding*xdir**2)) * .001))
                # Mirror the twill at the side seams to keep the mesh welded.
                u = .10 + .77 * abs(raw) / pi + .065 * sin(raw)
                uv.append((u + .04*side + .022*sin(3*v + knee_phase), v))
                ao.append(value)
                if base:
                    b = base + k
                    c = base + (k + 1) % n
                    faces.append((b - n, c - n, c, b))
        faces.append(tuple(reversed(range(n))))
        faces.append(tuple(range(base, base + n)))
        a.mesh('shin' + str(side), a.trousers, verts, faces, uv, True, ao)
