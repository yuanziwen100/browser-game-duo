"""Scout's folded cotton scarf. Dimensions below are in head-local millimetres."""

from math import atan2, cos, hypot, pi, sin, tau


_KNOT = pi - .54  # +X is the wearer's left. The face points along +Z.

# Height across the scarf, relief, and light in the folds. The first and last
# rows turn under the two rolled hems, disappearing beneath the hair.
_FOLDS = (
    (-1, -1, .48), (-1, 1.1, .77), (-.94, 2.25, 1.06),
    (-.82, 2.05, .97), (-.71, 1.54, .81), (-.47, 2.84, 1.07),
    (-.26, 2.55, .97), (-.16, 1.58, .76), (.09, 3.14, 1.09),
    (.34, 2.42, .96), (.53, 1.86, .87), (.76, 2.75, 1.02),
    (.93, 2.36, 1.06), (1, 1.13, .8), (1, -1, .49),
)
_DISTANT = ((-1, -1, .57), (-1, 2.1, .91), (-.09, 3.35, 1.03),
            (1, 2.1, .95), (1, -1, .58))


def _fit(a, count):
    from mathutils.bvhtree import BVHTree

    scalp = BVHTree.FromPolygons(*a.data[('Sculpt', 'head')][0][1:3])

    def radius(t, y):
        s, c = sin(t), cos(t)
        hit = scalp.ray_cast((.21*s, .001*y, .21*c-.008), (-s, 0, -c))
        return 210 - 1000*hit[3]

    # Project the hair cap and the individual tapered locks onto the scalp.
    # Share clearance between neighbouring columns so that tension bridges
    # gaps in the fringe, instead of copying every lock into the fabric.
    samples = [[] for _ in range(count)]
    for layer in a.data[('Hair', 'head')]:
        for x, y, z in layer[1]:
            if not .129 < y < .216:
                continue
            z += .008
            phi = atan2(x, z)
            h = 1000*y
            lift = 1000*hypot(x, z) - radius(phi, h)
            u = (phi-_KNOT)*count/tau
            for i in range(round(u)-3, round(u)+4):
                gap = max(0., abs(i-u)-.78)*tau*82/count
                if lift > .35*gap:
                    samples[i % count].append((h, lift-.35*gap))

    def surface(i, t, h):
        hair = max((r - .34*max(0., abs(h-y)-5.5)
                    for y, r in samples[i]), default=0.)
        # The nape has an uninterrupted cap, with wider rows in the far mesh.
        floor = 4.94 if cos(t) < .31 else 0.
        r = radius(t, h)
        return r, r + max(floor, hair) + (1.82 if a.lite else .52)

    return surface


def _wrap(a):
    n = 20 if a.lite else 46
    rows = _DISTANT if a.lite else _FOLDS
    m = len(rows)
    surface = _fit(a, n)
    verts, faces, uv, light = [], [], [], []
    for i in range(n):
        t = _KNOT + tau*i/n
        s, c = sin(t), cos(t)
        front = .5 + .5*c
        pull = max(0., cos(t-_KNOT))**11
        mid = 166.7 + 6*front + .68*sin(2*t+.7) - .48*sin(3*t-1)
        half = 12.1 + 4.05*front - 5.5*pull + .44*sin(t+.6)
        lo, hi = max(153., mid-half), min(191., mid+half)
        if i == 0:
            anchor = mid, surface(i, t, mid)[1]+2
        for j, (v, depth, shade) in enumerate(rows):
            # Two long oblique creases converge into the back-left knot.
            drift = 1.6*sin(2*t+.75) + .94*sin(3*t-1.1+v)
            h = lo + (hi-lo)*(.5+.5*v) + (1-v*v)*drift*(1-.5*pull)
            scalp, outside = surface(i, t, h)
            crease = (.27*sin(4*t+2.4*v)+.12*cos(7*t-v))*(1-v*v)
            r = scalp+depth if depth < 0 else outside+depth+crease
            verts.append((.001*r*s, .001*h, .001*(r*c-8)))
            uv.append((.05+.9*abs(2*i/n-1), .291+.054*v))
            light.append(shade*(1-.22*pull+.043*crease))
            p, q = i*m, ((i+1) % n)*m
            k = (j+1) % m
            faces.append((p+j, q+j, q+k, p+k))
    a.mesh('head', 'red', verts, faces, uv, True, light)
    return anchor


# Height, lateral displacement, outward displacement, half width, half depth
# and twist. The two damp ends turn in opposite directions as they fall.
_TIE = (
    (-11, -4, 2, 4, 3, 0), (-9, -4, 4, 8, 5, -1),
    (-6, -3, 5, 10, 6.5, -1), (-3, -2, 5, 10, 7.6, -.5),
    (-1, 0, 4, 10.6, 5.9, .6), (1, 1, 5, 10, 7.5, 1),
    (4, 2, 5, 10.6, 7.1, 1.3), (8, 4, 4, 9, 5.8, .7),
    (10, 4, 1, 5, 3, 0),
)
_LONG = (
    (-2, -4, 3, 4, 2.9, 0), (-7, -8, 6, 5.1, 2.8, -.6),
    (-14, -12, 8, 6.5, 2.3, -1), (-24, -16, 10, 8.5, 1.9, -1.6),
    (-36, -18, 11, 9.4, 1.5, -2.6), (-49, -19, 11, 9, 1.2, -2.1),
    (-63, -19, 10, 8.6, 1.3, .5), (-77, -17, 7, 9.8, 1.2, 2.3),
    (-89, -16, 5.5, 10, 1.1, 3.6), (-99, -16, 6, 8.6, .87, 3),
)
_SHORT = (
    (-1, 3, 3, 5, 3, 0), (-6, 7, 6, 5.2, 2.5, 1.7),
    (-13, 12, 9, 6.8, 2.3, 2.4), (-20, 15, 11.5, 7.6, 2, 2.7),
    (-29, 17, 13, 8.4, 1.7, 2.3), (-39, 18, 14, 9.4, 1.3, 1.5),
    (-51, 18, 13, 9, 1.2, -.4), (-61, 16, 12, 9.1, 1, -2.3),
    (-69, 16, 12.5, 8, .93, -2.8),
)


def _tie(a, anchor, rows, end):
    h, r = anchor
    s, c = sin(_KNOT), cos(_KNOT)
    n = (4 if end else 5) if a.lite else 10
    if a.lite:
        rows = (rows[0], rows[2], rows[-3], rows[-1])
    verts, faces, uv, light = [], [], [], []
    for j, (dy, offset, lift, width, depth, twist) in enumerate(rows):
        for i in range(n):
            u, v = sin(tau*i/n), cos(tau*i/n)
            x = offset + width*u
            if end:
                # A cupped fabric section, with an angled cut at its tip.
                fold = end*(1.38*u*u-.61)*cos(.052*dy)
                tilt = -4.8*end*u if j == len(rows)-1 else 0.
            else:
                fold = .6*sin(3*u+.25*dy)
                tilt = 1.55*u
            z = r + lift + depth*v + twist*u + fold
            verts.append((.001*(s*z+c*x), .001*(h+dy+tilt), .001*(c*z-s*x-8)))
            uv.append((.57+.17*end+.004*x, .72+.0033*dy))
            light.append((.91+.14*v+.026*fold)*(.74 if end and j < 2 else 1))
            if j:
                p, q = (j-1)*n+i, (j-1)*n+(i+1) % n
                faces.append((p, q, q+n, p+n))
    faces.extend((tuple(reversed(range(n))), tuple(range(len(verts)-n, len(verts)))))
    if end:
        faces = [face[::-1] for face in faces]
    a.mesh('head', 'red', verts, faces, uv, True, light)


def build(a):
    if a.kind != 0:
        return
    anchor = _wrap(a)
    _tie(a, anchor, _TIE, 0)
    _tie(a, anchor, _LONG, -1)
    _tie(a, anchor, _SHORT, 1)
