"""Weathered canvas packs. Dimensions in mm relative to the chest joint."""

from math import cos, pi, sin


# Rear cloth, read from the bottom hem up. Rows give the vertical pixel on
# ruck, half width, outer depth, lining depth, lift at the side and tone.
# The three horizontal webbing strips and the flap lip turn out slightly.
_SACK = (
    (623,  84, 179, 126,  5, .52),
    (609, 103, 199, 117,  6, .81),
    (570, 113, 208, 108,  8, .91),
    (469, 116, 210, 105,  3, .76),
    (441, 117, 208, 103,  0, .68),
    (431, 116, 214, 103,  0, .99),
    (400, 115, 214, 104,  0, .99),
    (390, 115, 210, 105,  0, .83),
    (357, 113, 209, 106,  1, .87),
    (349, 114, 213, 106,  1, .99),
    (316, 116, 213, 108,  1, .99),
    (305, 117, 210, 108,  1, .83),
    (274, 115, 210, 109, -1, .86),
    (266, 115, 213, 110, -1, .99),
    (229, 114, 211, 110, -1, .98),
    (219, 113, 206, 111, -1, .85),
    (189, 110, 205, 111, -2, .94),
    (161, 108, 201, 111, -3, .54),
    (152, 114, 213, 109, -3, .99),
    (139, 117, 215, 109, -3, 1.04),
    ( 95, 119, 211, 110, -3, 1.00),
    ( 49, 115, 199, 112, -4, 1.00),
    ( 26, 107, 181, 117, -3, .94),
    ( 18,  86, 157, 125, -3, .81),
)
# The lower pouch is sewn to the sack just below the last horizontal strap.
_POCKET = (
    (621,  73, 206, 172, 7, .56),
    (610,  90, 226, 179, 6, .87),
    (585,  97, 233, 181, 3, .99),
    (564,  98, 232, 186, 4, .70),
    (554,  99, 239, 187, 5, 1.04),
    (536, 100, 239, 187, 3, .99),
    (487,  99, 232, 185, 1, .98),
    (465,  93, 224, 184, 0, 1.01),
    (454,  81, 208, 182, 0, .87),
)
# Local depth on a side pouch is measured outwards from the spine.
_SIDE = (
    (555, 25, 120,  93,  5, .52),
    (542, 32, 135,  92,  4, .88),
    (504, 36, 141,  91,  2, .98),
    (447, 35, 139,  92,  1, .96),
    (412, 34, 135,  93,  1, .69),
    (399, 36, 143,  94,  3, 1.03),
    (375, 37, 143,  94,  2, 1.00),
    (330, 36, 135,  94,  0, .98),
    (308, 32, 124,  94, -2, .89),
    (299, 22, 108,  91, -2, .64),
)


def _point(a, x, y, depth):
    # Keep the shoulder attachments in place as the fabric volume changes.
    width, height, thickness = ((.85, .83, .77), (1, 1, 1),
                                (.98, .97, .99), (.92, .91, .90))[a.kind]
    return (.001*width*x, .001*(250+(y-250)*height),
            -.001*(114+(depth-114)*thickness))


def _sew(a, mat, rings, smooth=True, reverse=False):
    verts, uv, tone, faces = [], [], [], []
    n = len(rings[0])
    for j, ring in enumerate(rings):
        for i, (p, tex, light) in enumerate(ring):
            verts.append(p)
            uv.append(tex)
            tone.append(light)
            if j:
                lo = (j-1)*n
                k, m = lo+i, lo+(i+1) % n
                faces.append((k, m, m+n, k+n))
    faces.extend((tuple(reversed(range(n))), tuple(range(len(verts)-n, len(verts)))))
    if reverse:
        faces = [face[::-1] for face in faces]
    a.mesh('chest', mat, verts, faces, uv, smooth, tone)


def _canvas(a, cut, side=0):
    sack = cut is _SACK
    if sack:
        # Small ridges following the position of the two vertical straps.
        cols = ((-1, -8), (-.87, -1), (-.82, 3), (-.64, 3), (-.60, 0),
                (0, 1), (.65, 0), (.69, 3), (.87, 3), (.91, -1), (1, -8))
        left, right = 134, 493
    elif side:
        cols = ((-1, -7), (-.61, 1), (-.30, -2), (-.17, 2),
                (.34, 1), (.67, -1), (1, -7))
        left, right = (16, 127) if side > 0 else (501, 602)
    else:
        cols = ((-1, -7), (-.64, -1), (-.49, 3), (-.32, 1),
                (0, 1), (.40, 3), (.57, 0), (1, -7))
        left, right = 146, 482
    if a.lite:
        keep = ((0, 2, 5, 10, 14, 17, 19, 21, 23) if sack else
                (0, 2, 5, 9) if side else (0, 2, 5, 8))
        cut = [cut[i] for i in keep]
        cols = ((-1, -6), (0, 1), (1, -6))
    elif sack and a.kind == 1:
        cut = [row for row in cut if row[0] not in (139, 26)]
    rings = []
    phase = .51*a.kind + 1.04*side
    for pixel, w, outer, lining, lift, shade in cut:
        # The roll-top has a gathered neck in place of the broad flap.
        roll = sack and a.kind == 1 and pixel < 161
        if roll:
            tuck = (161-pixel)/143
            w = 108-22*tuck+2*sin(12*tuck)
            outer = 201-26*tuck+2*sin(15*tuck)
            lining = 111+30*tuck
            shade = .78
        y = 95 + .51*(623-pixel)
        if side:
            y += 3*side
        drift = 1.45*sin(.035*y+phase)
        ring = []

        def add(u, d, tex, tone):
            x = u*w+drift
            h = y+lift*u*u+1.4*u*sin(phase+.021*y)
            if side:
                p = _point(a, side*d, h, 162+side*x)
            else:
                p = _point(a, -x, h, d)
            ring.append((p, tex, tone))

        for u, ridge in cols:
            fold = 1.25*sin(8*u+.047*y+phase)+.85*sin(13*u-.03*y)
            d = outer + ridge + fold - 4*u*u
            # Draw the two side edges of the flap under its centre.
            if sack and 139 <= pixel <= 161:
                d += 2*cos(4*u)
            px = left+(right-left)*(.5+.5*u)
            add(u, d, (px/623, 1-pixel/623), shade*(1+.024*ridge))

        # Turn the edge under around each gusset. The small central crop
        # keeps hardware and the image background off the sides and lining.
        if a.lite:
            back = ((1.09, .53), (.92, 0), (-.92, 0), (-1.09, .53)) if sack else (
                (.98, .08), (0, 0), (-.98, .08))
        else:
            back = ((1.075, .76), (1.08, .32), (.88, .04),
                    (-.88, .04), (-1.08, .32), (-1.075, .76))
            if not sack:
                back = ((1.04, .52), (.90, .04), (-.90, .04), (-1.04, .52))
        for u, t in back:
            d = lining+t*(outer-lining)+1.8*sin(phase+.11*y+3*u)
            add(u, d, (.40+.24*t, .78+.17*(y-90)/330), (.45+.51*t)*shade)
        rings.append(ring)
    _sew(a, 'ruck', rings)


def _anchor(a, side):
    # Stitch the side tape to the lower rear end of straps._SHOULDER.
    rows = ((122, 357, 113, 15, 1), (123, 345, 124, 16, .96),
            (125, 331, 147, 16, .93), (126, 314, 168, 15, .98),
            (124, 293, 186, 14, .94), (116, 279, 195, 13, .58))
    rings = []
    for i, (x, y, d, half, light) in enumerate(rows):
        ring = []
        for across, lift in ((-1, -5), (-1, 1), (1, 1), (1, -5)):
            off = half*across
            if i < 2:
                p = (.001*side*(x+off), .001*y, -.001*(d+lift-.25*off))
            else:
                p = _point(a, side*(x+lift), y-.68*off, d-.72*off)
            ring.append((p, (.55+off/430, .24+.045*i), light if lift > 0 else .48))
        rings.append(ring)
    _sew(a, 'web', rings, True, side < 0)

    # A short loop of drawcord between the gathered mouth and the side
    # tape. Tuck both ends into the cloth and thread one through the stop.
    cord = [_point(a, side*x, y, d) for x, y, d in
            ((106, 336, 181), (124, 331, 187), (130, 314, 193),
             (129, 294, 201), (117, 289, 192))]
    a.tube('chest', 'tan', cord, .0021, 4)
    a.box('chest', 'iron', cord[2], (.009, .012, .009), 0, (.36, 0, -.12*side))


def _clip(a, side):
    # A waisted catch follows the printed catch, bridging the flap lip.
    rings = []
    for pixel, half, d in ((207, 8, 208), (202, 12, 215), (193, 11, 218),
                           (185, 9, 219), (164, 9, 221), (151, 12, 222),
                           (143, 11, 220), (138, 9, 215)):
        ring = []
        x = 78 if side < 0 else 76
        y = 95+.51*(623-pixel)
        for u, inset in ((-1, 0), (1, 0), (1, 13), (-1, 13)):
            recess = max(0, (185-pixel)*.20) if a.kind == 1 else 0
            p = _point(a, side*x-u*half, y, d-inset-recess)
            px = (181 if side > 0 else 458) + 1.82*u*half
            ring.append((p, (px/623, 1-pixel/623), 1.05 if not inset else .47))
        rings.append(ring)
    _sew(a, 'ruck', rings, False)


def _roll(a):
    # The free ends of the roll swell on either side of the binding tapes.
    rows = ((-118, 19), (-114, 26), (-96, 29), (-79, 26), (-71, 26),
            (12, 30), (72, 26), (81, 26), (103, 29), (116, 25), (119, 17))
    if a.lite:
        rows = (rows[0], rows[2], rows[-3], rows[-1])
    n = 6 if a.lite else 8
    rings = []
    for x, r in rows:
        ring = []
        for i in range(n):
            t = 2*pi*i/n
            radius = r+1.1*sin(3*t+.054*x)
            y = 377 + radius*cos(t)-.00022*x*x
            d = 169+1.26*radius*sin(t)+1.5*sin(.037*x)
            p = _point(a, x, y, d)
            ring.append((p, (.48+x/490, .52+.13*cos(t)), .91+.12*cos(t)))
        rings.append(ring)
    _sew(a, 'twill', rings, True, True)
    if a.lite:
        return
    for side in (-1, 1):
        rings = []
        for i in range(9):
            t = -2.0+.53*i
            ring = []
            for u, r in ((-1, 24), (-1, 29), (1, 29), (1, 24)):
                x = side*76+u*10
                # Continue over the top of the roll and under the catch.
                if i == 8:
                    p = _point(a, x, 337, 176+r)
                else:
                    p = _point(a, x, 376+r*cos(t), 169+1.26*r*sin(t))
                ring.append((p, (.49+u*.024, .35+.028*i), 1 if r == 29 else .46))
            rings.append(ring)
        _sew(a, 'tan', rings)


def build(a):
    _canvas(a, _SACK)
    _canvas(a, _POCKET)
    for side in (-1, 1):
        _canvas(a, _SIDE, side)
        if not a.lite:
            _anchor(a, side)
            _clip(a, side)
    if a.kind == 1:
        _roll(a)
