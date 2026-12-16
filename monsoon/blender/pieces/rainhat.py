"""Soft field hat, measured in millimetres around the head bone."""

from math import asin, cos, exp, pi, sin, sqrt, tau


# Follow the fabric from the dark underside to the rolled binding and
# back to the crown. Each row gives reach, height offset, UV radius, tint.
_BRIM = (
    (-.15, -5.6, .312, .35), (.06, -3.1, .342, .47),
    (.56, -2.8, .410, .59), (.89, -2.8, .453, .64),
    (.98, -3.6, .468, .79), (1.017, -1.6, .475, .97),
    (.982, .88, .469, 1.24), (.917, .61, .458, 1.03),
    (.888, -.31, .454, .73), (.475, 0, .401, .97),
    (.00, 0, .334, .59),
)

# Height, tilt, width, depth, depth reduction at nape, fold amplitude,
# UV radius, tint. The two low rings also anchor the webbing.
_CROWN = (
    (168, 1., 88.0, 112, 12, .60, .323, .64),
    (191, .95, 86.1, 108, 11, .82, .274, .80),
    (207, .72, 84.8, 102, 10, 2.8, .239, 1.05),
    (223, .49, 81.2, 97, 9, 3.7, .203, .92),
    (234, .36, 77.6, 93, 9, 2.8, .179, 1.03),
    (238, .33, 73.7, 88, 9, 2.1, .168, .76),
    (241, .31, 72.3, 86, 9, 1.8, .161, 1.18),
    (246, .17, 46, 52, 4, 1., .098, .99),
)


def _column(t):
    s, c = sin(t), cos(t)
    front, back = max(0., c), max(0., -c)
    tilt = 7.4*c + 1.7*s + 1.36*sin(3*t-.54) - .85*sin(2*t)
    # Damp canvas falls more heavily at the nape. One temple has a
    # higher turn that fades out before it reaches the brow.
    drop = 34 + 4*back**2 - 27*front**2.7 - 13.6*exp(-((c-.54)/.245)**2)
    wave = (8.6*s - 5.7*sin(2*t-.37) + 5.3*sin(4*t+.43)
            - 3.2*cos(5*t-.54) + 1.5*sin(8*t+.15))*(1-.53*back)
    reach = (57 - .24*drop + 3.8*back + 3.4*sin(3*t-.47)
             + 2.2*sin(5*t) + .38*wave)
    rows = []
    for u, lift, radius, shade in _BRIM:
        f = max(0., u)
        h = 162.5 + tilt - drop*(.51*f + .49*f*f) + wave*f**1.84
        h += 1.73*sin(pi*f)*cos(3*t+.48) + lift
        d = u*reach + .6*sin(7*t+.3)
        rows.append(((s*(87.5+d), h, -8.5+c*(112-12*back**2+d)),
                     radius, shade))
    for h, slope, w, depth, trim, amp, radius, shade in _CROWN:
        v = (h-168)/78
        pleat = (.72*sin(5*t+2.6*v) - .47*cos(7*t-1.8*v)
                 + .37*sin(10*t+3.5*v) - .44*sin(3*t+.4))
        x = s*(w+amp*pleat) - 2.2*v*v
        y = h + slope*tilt + v*v*(2.37*sin(3*t-1.1) - 1.62*cos(5*t))
        z = -8.5 + c*(depth - trim*back**2 + amp*pleat) + 2.7*v
        rows.append(((x, y, z), radius, min(1.3, shade*(1 + .043*amp*pleat))))
    return rows


def _surface(a, mat, rings, ends=None):
    """Close a sequence of rings using end poles or a return fold."""
    n = len(rings[0])
    size = n*len(rings)
    faces = []
    for j in range(len(rings) - int(ends is not None)):
        for i in range(n):
            p, q = j*n+i, j*n+(i+1)%n
            faces.append((p, q, (q+n)%size, (p+n)%size))
    samples = [item for ring in rings for item in ring]
    if ends:
        samples.extend(ends)
        for i in range(n):
            q = (i+1)%n
            faces.extend(((i, size, q), (size-n+i, size-n+q, size+1)))
    vertices, uv, shade = zip(*samples)
    a.mesh('head', mat, [tuple(d*.001 for d in p) for p in vertices],
           faces, uv, True, shade)


def _band(col, t, v, lift):
    p, q = col[11][0], col[12][0]
    x, y, z = (lo + (hi-lo)*v for lo, hi in zip(p, q))
    return (x+lift*sin(t), y, z+lift*cos(t))


def _webbing(a, columns, angles):
    # The band swells slightly between its vertical tacks.
    section = ((0, -1, .43), (.045, 2.3, .91), (.52, 3.1, .99),
               (.967, 2.3, 1.20), (1, -1, .73))
    if a.lite:
        section = ((0, 2.8, .69), (1, 2.8, 1.), (.5, -1., .62))
    rings = []
    for v, lift, shade in section:
        ring = []
        for t, col in zip(angles, columns):
            d = lift + .64*sin(8*t-.91)*sin(pi*v)
            uv = (.51+.28*asin(sin(t+.23)), .435+.094*v)
            ring.append((_band(col, t, v, d), uv, shade))
        rings.append(ring)
    _surface(a, 'web', rings)
    if a.lite:
        return
    for i in range(1, len(columns), 4):
        t = angles[i]
        rings = []
        for v, lift in ((-.045, 1.8), (.51, 4.95), (1.043, 1.8)):
            ring = []
            for side, d in ((-1, lift), (1, lift), (1, -1.), (-1, -1.)):
                angle = t + side*.044 + (v-.5)*.022*cos(3*t)
                p = _band(_column(angle), angle, v, d)
                ring.append((p, (.57+.03*side, .42+.134*v), 1.1 if d>0 else .54))
            rings.append(ring)
        # The short ends disappear under the rolled edges of the band.
        rings[0] = [(p, uv, tint*.72) for p, uv, tint in rings[0]]
        _surface(a, 'vest', rings,
                 [(_band(columns[i], t, v, -.7), (.57,.46), .59) for v in (-.06, 1.06)])


def _unit(v):
    length = sqrt(sum(x*x for x in v))
    return tuple(x/length for x in v)


def _cross(p, q):
    return tuple(p[i-2]*q[i-1] - p[i-1]*q[i-2] for i in range(3))


def _vent(a, columns, i):
    # Use the local cloth tangents to seat the dull metal lip and shade
    # the recessed aperture without punching through to the scalp.
    p = columns[i][13][0]
    tangent = _unit([u-v for u, v in zip(columns[i+1][13][0], columns[i-1][13][0])])
    rise = [u-v for u, v in zip(columns[i][14][0], columns[i][12][0])]
    normal = _unit(_cross(tangent, rise))
    up = _cross(normal, tangent)

    def sample(x, y, z, tint):
        return (tuple(p[j] + x*tangent[j] + y*up[j] + z*normal[j] for j in range(3)),
                (.5+.09*x, .5+.09*y), tint)

    rings = []
    for r, d, tint in ((4.53, -1.65, .37), (4.6, 1.1, .84),
                       (3.05, 1.85, 1.28), (2.61, .99, .019)):
        rings.append([sample(r*cos(tau*j/8), r*sin(tau*j/8), d, tint)
                      for j in range(8)])
    _surface(a, 'iron', rings, [sample(0, 0, -1.65, .21), sample(0, 0, .76, .008)])


def build(a):
    if a.kind != 1:
        return
    n = 12 if a.lite else 32
    angles = [tau*i/n for i in range(n)]
    columns = [_column(t) for t in angles]
    rows = (0, 2, 4, 6, 9, 10, 12, 14, 17) if a.lite else range(len(columns[0]))
    rings = []
    for j in rows:
        ring = []
        for t, column in zip(angles, columns):
            p, r, tint = column[j]
            ring.append((p, (.5+r*sin(t+.21), .5+r*cos(t+.21)), tint))
        rings.append(ring)
    _surface(a, 'dpm', rings, [((0, 155, -8), (.5, .5), .25),
                               ((-3.3, 248.3, -4), (.5, .5), 1.03)])
    _webbing(a, columns, angles)
    if not a.lite:
        for i in (6, 10, -6, -10):
            _vent(a, columns, i)
