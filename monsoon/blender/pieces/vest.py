"""Fitted canvas vest. Pattern dimensions are in the chest frame, in mm."""

from math import cos, pi, sin


# Height, half width, half depth, centre Z, rise under the arm, fold, shade.
# The bottom welt hangs free of the waist belt. Compression folds fan out
# from each armhole, leaving the centre facing flat for the zip.
_BODY = (
    ( 71, 174, 137, 0,  6,  0, .79),
    ( 74, 175, 138, 0,  6,  1, 1.03),
    ( 82, 174, 137, 0,  6,  0, .98),
    ( 85, 173, 136, 0,  6, -1, .77),
    ( 92, 174, 137, 1,  6,  1, 1.00),
    (124, 173, 137, 2, -6, -1, 1.00),
    (161, 174, 139, 3, -9,  2, 1.00),
    (195, 178, 141, 4,  7,  0, 1.00),
    (215, 181, 143, 5, 18,  4, 1.00),
    (228, 182, 144, 6, 16, -3, .99),
    (241, 184, 146, 6, 13,  4, 1.00),
    (259, 186, 148, 7, 11, -1, 1.00),
    (290, 188, 150, 8,  0,  0, 1.00),
)

# Above the armhole the front divides around the two turned shirt collars.
# Y, inner X, outer X, front Z inside/outside, back Z inside/outside, opening.
_YOKE = (
    (300,  19, 186, 158,  68, -142,  -51, .24),
    (317,  55, 174, 155, 103, -139,  -83, .53),
    (337,  91, 162, 149, 121, -133,  -96, .83),
    (352, 101, 154, 146, 130, -130, -100, .94),
    (376, 111, 149, 145, 135, -124, -101, 1.0),
    (399, 118, 146, 141, 132, -116,  -98, 1.0),
    (416, 120, 143, 134, 126, -106,  -92, 1.0),
)

# Angular position, relief and shading of the facing and the long dart.
_FRONT = (
    (0, 0, .49), (.024, 0, .58), (.039, 2.4, 1.08), (.073, 1.8, 1),
    (.089, -.8, .73), (.235, 0, 1), (.45, 0, 1), (.664, .6, .99),
    (.691, 2.1, 1.06), (.718, -1, .68), (.90, 0, 1), (1.11, 0, 1),
    (1.33, 0, .98), (pi/2, 0, .80),
)
_BACK = ((0, 0, .92), (.27, 0, 1), (.55, 0, 1), (.84, 0, 1),
         (1.08, 0, .98), (1.32, 0, .98), (pi/2, 0, .80))


def _shell(a):
    rows = _BODY if not a.lite else [_BODY[i] for i in (0, 6, 10, 12)]
    yoke = _YOKE if not a.lite else [_YOKE[i] for i in (1, 2, 6)]
    verts, faces, uv, ao = [], [], [], []
    shared, boundary = {}, {}

    def vertex(x, y, z, tone):
        # Share the side seams, centre back and the closed part of the front.
        key = round(x, 6), round(y, 6), round(z, 6)
        if key not in shared:
            shared[key] = len(verts)
            verts.append((x, y, z))
            uv.append((.5+x/391, (y-66)/356))
            ao.append(tone)
        return shared[key]

    for front in (1, -1):
        columns = _FRONT if front > 0 else _BACK
        if a.lite:
            keep = (0, 6, 9, 11, 13) if front > 0 else (0, 2, 4, 6)
            columns = [columns[i] for i in keep]
        for side in (-1, 1):
            phase = .76*a.kind + 1.17*side
            strips = []
            for y, w, d, z0, bias, fold, shade in rows:
                line = []
                for angle, seam, tone in columns:
                    s, c = sin(angle), cos(angle)
                    tension = s*s*(.89+.11*sin(phase+2*front*c))
                    rise = bias*tension + 1.5*s*c*sin(phase+front+.02*y)
                    ripple = s*c*(2.8*sin(7*angle+phase+.033*y)
                                  + 1.8*cos(3*angle-.05*y+front))
                    relief = seam + fold*tension + ripple
                    x = s*(w*(1+.16*c*c)+relief)
                    z = z0 + front*c*(d*(1+.33*s*s)+relief)
                    value = shade*tone*(1-.09*s*s+.045*min(0, fold*tension))
                    line.append(vertex(side*x, y+rise, z, value))
                strips.append(line)

            for y, inner, outer, f0, f1, b0, b1, opening in yoke:
                line = []
                if front < 0:
                    inner, f0, f1 = 0, b0, b1
                for angle, seam, tone in columns:
                    s, c, u = sin(angle), cos(angle), angle*2/pi
                    # Ease the elliptical side wall into a shallow yoke.
                    across = (1-opening)*s*(1+.16*c*c) + opening*u
                    fall = (1-opening)*(1-c*(1+.33*s*s)) + opening*u*(.45+.55*u)
                    x = inner + (outer-inner)*across
                    h = y - (max(0, y-376)*.43*c*c if front < 0 else 0)
                    z = f0 + (f1-f0)*fall + front*seam*(1-.73*opening)
                    shade = tone + (.97-tone)*opening*.64
                    line.append(vertex(side*x, h, z, shade))
                strips.append(line)

            for low, high in zip(strips, strips[1:]):
                for i in range(len(low)-1):
                    face = (low[i], low[i+1], high[i+1], high[i])
                    if side != front:
                        face = face[::-1]
                    faces.append(face)
                    for p, q in zip(face, face[1:]+face[:1]):
                        if (q, p) in boundary:
                            del boundary[q, p]
                        else:
                            boundary[p, q] = None

    # Roll exposed edges under the shirt surface. The two neckline returns
    # stay separate above the slider, so the V remains open at every distance.
    lining = {}
    for p, q in boundary:
        for i in (p, q):
            if i not in lining:
                x, y, z = verts[i]
                lining[i] = len(verts)
                verts.append((x*.894, y+(2 if y < 100 else -3), 8+(z-8)*.71))
                uv.append(uv[i])
                ao.append(.43)
        faces.append((q, p, lining[p], lining[q]))
    a.mesh('chest', a.canvas, [tuple(t*.001 for t in v) for v in verts],
           faces, uv, True, ao)
    return [(row[0], row[2]+row[3]) for row in rows]


def _zip(a, path):
    verts, faces, tones = [], [], []
    # A shallow alternating relief reads as interlocked teeth without making
    # every tooth a separate box. Follow the actual centre of the cloth.
    count = 4 if a.lite else 86
    for i in range(count+1):
        y = 73 + 216*i/count
        for (lo, z0), (hi, z1) in zip(path, path[1:]):
            if lo <= y <= hi:
                z = z0+(z1-z0)*(y-lo)/(hi-lo)
                break
        for side in (-1, 1):
            tooth = 0 if a.lite else side*(-1 if i%2 else 1)
            verts.append((.0038*side, .001*y, .001*(z+1.55+.48*tooth)))
            tones.append(.84+.36*tooth)
        if i:
            p = i*2
            faces.append((p-2, p-1, p+1, p))
    a.mesh('chest', 'iron', verts, faces, None, False, tones)
    if a.lite:
        return
    a.box('chest', 'grey', (0, .284, .160), (.013, .014, .006),
          .0018, (.066, 0, 0))
    # A pierced, worn metal pull hanging just off the zip.
    verts, faces = [], []
    for inset in (0, 2.1):
        for depth in (163, 165.4):
            for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                y = 273+sy*(10.5-inset)
                x = sx*(4.7-inset)+.16*(283.5-y)
                verts.append((.001*x, .001*y, .001*(depth+.045*(y-273))))
    for i in range(4):
        j = (i+1)%4
        faces.extend(((i, j, j+4, i+4), (j+8, i+8, i+12, j+12),
                      (i+4, j+4, j+12, i+12), (j, i, i+8, j+8)))
    a.mesh('chest', 'metal', verts, faces, None, False)


def build(a):
    _zip(a, _shell(a))
