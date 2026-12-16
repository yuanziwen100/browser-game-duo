"""Field shirt cut in millimetres relative to the chest joint."""

from math import cos, exp, pi, sin


# Height, half width, half depth, centre Z, fold inclination and relief.
# The chest and the trapezius share the same continuous cloth surface.
_CUT = (
    (-29, 160, 111, -5,   0,  0),
    ( 18, 162, 112, -3,   3,  1),
    ( 39, 166, 115, -2,   8,  5),
    ( 51, 163, 114, -2,   9, -4),
    ( 63, 165, 114, -1,   9,  3),
    ( 76, 161, 111,  0,   8, -5),
    ( 89, 161, 112,  0,   5,  4),
    (109, 158, 110,  0,  -6, -4),
    (120, 159, 110,  1,  -9,  4),
    (137, 158, 110,  2, -10, -2),
    (166, 160, 111,  3,   0,  1),
    (200, 164, 113,  4,   9,  0),
    (222, 168, 116,  5,  17,  3),
    (235, 170, 118,  6,  20, -5),
    (249, 173, 119,  7,  21,  5),
    (264, 176, 121,  7,  18, -4),
    (277, 179, 122,  8,  12,  2),
    (296, 182, 122,  9,   0,  0),
    (328, 195, 122, 11,   0,  0),
    (368, 211, 119, 16,   0,  0),
    (405, 220, 114, 22,   0,  0),
    (425, 201, 109, 22,   0,  0),
    (441, 166,  99, 23,   0,  0),
    (456, 121,  86, 24,   0,  0),
    (470,  87,  76, 25,   0,  0),
)


def _body(a):
    if a.lite:
        rows = [_CUT[i] for i in (0, 2, 9, 14, 17, 19, 20, 22, 24)]
        samples = [(i*pi/6, 0, 1) for i in range(-6, 6)]
    else:
        rows = _CUT
        samples = [(i*pi/12, 0, 1) for i in range(-12, 12) if abs(i) != 6]
        # Fold a narrow strip of the fabric back on itself at each side.
        for side in (-1, 1):
            for angle, lift, shade in ((-.052, 0, 1), (-.024, 1.8, 1.03),
                                       (0, 1.5, 1), (.018, -1, .69), (.044, 0, 1)):
                samples.append((side*(pi/2+angle), lift, shade))
        samples.sort()

    verts, faces, uv, ao, front = [], [], [], [], []
    n = len(samples)
    phase = .73*a.kind
    for r, (y, width, depth, centre, rise, ridge) in enumerate(rows):
        panel = []
        loose = max(0, min(1, (y+29)/80, (296-y)/46))
        chest = exp(-((y-328)/88)**2)
        seam = max(0, min(1, (y+29)/54, (296-y)/55))
        for angle, lap, tone in samples:
            s, c = sin(angle), cos(angle)
            # Cloth gathers above the belt, then pulls diagonally outward
            # under each arm. The wet centre panel lies close to the chest.
            bias = .84*s*s + .15*sin(3*angle+phase) - .21*c
            h = y + rise*bias
            fold = ridge*(.26+.64*s*s+.18*sin(3*angle+.022*y+phase))
            slack = loose*(1.6*sin(7*angle+.014*y+phase) + .9*cos(5*angle-.03*y))
            relief = fold + slack + seam*lap
            x = s*(width*(1+.13*c*c)+relief)
            z = centre + c*(depth*(1+(.22+.13*chest)*s*s)+relief)
            # Break the centreline subtly over the sternum and spine.
            hollow = chest*exp(-(s/.18)**2)
            z -= c*hollow*(3 if c > 0 else 6)
            verts.append((.001*x, .001*h, .001*z))
            if y >= 296 and abs(angle) <= pi/2:
                panel.append((x, z))
            u = angle/pi if abs(angle) <= pi/2 else (1 if angle > 0 else -1)-angle/pi
            uv.append((.5+.96*u, (h+29)/499))
            shade = 1 + .032*min(0, fold) - .065*hollow - .12*chest*s*s
            ao.append(shade*(1+seam*(tone-1)))
        if panel:
            front.append((y, panel))
        if r:
            start = (r-1)*n
            for i in range(n):
                p, q = start+i, start+(i+1)%n
                faces.append((p, q, q+n, p+n))
    faces.append(tuple(reversed(range(n))))
    # A folded rib-knit lining curves downwards toward the neck. A plain
    # triangle fan across the opening stretched the weave like a paper lid.
    for w,d,y,bright in [(72,67,466,.49),(67,62,475,.68),(64,60,476,.48),(53,52,468,.29),(32,31,452,.18)]:
        p0=len(verts)
        for i,(angle,_,_) in enumerate(samples):
            x=w*sin(angle)
            z=24+d*cos(angle)
            v=y-9*max(0,cos(angle))**2+sin(4*angle+phase)*1.33
            verts.append((x*.001,v*.001,z*.001))
            uv.append((.5+x*.0028,.59+z*.0028))
            ao.append(bright*(.82+.18*cos(3*angle)))
            p=p0+i
            q=p0+(i+1)%n
            faces.append((p-n,q-n,q,p))
    faces.append(tuple(range(len(verts)-n,len(verts))))
    a.mesh('chest', a.shirt, verts, faces, uv, True, ao)
    return front


def _surface(front, x, y):
    """Sample the sewn front panel, including the coarser distant mesh."""
    for (low, bottom), (high, top) in zip(front, front[1:]):
        if low <= y <= high:
            t = (y-low)/(high-low)
            for i, ((bx, bz), (tx, tz)) in enumerate(zip(bottom, top)):
                xx, zz = bx+t*(tx-bx), bz+t*(tz-bz)
                if i and px <= x <= xx:
                    return pz+(x-px)*(zz-pz)/(xx-px)
                px, pz = xx, zz
    raise ValueError('Collar outside the chest panel')


# Each collar leaf runs from a softly squared point back to the neck.
# Inner edge X/Y, outer edge X/Y, clearance at the hem, height of the roll.
_LEAF = (
    (82, 342,  90, 340,   6,  .5),
    (38, 363,  93, 348,   5,   2),
    (16, 377, 104, 376,   4,   6),
    (32, 409, 117, 411,   4,   9),
    (48, 430, 108, 435,   4,   8),
    (61, 447,  95, 450,   3,   4),
    (72, 462,  83, 465,  -1,   0),
)


def _collar(a, front, side):
    rows = [_LEAF[i] for i in (0, 2, 3, 4, 5, 6)] if a.lite else _LEAF
    across = (0, 1) if a.lite else (0, .06, .28, .54, .94, 1)
    verts, faces, uv, ao = [], [], [], []
    n, m = len(across), len(rows)
    count = n*m
    shift = side*(1.5, -2.5, 3, -.8)[a.kind]
    for layer in (0, 1):
        for j, (xi, yi, xo, yo, lift, roll) in enumerate(rows):
            free = 1-j/(m-1)
            for i, u in enumerate(across):
                x = side*(xi+(xo-xi)*u+free*shift)
                y = yi+(yo-yi)*u + 1.4*free*shift
                arc = .72 if a.lite else sin(pi*u)*(1.26-.65*u)
                z = _surface(front, x, y)+lift+roll*arc-3.5*layer
                verts.append((.001*x, .001*y, .001*z))
                uv.append((.5+.0024*x, .67+.002*(y-330)))
                ao.append(.66 if layer else (.85 if i in (0, n-1) else 1+.05*arc))
                if i and j:
                    p = len(verts)-1
                    # Match the diagonal on both plies so their separation
                    # stays constant even over the steeply curved shoulder.
                    for f in ((p-n-1, p-n, p), (p-n-1, p, p-1)):
                        faces.append(f[::-1] if layer else f)
    edge = (list(range(n)) + list(range(2*n-1, count, n))
            + list(range(count-2, count-n-1, -1)) + list(range(count-2*n, 0, -n)))
    for p, q in zip(edge, edge[1:]+edge[:1]):
        faces.append((q, p, p+count, q+count))
    if side < 0:
        faces = [f[::-1] for f in faces]
    a.mesh('chest', a.shirt, verts, faces, uv, True, ao)


def build(a):
    front = _body(a)
    for side in (-1, 1):
        _collar(a, front, side)
