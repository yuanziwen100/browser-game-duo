"""Luokun's wine felt beret, leather binding and folded brass wings.

Dimensions are in head-local millimetres. Positive X is the wearer's left.
"""

from math import cos, exp, sin, tau


def _band(t, lite):
    s, c = sin(t), cos(t)
    # Follow the broader occiput and draw in at the temples. The underside
    # of the binding disappears into the hair, including at the nape.
    r = 88 + 14.6*c*c - 2.3*c + 1.3*max(0, -c) + 1.9*lite
    y = 158 + 8*c + 3.3*s + .7*sin(3*t-.3)
    return r, y


def _binding(a, n):
    # Inward return, lower rolled edge, strap, top welt, hidden back.
    section = ((-10, .8, .41), (-1.8, 0, .71), (0, 1.4, 1.12),
               (-.2, 7.0, .94), (-.8, 9.3, .69), (-8, 8, .39))
    if a.lite:
        section = ((-12, 1, .53), (0, 0, .94), (-.5, 10, .84))
    verts, faces, light = [], [], []
    for j, (dr, dy, shade) in enumerate(section):
        for i in range(n):
            t = tau*i/n
            r, y = _band(t, a.lite)
            verts.append(((r+dr)*sin(t), y+dy, (r+dr)*cos(t)))
            light.append(shade)
            p, q = j*n+i, j*n+(i+1) % n
            faces.append((p, q, (q+n) % (n*len(section)), (p+n) % (n*len(section))))
    a.mesh('head', 'dark', _metres(verts), faces, None, True, light)


def _metres(points):
    return [(.001*x, .001*y, .001*z) for x, y, z in points]


def _profile(t, lite):
    s, c = sin(t), cos(t)
    r, y = _band(t, lite)
    # The free side turns under itself above the right ear. Towards the
    # badge the same folds open up and become a nearly upright front.
    d = ((1-.99*s-.11*c)*.5)**2.7
    back, high = max(0, -c)**2, max(0, s)**2
    return (
        (r-5,                  y+4.4,       .44),
        (r-1.2,                y+8.4,       .60),
        (r+2+6*d,              y+10-2*d,    .73),
        (r+5+13*d+3*back,      y+13-15*d,   .79),
        (r+8+20*d+7*back-3*high, y+17-30*d, .89),
        (r+10+22*d+9*back-3*high, y+21-33*d, 1.03),
        (r+12+22*d+8*back-4*high, y+26-32*d, 1.10),
        (r+12+20*d+8*back-4*high, y+36-32*d, 1.04),
        (r+11+14*d+4*back-5*high, y+49-32*d, 1.01),
        (r+5+10*d-7*high,      y+61-26*d,   1.03),
        (r-5+10*d-8*high,      232-22*d+4.8*c, 1.07),
        (r-16+6*d-8*high,      245-17*d+3.5*c, 1.11),
        (.66*r+4*d-6*high,     254-10*d+2*c, 1.06),
        (.45*r+3*d-4*high,     258-5*d+c,   1.02),
        (.22*r,                259-2*d+c,   1.04),
    )


def _felt(a, n):
    rings = (0, 3, 5, 7, 9, 11, 13) if a.lite else range(15)
    verts, faces, uv, light = [], [], [], []
    for k, j in enumerate(rings):
        for i in range(n):
            t = tau*i/n
            r, y, shade = _profile(t, a.lite)[j]
            # Diagonal compression just forward of the low fold and a
            # softer pinch behind it. Leave the badge area under tension.
            load = sin(j*tau/30)**1.5
            crease = exp(43*(cos(t+.84+.066*(j-7))-1))
            crease += .83*exp(35*(cos(t+2.49-.08*(j-7))-1))
            crease += .55*exp(48*(cos(t-2.2+.11*(j-5))-1))
            wave = .94*sin(3*t+.44*j) + .68*sin(5*t-.37*j) + .32*cos(9*t+.29*j)
            r += load*(wave-4.5*crease)
            y += load*(1.34*wave-2.1*crease)
            verts.append((r*sin(t), y, r*cos(t)))
            light.append(shade*(1+load*(.035*wave-.21*crease)))
            # Mirror a plain swatch of the wine texture across the body.
            uv.append((.15+.067*cos(4*t)*min(1, (15-j)/4), .60+.008*j))
            if k:
                p, q = (k-1)*n+i, (k-1)*n+(i+1) % n
                faces.append((p, q, q+n, p+n))
    pole = len(verts)
    verts.extend(((0, 157, 0), (0, 259.6, 0)))
    light.extend((.44, 1.04))
    uv.extend(((.15, .60), (.15, .72)))
    for i in range(n):
        q = (i+1) % n
        faces.extend(((q, i, pole), (pole-n+i, pole-n+q, pole+1)))
    a.mesh('head', 'wine', _metres(verts), faces, uv, True, light)
    return verts, faces


def _badge(a, shell, faces):
    # Only the front panels under the 46 mm pin can contribute. Fit each
    # stamped feather to the fabric at both levels of detail.
    panels = []
    for face in faces:
        points = [shell[i] for i in face]
        if (max(p[0] for p in points) < 8 or min(p[0] for p in points) > 60
                or max(p[1] for p in points) < 186 or min(p[1] for p in points) > 218
                or max(p[2] for p in points) <= 0):
            continue
        for i in range(1, len(points)-1):
            panels.append((points[0], points[i], points[i+1]))

    def fitted(u, v, relief):
        x, y = 34 + u*.91, 201 + v + .095*u
        for (x0, y0, z0), (x1, y1, z1), (x2, y2, z2) in panels:
            det = (x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
            if abs(det) < 1e-7:
                continue
            b = ((x-x0)*(y2-y0)-(x2-x0)*(y-y0))/det
            c = ((x1-x0)*(y-y0)-(x-x0)*(y1-y0))/det
            if min(b, c, 1-b-c) >= -1e-6:
                return x, y, z0+b*(z1-z0)+c*(z2-z0)+relief
        raise ValueError('Beret pin extends beyond front panel')

    verts, fs, light = [], [], []

    def stamp(shape, lift, core=False):
        base, m = len(verts), len(shape)
        u = sum(p[0] for p in shape)/m
        v = sum(p[1] for p in shape)/m
        verts.extend(fitted(x, y, lift) for x, y in shape)
        verts.append(fitted(u, v, lift+1.25))
        light.extend([.96]*m+[1.26])
        for i in range(m):
            p, q = base+i, base+(i+1) % m
            fs.append((p, q, base+m))
            if not a.lite:
                fs.append((q, p, p+m+1, q+m+1))
        if not a.lite:
            verts.extend(fitted(x, y, -1.2) for x, y in shape)
            light.extend([.49]*m)
            fs.append(tuple(reversed(range(base+m+1, base+2*m+1))))
        elif core:
            # The distal mesh keeps a single tapered pin through the roots
            # of both wing plates and into the felt.
            verts.append(fitted(u, v, -2.5))
            light.append(.48)
            for i in range(m):
                fs.append((base+(i+1) % m, base+i, base+m+1))

    feathers = (((2, 1), (16, 4.5), (20, 6.7), (23, 10), (7, 6)),
                ((2, -2.6), (12, -.8), (16.5, 3.2), (3.6, .0)),
                ((1, -6), (8, -5.5), (11.6, -2.1), (2, -3.9)))
    if a.lite:
        feathers = (((1, -6), (9, -5), (17, 1), (23, 10), (6, 5), (2, 1)),)
    for side in (1, -1):
        for wing in feathers:
            stamp([(side*x, y) for x, y in wing[::side]], 1.62)
    stamp(((0, -10), (4.1, -.1), (0, 8), (-4.1, -.1)), 3.06, True)
    a.mesh('head', 'gold', _metres(verts), fs, None, False, light)


def build(a):
    if a.kind != 3:
        return
    n = 14 if a.lite else 40
    _binding(a, n)
    _badge(a, *_felt(a, n))
