"""Woven waist belt, slide buckle and two soft hip bags. Pattern in mm."""

from math import atan2, cos, pi, sin


def _sew(a, material, rings, closed=False):
    """Join matching cross-sections; turn a closed profile back on itself."""
    points, faces, uv, shade = [], [], [], []
    n = len(rings[0])
    for i, ring in enumerate(rings):
        for j, (xyz, tex, tone) in enumerate(ring):
            points.append(tuple(k * .001 for k in xyz))
            uv.append(tex)
            shade.append(tone)
            if i or closed:
                base = ((i - 1) % len(rings)) * n
                p, q = j, (j + 1) % n
                faces.append((base+p, base+q, i*n+q, i*n+p))
    if not closed:
        faces.extend((tuple(reversed(range(n))), tuple(range(len(points)-n, len(points)))))
    a.mesh('pelvis', material, points, faces, uv, True, shade)


def _waist(t, h, lift):
    # The lower welt flares just over the two thigh tops at pelvis y=51.
    # Above the welt the webbing compresses into the tucked shirt.
    s, c = sin(t), cos(t)
    flare = min(1, max(0, -h/12))
    taper = max(0, h/26)
    x = s * (182 + 12*flare - 3*taper + 42*c*c + lift)
    y = 66 - 4*c + 1.4*sin(2*t) + h
    z = -6 + c * (130 + 4*flare - 2*taper + (41 + 8*flare)*s*s + lift)
    return x, y, z


def _band(a):
    # Height relative to the waist line, turned edge relief, local shading.
    profile = ((-27, -24, .40), (-27, -1, .65), (-25, 1, .98),
               (-22, .2, .86), (-20, -.5, .70), (-13, .45, .82),
               (0, 0, .84), (20, -.5, .74), (23, .9, 1.03),
               (26, -1, .86), (26, -24, .42))
    if a.lite:
        profile = ((-27, -24, .45), (-27, 3, .77), (26, 1, .88), (26, -24, .56))
    n = 16 if a.lite else 32
    rings = []
    for h, relief, tone in profile:
        ring = []
        for i in range(n):
            t = 2*pi*i/n
            xyz = _waist(t, h, relief + .55*sin(5*t + h*.08))
            ring.append((xyz, (.5 + .47*sin(t), .5 + h/420), tone))
        rings.append(ring)
    _sew(a, 'twill', rings, True)
    if a.lite:
        return
    # Cloth keepers turn underneath at the lower and upper edges.
    for t in (-2.12, -.24, .24, 2.12, pi):
        rings = []
        for h, lift in ((-29, .9), (-25, 4.6), (-13, 4.1), (0, 4), (24, 4.7), (28, .9)):
            ring = []
            for u, d in ((-1, lift), (1, lift), (1, -6), (-1, -6)):
                angle = t + .044*u + .00022*h
                ring.append((_waist(angle, h, d), (.4 + .028*u, .4 + h/340),
                             .94 if d > 0 else .53))
            rings.append(ring)
        _sew(a, 'web', rings)


def _buckle(a):
    # A continuous rim leaves the belt visible through both openings.
    # Keep the back of the rim seated in the sloping face of the webbing.
    rim = ((0, 121, .53), (0, 129, .83), (1.4, 130.5, 1.15),
           (5, 130.5, .98), (6.5, 129, .75), (6.5, 121, .46))
    if a.lite:
        rim = [rim[i] for i in (0, 1, 4, 5)]
    rings = []
    for inset, z, tone in rim:
        ring = []
        for i in range(4):
            t = pi*i/2
            for j in ((1,) if a.lite else (0, 1, 2)):
                angle = t + j*pi/4
                radius = (11 if a.lite else 8) - inset
                x = (25 if i in (0, 3) else -25) + radius*cos(angle)
                y = (21 if i < 2 else -21) + radius*sin(angle)
                ring.append(((x, 62+y+.012*x, z-.085*y), (.5, .5), tone))
        rings.append(ring)
    _sew(a, 'silver' if a.kind == 3 else 'grey', rings, True)
    a.box('pelvis', 'iron', (-.006, .062, .126), (.008, .051, .009),
          0 if a.lite else .0014, (-.085, 0, .012))
    if not a.lite:
        a.box('pelvis', 'grey', (.012, .062, .130), (.037, .005, .005),
              .0012, (0, .023, .012))


# Height fraction, width fraction, outer depth, shading. The bag is fullest
# below the flap. Its underside and the flap lip each turn back under.
_BODY = ((0, .77, 11, .59), (.055, .94, 24, .89), (.15, 1, 29, 1),
         (.35, 1, 30, .97), (.57, .98, 27, .76), (.87, .94, 21, .70),
         (1, .88, 12, .60))
_FLAP = ((0, .79, 28, .63), (.065, .90, 32, 1), (.17, .96, 31, .91),
         (.72, 1, 26, 1), (.91, .97, 20, .92), (1, .90, 5, .75))
# From the front-left corner around the bellows, then along the back panel.
_FOLDS = ((-1, -7), (-.91, -1), (-.52, 0), (-.40, -3.5), (-.33, 1.8),
          (.04, .7), (.56, 0), (.91, -1), (1, -7), (1, None), (0, None), (-1, None))


def _bag(a, side):
    small = side == (1 if a.kind in (0, 2) else -1)
    centre = side * (.89 if small else .83)
    span = .259 if small else .31
    phase = .71*side + .39*a.kind
    for flap, rows in ((False, _BODY), (True, _FLAP)):
        cols = _FOLDS
        if a.lite:
            rows = (rows[1], rows[-1]) if flap else [rows[i] for i in (0, 2, 4, 6)]
            cols = [cols[i] for i in ((1, 5, 7, 9, 10, 11) if flap else (0, 5, 8, 9, 10, 11))]
        top = 22 if flap else 16
        bottom = (-18 if small else -24) if flap else (-69 if small else -83)
        rings = []
        for v, width, depth, tone in rows:
            ring = []
            for u, fold in cols:
                t = centre + span*width*u + .018*(1-v)*sin(phase)
                h = bottom + v*(top-bottom) + side*2*u + 7*u*u*(1-v)
                if fold is None:
                    d = -8
                    shade = .46
                elif flap:
                    d = depth + min(0, fold)*.35 + .75*sin(5*u+phase)
                    shade = tone
                else:
                    d = depth + fold*(.63+.37*sin(pi*v)) + 1.3*sin(6*u+4*v+phase)
                    shade = tone*(.75 if fold < -3 else 1)
                # Bridge the compressed waist and hip without copying the
                # abrupt flare of the belt into the hanging fabric.
                ref = h if fold is None else max(-12, min(0, (h-19)*.24))
                x, _, z = _waist(t, ref, d)
                y = _waist(t, h, 0)[1]
                ring.append(((x, y, z), (.53+.13*u, .42+h/380), shade))
            rings.append(ring)
        _sew(a, 'web' if flap else 'twill', rings)
        if flap and not a.lite:
            # Set the snap into the face of the folded lip.
            x, y, z = rings[2][5][0]
            left, right = rings[2][4][0], rings[2][6][0]
            yaw = atan2(left[2]-right[2], right[0]-left[0])
            a.oval('pelvis', 'iron', (x*.001, y*.001, z*.001),
                   (.006, .006, .0027), 8, 4, (-.11, yaw, 0))


def build(a):
    _band(a)
    _buckle(a)
    for side in (-1, 1):
        _bag(a, side)
