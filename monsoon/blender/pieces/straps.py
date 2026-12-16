"""Canvas shoulder straps, slides and a small pressed brass leaf. Units in mm."""

from math import cos, dist, pi, sin


# Follow the vest front, turn over the sloping shirt shoulder, then roll
# under the back yoke. X, Y, Z, half width, normal angle in YZ, lateral fall.
_SHOULDER = (
    (123, 360, 150, 21,    0, .32),
    (126, 376, 149, 22,    5, .26),
    (129, 399, 146, 22,   13, .28),
    (130, 416, 139, 21,   32, .32),
    (130, 428, 128, 21,   45, .34),
    (129, 441, 111, 21,   56, .35),
    (128, 453,  86, 22,   70, .36),
    (127, 459,  58, 22,   83, .36),
    (126, 462,  24, 22,   90, .35),
    (126, 459,  -7, 22,   99, .34),
    (127, 452, -36, 22,  113, .34),
    (128, 441, -61, 22,  121, .34),
    (129, 425, -85, 22,  131, .29),
    (129, 416, -99, 22,  144, .22),
    (128, 403,-108, 22,  161, .19),
    (126, 379,-114, 22,  170, .20),
    (122, 344,-119, 23,  171, .28),
    (121, 333,-118, 22,  180, .31),
    (120, 328,-111, 19,  180, .31),
)

# A raised piping edge and a narrow compressed stitch line on both sides.
# The last edge across the underside closes each cross section.
_EDGE = ((-1, -8.5, .50), (-1, -1.1, .79), (-.94, .5, 1.09),
         (-.87, .5, 1.02), (-.82, -.45, .63), (-.76, .16, .96))
_SECTION = _EDGE + ((0, .65, 1.02),) + tuple((-u, h, c) for u, h, c in reversed(_EDGE))
_PLAIN = ((-1, -9, .50), (-1, .3, .97), (1, .3, .97), (1, -9, .50))


def _shell(a, side, mat, rings, closed=False):
    verts, faces, uv, shade = [], [], [], []
    n = len(rings[0])
    for j, ring in enumerate(rings):
        for i, (point, tex, tone) in enumerate(ring):
            x, y, z = point
            verts.append((side*x*.001, y*.001, z*.001))
            uv.append(tex)
            shade.append(tone)
            if j or closed:
                base = (j-1) % len(rings) * n
                k = (i+1) % n
                faces.append((base+i, base+k, j*n+k, j*n+i))
    if not closed:
        faces.extend((tuple(reversed(range(n))), tuple(range(len(verts)-n, len(verts)))))
    if side < 0:
        faces = [face[::-1] for face in faces]
    a.mesh('chest', mat, verts, faces, uv, True, shade)


def _webbing(a, side, height):
    rows = [(120, 270, 138, 17, 0, .43),
            (120, 279, 150, 21, 0, .43),
            (120, 290, 152, 22, 0, .42)]
    # Weave under the outer rails and out over the middle of the slide.
    bends = ((-18, 0), (-11, 0), (-5, 8), (5, 8), (11, 0), (18, 0))
    if a.lite:
        rows = [rows[0], rows[2]]
        bends = ((-18, 0), (18, 0))
    for v, lift in bends:
        rows.append((121, height+v, 150+lift, 20, 0, .37))
    if a.lite:
        rows.extend(_SHOULDER[i] for i in (1, 3, 5, 6, 8, 10, 11, 13, 15, 18))
    else:
        rows.extend(_SHOULDER)

    rings = []
    length = 0
    for j, (x, y, z, half, angle, fall) in enumerate(rows):
        if j:
            length += dist(rows[j-1][:3], rows[j][:3])
        s, c = sin(angle*pi/180), cos(angle*pi/180)
        ring = []
        for u, lift, tone in (_PLAIN if a.lite else _SECTION):
            dx = half*u
            # Crown the broad face. The slope turns from chest to shoulder
            # to back, keeping the inner edge higher throughout the turn.
            crown = 0 if a.lite else 1.3*u*u
            d = lift - fall*dx - crown
            point = (x+dx, y+s*d, z+c*d)
            tex = (.48+.16*side+dx/610, .04+length/610)
            ring.append((point, tex, tone))
        rings.append(ring)
    _shell(a, side, 'web', rings)


def _slide(a, side, height):
    def at(u, v, h, tone):
        return (121+u, height+v, 150-.37*u+h), (.5, .5), tone

    # Two visible openings separated by the bar under the fabric.
    section = ((0, -3, .57), (0, 4, .91), (1, 5.1, 1.17),
               (4.1, 5.1, .99), (5.2, 4, .77), (5.2, -3, .48))
    if a.lite:
        section = [section[i] for i in (0, 1, 4, 5)]
    rings = []
    for inset, h, tone in section:
        ring = []
        for i in range(4):
            for j in ((1,) if a.lite else (0, 1, 2)):
                angle = i*pi/2 + j*pi/4
                radius = (10 if a.lite else 7.4) - inset
                u = (20 if i in (0, 3) else -20) + radius*cos(angle)
                v = (13 if i < 2 else -13) + radius*sin(angle)
                ring.append(at(u, v, h, tone))
        rings.append(ring)
    _shell(a, side, 'grey' if a.kind == 3 else 'iron', rings, True)
    if not a.lite:
        bar = [[at(u, v, h, tone) for u, v in
                ((-25, -3), (25, -3), (25, 3), (-25, 3))]
               for h, tone in ((-3, .47), (2, 1.04))]
        _shell(a, side, 'iron', bar)


def _badge(a):
    # Set the recessed medallion into the left strap above the slide.
    def at(u, v, h):
        return 127+u+.12*v, 385+v, 148-.27*u-.13*v+h

    rings = []
    for radius, h, tone in ((10, -2.2, .41), (10, 1.7, .65),
                            (9.1, 2.7, .98), (8.2, 2.7, .79), (7.6, 1.8, .42)):
        rings.append([(at(radius*cos(i*pi/7), radius*sin(i*pi/7), h), (.5, .5), tone)
                      for i in range(14)])
    _shell(a, 1, 'gold', rings)
    # Two faces share a raised midrib running from the stem to the tip.
    leaf = ((-3.8, -5.4), (1, -3.1), (3.2, .5),
            (3.5, 5.7), (-1.1, 3.6), (-3.6, .7))
    verts = []
    for top in (True, False):
        for i, (u, v) in enumerate(leaf):
            h = 3.8 if i in (0, 3) else 2.9
            verts.append(tuple(t*.001 for t in at(u, v, h if top else 1.2)))
    faces = [(0, 1, 2, 3), (3, 4, 5, 0), (11, 10, 9, 8, 7, 6)]
    for i in range(6):
        k = (i+1) % 6
        faces.append((k, i, i+6, k+6))
    a.mesh('chest', 'gold', verts, faces, None, False,
           [1.14, .64, .67, 1.11, 1, .99] + [.42]*6)


def build(a):
    for side in (-1, 1):
        height = 329 + side*(3, -4, 2, -1)[a.kind]
        _webbing(a, side, height)
        _slide(a, side, height)
    if not a.lite:
        _badge(a)
