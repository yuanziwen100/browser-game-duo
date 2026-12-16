"""Elbow to wrist, measured in millimetres from the moving elbow pivot."""

from math import cos, exp, pi, sin


# Y, outboard and forward offsets, half-width and half-depth of the arm,
# allowance for the sleeve, slope of its folds and shading under the folds.
_SECTIONS = (
    (  45,  0, -2, 19, 20,  2,   0,  .80),
    (  34,  0, -3, 36, 37,  4,   0,  .83),
    (  20,  0, -3, 46, 47,  5,  -1,  .85),
    (   7,  0, -3, 51, 51,  6,  -2,  .78),
    (  -4,  0, -2, 52, 51,  6,  -3,  .87),
    ( -13,  0, -1, 51, 50,  3,  -5,  .80),
    ( -20,  0,  0, 51, 50,  8,  -4, 1.00),
    ( -31,  1,  1, 52, 52,  5,   2,  .89),
    ( -45,  2,  2, 54, 54,  8,   9, 1.00),
    ( -66,  2,  2, 55, 55,  6,  14,  .95),
    ( -88,  2,  2, 54, 55,  7,   6,  .99),
    (-112,  1,  1, 52, 53,  6,  -6,  .97),
    (-138,  0,  1, 49, 50,  8, -13, 1.00),
    (-159, -1,  1, 46, 48,  5,  -5,  .89),
    (-175, -1,  1, 44, 46, 10,   5, 1.00),
    (-189, -1,  0, 42, 45,  6,  10,  .87),
    (-201,  0,  0, 41, 44, 10,   7, 1.01),
    (-209,  0,  0, 40, 43,  8,   4,  .95),
    (-215,  0,  0, 40, 43,  2,   2,  .79),
    (-227,  0,  0, 39, 42,  0,   0,  .97),
    (-246,  0,  0, 37, 39,  0,   0,  .97),
    (-264,  0,  0, 35, 36,  0,   0,  .96),
    (-277,  0,  0, 34, 34,  0,   0,  .95),
    (-289,  0,  0, 35, 34,  0,   0,  .89),
    (-301,  0,  0, 33, 32,  0,   0,  .76),
)
_LITE = (0, 2, 5, 9, 12, 16, 19, 23, 24)


def _profile(y, t):
    # Smooth angular lobes wrap around the section, including the inner seam.
    def lobe(centre, sharpness):
        return exp(sharpness * (cos(t - centre) - 1))

    def span(centre, width):
        return exp(-((y - centre) / width) ** 2)

    # Olecranon and the hollow between the two flexor masses.
    hollow = span(-13, 10) * lobe(1.72, 6)
    lift = 6 * span(0, 21) * lobe(-1.54, 9) - 6 * hollow
    lift += 3.6 * span(-4, 16) * lobe(3.02, 12)
    # The radial side sweeps forward while the ulnar border remains palpable.
    lift += 4.3 * span(-72, 64) * lobe(.44 - .0035*y, 7)
    lift += 3.2 * span(-62, 53) * lobe(2.38, 7)
    lift -= 1.9 * span(-79, 58) * lobe(1.63, 10)
    lift += 2.2 * span(-93, 62) * lobe(-.42, 6)
    ulna = -1.56 - .0024*y
    lift += span(-127, 94) * (2.1*lobe(ulna, 22) - 1.3*lobe(ulna + .41, 14))
    # Stagger the styloids. Keep the watch seat and wrist joint clear.
    lift += 3.1 * span(-266, 10) * lobe(-.92, 19)
    lift += 2.3 * span(-278, 8) * lobe(1.19, 17)
    return lift, hollow


def build(a):
    sleeve = a.kind >= 2
    mat = a.shirt if sleeve else 'elbow'
    rows = _LITE if a.lite else range(len(_SECTIONS))
    n = 8 if a.lite else 20
    for side in (-1, 1):
        verts, faces, uv, ao = [], [], [], []
        phase = .93*side + .52*a.kind
        for index in rows:
            y, dx, dz, rx, rz, extra, bias, shade = _SECTIONS[index]
            base = len(verts)
            for i in range(n):
                t = 2*pi*i/n - pi
                c, s = cos(t), sin(t)
                lift, hollow = _profile(y, t)
                if sleeve:
                    # Cloth bridges the hollow. Diagonal folds turn as
                    # they gather against the narrower wrist opening.
                    h = y + bias*(.68*c - .19*s + .13*sin(2*t + phase))
                    grain = 1.57*sin(4*t + .017*y + phase) + .86*cos(7*t - .01*y)
                    lift = .39*lift + extra + min(1, extra/5)*grain
                    value = shade - .055*hollow
                else:
                    h = y + 4.2*c*exp(-((y+14)/24)**2) if -88 < y < 34 else y
                    value = 1 - .13*hollow - .17*exp(-((y-7)/15)**2)
                    value -= .11*max(0, (-y-278)/23)
                x = side*(dx + c*(rx + lift))
                z = dz + s*(rz + lift)
                verts.append((.001*x, .001*h, .001*z))
                uv.append((.09 + .80*abs(t)/pi + .035*side, (h+306)/360))
                ao.append(value)
                if base:
                    p, q = base+i, base+(i+1)%n
                    faces.append((p-n, q-n, q, p))
        faces.extend((tuple(reversed(range(n))), tuple(range(base, base+n))))
        if side < 0:
            faces = [face[::-1] for face in faces]
        a.mesh('lower'+str(side), mat, verts, faces, uv, True, ao)
