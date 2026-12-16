"""Short glove cuffs and a field watch on the left wrist. Dimensions in mm."""

from math import cos, pi, sin


# Elbow to palm. Return the two hems into the sleeve and glove respectively.
# Each section records y, half-width, half-depth and the shade under the fold.
_CUFF = (
    (-248,  35,   37,   .55),
    (-247,  40,   42,   .96),
    (-250,  41,   43,  1.04),
    (-254,  40,   41,   .83),
    (-257,  39.8, 40.6, .96),
    (-279,  38,   37.9, .71),
    (-285,  39,   38.6, .98),
    (-292,  38.3, 37.5, .92),
    (-295,  33,   32,   .60),
)
_BAND = (
    (-256, 39,   40,   .55),
    (-258, 42.2, 43,  1.02),
    (-280, 40.4, 40.5, .95),
    (-282, 37,   37,   .62),
)


def _shell(a, bone, mat, vertices, n, uv=None, shade=None, smooth=False):
    """Join equal-sized cross sections and close both ends."""
    last = len(vertices) - n
    faces = [tuple(reversed(range(n))), tuple(range(last, last+n))]
    for base in range(0, last, n):
        for i in range(n):
            p, q = base+i, base+(i+1) % n
            faces.append((p, q, q+n, p+n))
    a.mesh(bone, mat, vertices, faces, uv, smooth, shade)


def _wrap(a, side, mat, rows, hem):
    points, uv, shade = [], [], []
    n = 8 if a.lite else 20
    for y, rx, rz, light in rows:
        for i in range(n):
            t = 2*pi*i/n
            fold = .42*sin(4*t + .8*side + y*.086) if hem else 0
            bias = side*cos(t) + .5*sin(2*t + side) if hem else 0
            points.append(((rx+fold)*cos(t)*.001, (y+bias)*.001,
                           (rz+fold)*sin(t)*.001))
            uv.append((.05+.9*abs(2*i/n - 1), .3 + (y+296)*.007))
            shade.append(light + .1*fold)
    _shell(a, 'lower'+str(side), mat, points, n, uv, shade, True)


def _closure(a, side):
    # Set the left tab clear of the watch. Both tails follow the band taper.
    start = .4*pi if side == 1 else .7*pi
    for keeper in (False, True):
        points, uv, shade = [], [], []
        stations = (.11, .21, .31) if keeper else (0, .32, .64, .92, 1.04)
        for step in stations:
            t = start + step
            half = 12 if keeper else (6.8 if step == stations[-1] else 9.6)
            height = 3.6 if keeper else 1.9
            for y, lift in ((half, -1.6), (-half, -1.6),
                            (-half, height), (half, height)):
                x = (41.3+.082*y+lift)*cos(t)
                z = (41.75+.114*y+lift)*sin(t)
                points.append((x*.001, (y-269)*.001, z*.001))
                uv.append((.12 + .56*step, .5 + .013*y))
                shade.append(.98 if lift > 0 else .56)
        _shell(a, 'lower'+str(side), 'belt' if keeper else 'boot',
               points, 4, uv, shade)


def _watch(a):
    # Dial coordinates point toward three o'clock, twelve and the viewer.
    # Lean the case with the narrowing forearm and turn it slightly forward.
    c, s = cos(.38), sin(.38)
    k, h = cos(.085), sin(.085)

    def at(u, v, w):
        depth = 41 + k*(w-41) - h*u
        return ((depth*c + v*s)*.001, (-269 - k*u - h*(w-41))*.001,
                (depth*s - v*c)*.001)

    def turn(mat, profile, n):
        points, shade = [], []
        for radius, w, light in profile:
            for i in range(n):
                t = 2*pi*i/n
                points.append(at(radius*cos(t), radius*sin(t), w))
                shade.append(light)
        _shell(a, 'lower1', mat, points, n, None, shade)

    def mark(mat, angle, start, stop, width, tip, base, top):
        # A tapered solid, with angle in clockwise turns from twelve.
        x, y = sin(2*pi*angle), cos(2*pi*angle)
        points = [at(r*x+d*y, r*y-d*x, w) for w in (base, top)
                  for d, r in ((-width, start), (width, start),
                               (tip, stop), (-tip, stop))]
        _shell(a, 'lower1', mat, points, 4)

    # The dial sits below a raised, worn rim.
    if a.lite:
        turn('iron', ((18, 37, .6), (19, 47.1, 1)), 10)
    else:
        turn('iron', ((16, 37, .58), (19.6, 41, .8), (19.6, 46, .94),
                      (18.2, 49, 1.28), (16.2, 49, 1.05), (15.7, 47.2, .55)), 24)
    turn('black', ((16, 46.6, .64), (16, 47.55, 1)), 10 if a.lite else 24)
    mark('white', (10+8/60)/12, -1.6, 8.9, 1.1, .54, 47.7, 48.1)
    mark('white', 8/60, -1.9, 12.3, .73, .29, 48.18, 48.49)
    turn('metal', ((1.27, 47.3, .77), (1.27, 48.8, 1)), 8)
    if a.lite:
        return

    for end in (-1, 1):
        for edge in (-10.6, 10.6):
            # Angled spring-bar lugs sink into the webbing at both ends.
            points = [at(edge+x, v, w+z)
                      for v, w in ((13*end, 42), (22*end, 36.6))[::end]
                      for x, z in ((-1.7, -3), (-1.7, 3), (1.7, 3), (1.7, -3))]
            _shell(a, 'lower1', 'iron', points, 4)
    a.tube('lower1', 'grey', [at(u, 0, 43.5) for u in (18, 21.6, 22.6)],
           [.0024, .0028, .0022], 8)

    for tick in range(12):
        major = tick % 3 == 0
        width = .87 if major else .52
        mark('white' if major else 'metal', tick/12, 11.6 if major else 12.9,
             14.7, width, width, 47.4, 47.92)


def build(a):
    cuff = (_CUFF[1], _CUFF[5], _CUFF[7]) if a.lite else _CUFF
    band = _BAND[1:3] if a.lite else _BAND
    for side in (-1, 1):
        _wrap(a, side, 'glove', cuff, True)
        _wrap(a, side, 'web' if side == 1 else 'boot', band, False)
        if not a.lite:
            _closure(a, side)
    _watch(a)
