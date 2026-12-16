"""Soft folded neck cloth. Dimensions are in millimetres in the chest frame."""

from math import asin, cos, pi, sin


# Fraction from hem to turned edge, relief, shadow. The last two samples
# return inside the shirt so the neck opening has a soft, closed lip.
_ROLL = (
    (.000, -4, .58), (.023, .7, .91), (.094, 3, 1.02),
    (.186, 2, .93), (.244, -2, .69), (.265, -3, .55),
    (.289, 3, .87), (.385, 6.2, 1.04), (.501, 4, .97),
    (.547, .4, .79), (.577, -2.7, .53), (.609, 2, .90),
    (.735, 5.1, 1.02), (.842, 2, .93), (.895, -.8, .74),
    (.925, 1.5, .96), (.970, 1.6, 1.01), (1., -2, .95),
    (.982, -10, .73), (.812, -21, .48), (.053, -20, .48),
)

# The loose end crosses the breast at a slant and disappears under the
# wrap on the wearer's left. Angle, lower/upper edge, distance from lining.
_LAP = (
    (-1.18, .19, .44, -6), (-1.04, .145, .43, 3),
    (-.87, .11, .405, 6.2), (-.71, .081, .39, 7.3),
    (-.54, .069, .40, 7.5), (-.36, .068, .43, 7.7),
    (-.17, .093, .466, 7.5), (.02, .154, .541, 7.3),
    (.21, .25, .64, 7.5), (.39, .367, .76, 7.9),
    (.55, .472, .836, 8), (.68, .555, .86, 7.1),
    (.76, .611, .854, 4.2), (.83, .67, .835, -5),
)


def _point(angle, t, relief, phase):
    s, c = sin(angle), cos(angle)
    front, back = max(0., c), max(0., -c)
    hem = 461 - 60*front**2.7 - 6*back**2 + 2.1*s + 2*sin(2*angle)
    rim = 505.5 + 1.5*s - 28*min(1., 1.25*front)**2 - 2*back
    # Relax the lowest fold over the collarbones and draw the upper one
    # towards the tucked end. Keep the pleat spacing uneven at the nape.
    bias = .092*s + .051*sin(2*angle+phase) - .048*c
    v = t + bias*sin(pi*t) + .032*sin(2*pi*t)*cos(3*angle-phase)
    y = hem + (rim-hem)*v
    relief *= .82 + .18*cos(2*angle-1.4*v+phase)
    relief += 1.6*sin(4*angle+phase+3*v) + .86*cos(7*angle-3*v)
    width = 108 - 29*v + 4*c*c
    depth = (121 - 32*v) if c >= 0 else (103 + 13*v)
    depth *= 1 + (.26 - .17*v)*s*s
    x = s*(width+relief)
    z = 29 + c*(depth+relief)
    return (.001*x, .001*y, .001*z)


def build(a):
    mat = ('khaki', 'cloth', 'khaki', 'wine')[a.kind]
    phase = (.23, 1.7, 3.85, 5.14)[a.kind]
    cuts = _ROLL
    n = 36
    if a.lite:
        cuts = [_ROLL[j] for j in (0, 2, 5, 7, 10, 12, 16, 17, 19, 20)]
        n = 12
    verts, faces, uv, ao = [], [], [], []
    for j, (t, relief, tone) in enumerate(cuts):
        for i in range(n):
            angle = 2*pi*i/n
            verts.append(_point(angle, t, relief, phase))
            uv.append((.5 + .94*asin(sin(angle))/pi, .29 + .275*t))
            ao.append(tone)
            p, q = j*n+i, j*n+(i+1)%n
            faces.append((p, q, (q+n) % (n*len(cuts)), (p+n) % (n*len(cuts))))
    a.mesh('chest', mat, verts, faces, uv, True, ao)

    cols = _LAP
    cross = ((0, -.5, .67), (.054, .8, 1.), (.19, 2, 1.02),
             (.41, 2.9, 1.), (.635, 1.2, .95), (.79, -.45, .78),
             (.94, .65, .97), (1, -.2, .81))
    if a.lite:
        cols = [_LAP[i] for i in (0, 3, 6, 9, 13)]
        cross = (cross[0], cross[3], cross[-1])
    verts, faces, uv, ao = [], [], [], []
    n, m = len(cols), len(cross)
    size = n*m
    for layer in (0, 1):
        for j, (v, roll, tone) in enumerate(cross):
            for i, (angle, lo, hi, lift) in enumerate(cols):
                t = lo + (hi-lo)*v
                angle += (.5-v)*(.13+.04*sin(2*angle+phase))
                verts.append(_point(angle, t, lift+roll-4.8*layer, phase))
                uv.append((.46+.26*angle, .52+.11*v))
                ao.append(.53 if layer else tone)
                if i and j:
                    p = len(verts)-1
                    face = (p-n-1, p-n, p, p-1)
                    faces.append(face[::-1] if layer else face)
    rim = (list(range(n)) + list(range(2*n-1, size, n))
           + list(range(size-2, size-n-1, -1)) + list(range(size-2*n, 0, -n)))
    for p, q in zip(rim, rim[1:]+rim[:1]):
        faces.append((q, p, p+size, q+size))
    a.mesh('chest', mat, verts, faces, uv, True, ao)
