"""Closed rain gloves. Local dimensions in mm, measured from each palm."""

from math import copysign, cos, dist, pi, radians, sin


# Towards the fingertips, towards the thumb, towards the palm face,
# flexion and lateral angle (degrees), half-width, half-depth, shade, cup.
_LEFT = (
    (-56, -53, -24, 17, 37, 32, 31, .76, 0),
    (-39, -39, -18, 17, 37, 34, 33, .83, 0),
    (-29, -31, -15, 16, 34, 33, 29, .80, 0),
    (-18, -21, -12, 15, 28, 34, 25, .97, 1),
    ( -6, -11,  -8, 12, 20, 36, 21, 1.0, 2),
    (  6,  -4,  -5,  8, 12, 39, 18, 1.0, 3),
    ( 17,  -1,  -4,  5,  6, 41, 17, 1.0, 4),
    ( 28,   0,  -3,  3,  0, 42.5,16,1.0, 4),
    ( 36,   0,  -2,  4, -4, 42, 15, .95, 4),
    ( 42,   1,  -1,  7, -7, 38, 12, .85, 3),
    ( 46,   3,   0, 11, -9, 30,  8, .68, 2),
)
_RIGHT = (
    (-49, -27, -59, 48, 19, 32, 31, .76, 0),
    (-36, -19, -43, 48, 19, 34, 33, .83, 0),
    (-28, -14, -33, 46, 17, 33, 29, .80, 0),
    (-19, -10, -23, 40, 14, 34, 24, .97, 1),
    ( -8,  -6, -14, 29, 10, 36, 21, 1.0, 2),
    (  4,  -3,  -8, 17,  7, 39, 18, 1.0, 3),
    ( 16,  -1,  -5,  9,  4, 41, 17, 1.0, 4),
    ( 28,   0,  -3,  6,  0, 42.5,16,1.0, 4),
    ( 36,   0,  -2,  5, -4, 42, 15, .95, 4),
    ( 42,   1,  -1,  7, -7, 38, 12, .85, 3),
    ( 46,   3,   0, 11, -9, 30,  8, .68, 2),
)

# Root position, phalanx lengths, gloved radius and lateral convergence.
_DIGITS = (
    (44,  31.4, 2, 38, 23, 19, 10.2, -1.5),
    (47,  10.5, 0, 41, 26, 21, 10.5,  -.6),
    (44, -10.4, 1, 38, 24, 19, 10.1,   .8),
    (37, -30.4, 3, 31, 18, 17,  9.0,  2.0),
)


def _digit(index, left, length_scale):
    u, v, w, first, second, third, radius, drift = _DIGITS[index]
    joint, tip = first + second, first + second + third
    # Ease the bend on either side of each articulation. The last finger
    # tucks in sooner and the opposite hand closes a little more.
    a = (32 if left else 40) + (0, 4, 8, 14)[index]
    b = a + (65 if left else 71)
    c = b + (38 if left else 40)
    profile = (
        (-11,  0, .94, .73), (0, 12, 1.04, .93),
        (  9,  a, 1.00, 1), (first - 10, a, .93, .97),
        (first - 4, a + .26*(b-a), 1, .95),
        (first + 3, a + .70*(b-a), 1.01, 1),
        (first + 9, b, .92, .85), (joint - 6, b, .88, .99),
        (joint, .5*(b+c), .92, .96), (joint + 6, c, .84, .89),
        (tip - 8, c, .86, 1), (tip - 4, c, .78, 1),
        (tip - 1, c, .53, .98), (tip, c, .26, .90),
    )
    rows = []
    last, angle = 0, 12
    for length, bend, scale, shade in profile:
        arc = radians((angle + bend)*.5)
        step = (length-last)*length_scale
        u += step*cos(arc)
        w += step*sin(arc)
        width = radius*scale
        rows.append((u, v + drift*length/tip, w, bend, 0, width,
                     width*(1.10 if length < first else 1.03), shade, 0))
        last, angle = length, bend
    return rows


def _thumb(left):
    # The wide basal pad continues into the thumb. The narrower first
    # web space is on the index side of this volume.
    rows = [
        (-29, -10, -14, 37, 52,  13, 13, .72, 0),
        (-19,   4,  -5, 45, 47,  19, 18, .94, 0),
        (-13,  16,   3, 57, 43,  20, 17, 1.0, 0),
        ( -8,  26,  12, 74, 36,  18, 16, 1.0, 0),
        ( -7,  31,  20, 84, 24,  15, 14, .97, 0),
        ( -6,  34,  28, 83, 14,  13, 13, .95, 0),
        ( -5,  35,  34, 77,  6,  13, 13, 1.0, 0),
        ( -3,  35,  40, 67, -4,  12, 12, .88, 0),
        (  1,  34,  47, 54,-12,  11, 11, .99, 0),
        (  6,  32,  53, 44,-16,  11.5,11.6,1,0),
        ( 11,  30,  57, 31,-19,  11, 11, .87, 0),
        ( 17,  28,  60, 24,-21,  10, 10, 1.0, 0),
        ( 21,  26,  62, 23,-22,   9,  9, 1.0, 0),
        ( 25,  24,  64, 23,-22, 6.5,6.5, .98, 0),
        ( 27,  23,  65, 23,-22,   3,  3, .94, 0),
    ]
    if not left:
        rows[0] = (-28, -7, -29, 53, 37, 14, 14, .72, 0)
        rows[1] = (-19,  6, -13, 55, 39, 19, 18, .94, 0)
        for j in range(5, len(rows)):
            u, v, w, *rest = rows[j]
            f = (j-4)/10
            rows[j] = (u - 6*f, v + 3*f, w - 4*f, *rest)
    # Broaden the index-facing half of the base into the palm. The web
    # slopes away before the first free segment of the thumb.
    for j, extra in enumerate((0, 4, 13, 17, 10, 4, 1)):
        rows[j] += (extra,)
    return rows


def _point(row, t, power, lift=0):
    u, v, w, flex, yaw, radius, depth, shade, cup = row[:9]
    a, b = radians(flex), radians(yaw)
    x = copysign(abs(cos(t))**power, cos(t))
    y = copysign(abs(sin(t))**power, sin(t))
    across = radius*x
    normal = depth*y + cup*x*x - lift
    if len(row) > 9 and y < 0:
        normal -= row[9]*y*y
    return (u - sin(b)*cos(a)*across - sin(a)*normal,
            v + cos(b)*across,
            w - sin(b)*sin(a)*across + cos(a)*normal)


def _hand(a, left):
    bone = 'grip1' if left else 'grip-1'

    def emit(mat, verts, faces, uv, shades):
        if left:
            verts = [(-u*.001, w*.001, v*.001) for u, v, w in verts]
        else:
            verts = [(w*.001, v*.001, u*.001) for u, v, w in verts]
            faces = [face[::-1] for face in faces]
        a.mesh(bone, mat, verts, faces, uv, True, shades)

    def shell(rows, n, power, mat='glove'):
        verts, faces, uv, shades = [], [], [], []
        for j, row in enumerate(rows):
            base = len(verts)
            for i in range(n):
                t = 2*pi*i/n
                verts.append(_point(row, t, power))
                uv.append((.1 + .78*abs(2*i/n-1), .08 + .84*j/(len(rows)-1)))
                shades.append(row[7])
                if j:
                    p, q = base+i, base+(i+1)%n
                    faces.append((p-n, q-n, q, p))
        faces.extend((tuple(reversed(range(n))), tuple(range(base, base+n))))
        emit(mat, verts, faces, uv, shades)

    def pad(rows, n, arc, heights, power, mat, inside=False):
        # Panels follow the exact underlying glove sections. Turn
        # the borders down into the fabric instead of floating above it.
        verts, faces, uv, shades = [], [], [], []
        count = n*len(rows)
        for top in (True, False):
            for j, row in enumerate(rows):
                for i in range(n):
                    x = 2*i/(n-1)-1
                    z = heights[j]*(1 - .65*x**4) if top else -3.4
                    width = .83 if j == 0 else .96 if j == len(rows)-1 else 1
                    t = -.5*pi + x*radians(arc)*width
                    if inside:
                        # Angle the heel of the palm patch clear of the thumb.
                        t += pi + radians((20, 10, 4, 0)[j])
                        z *= -1
                    verts.append(_point(row, t, power, z))
                    uv.append((.5 + .41*x, .1 + .8*j/(len(rows)-1)))
                    shades.append(.85 + .15*(1-x*x) if top else .62)
                    if i and j:
                        p = len(verts)-1
                        face = (p-n-1, p-n, p, p-1)
                        faces.append(face if top else face[::-1])
        border = (list(range(n)) + list(range(2*n-1, count, n))
                  + list(range(count-2, count-n-1, -1))
                  + list(range(count-2*n, 0, -n)))
        for p, q in zip(border, border[1:] + border[:1]):
            faces.append((q, p, count+p, count+q))
        emit(mat, verts, faces, uv, shades)

    palm = _LEFT if left else _RIGHT
    thumb = _thumb(left)
    # Measure the open hand from wrist to middle knuckle, then along
    # the three extended phalanges. Keep the two wrist pivots fixed.
    middle = _DIGITS[1]
    scale = (180 - dist(palm[1][:3], middle[:3])) / sum(middle[3:6])
    digits = [_digit(i, left, scale) for i in range(4)]
    if a.lite:
        shell([palm[i] for i in (0, 1, 3, 5, 7, 9)], 6, .65)
        shell([thumb[i] for i in (0, 2, 5, 9, 13)], 5, .82)
        for finger in digits:
            shell([finger[i] for i in (0, 3, 5, 8, 11)], 5, .78)
        return

    shell(palm, 16, .72)
    shell(thumb, 10, .88)
    for finger in digits:
        shell(finger, 10, .86)
        pad(finger[0:4], 4, 54, (.6, 3.6, 3.2, .5), .86, 'dark')
        pad(finger[3:7], 4, 48, (.4, 2.0, 2.0, .4), .86, 'suede')
    pad(thumb[5:10], 5, 49, (.4, 1.8, 2.4, 1.8, .4), .88, 'dark')
    pad(palm[3:10], 7, 52, (.6, 2.1, 2.8, 3.4, 3.4, 2.2, .4), .72, 'suede')
    pad(palm[5:9], 5, 42, (.35, 1.8, 2.1, .4), .72, 'suede', True)

    # A rolled cuff, seated directly on the specified wrist pivot.
    u, v, w, flex, yaw = palm[1][:5]
    f, b = radians(flex), radians(yaw)
    cuff = [(u + d*cos(f)*cos(b), v + d*sin(b), w + d*sin(f)*cos(b),
             flex, yaw, r, r-1, tone, 0)
            for d, r, tone in ((-12,34,.82),(-10,37,1),(0,36,.92),
                               (10,36,1),(12,33,.8))]
    shell(cuff, 16, .89, 'dark')


def build(a):
    _hand(a, True)
    _hand(a, False)
