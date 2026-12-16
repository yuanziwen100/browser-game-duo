"""Side pockets. The cut and all offsets below are in millimetres."""

from math import cos, pi, sin, sqrt


def _seat(y, z, lite):
    # Fit to the outer arc of thigh._CUT between hip heights -140 and -290.
    # The eight-sided distant mesh has a substantially flatter side panel.
    h, d = y + 210, z - 4
    if lite:
        return 86 + .055*h - (.37 if d < 0 else .28)*abs(d)
    return 88.7 + .063*h - (.00515 - .000008*h)*d*d + .022*d


# Rows run from the turned-under lower edge up to the seam.
# Fraction of height, depth, width fraction, brightness.
_BAG = ((0, 8, .87, .66), (.022, 14, .94, .90), (.041, 15, .97, 1.05),
        (.060, 13, .98, .78), (.098, 15, 1, .95), (.33, 16, 1, 1),
        (.60, 14, .99, .98), (.82, 12, .985, .77), (1, 7, .97, .62))
_LID = ((0, 18.5, .89, .65), (.048, 21, .94, .98), (.10, 21, .975, 1.06),
        (.14, 19.8, .99, .81), (.29, 20, 1, 1), (.81, 14, 1, .98),
        (1, 6, .97, .88))
# Two knife folds frame the expansion panel. The outer edges turn in.
_CUT = ((-1, -4, .74), (-.94, 0, 1), (-.59, 0, 1),
        (-.31, -2, .73), (-.26, 3, 1.07), (-.20, 3, 1), (0, 2, .98),
        (.20, 3, 1), (.26, 3, 1.07), (.31, -2, .73),
        (.59, 0, 1), (.94, 0, 1), (1, -4, .74))


def _snap(a, bone, side, point, left, right, low, high):
    # Seat the rolled rim along the fabric tangent. The first ring lies
    # below the cloth, the shallow dome projects just over two millimetres.
    x, y, z = point
    dz = (right[0] - left[0]) / (right[2] - left[2])
    dy = ((high[0] - low[0]) - dz*(high[2] - low[2])) / (high[1] - low[1])
    verts, faces, shade = [], [], []
    n = 10
    for i, (radius, lift, light) in enumerate(((5.7, -2.4, .32), (5.7, .9, .68),
                                              (4.65, 1.7, 1.13), (3.2, 2.2, .92))):
        for j in range(n):
            t = 2*pi*j/n
            h, d = radius*cos(t), radius*sin(t)/sqrt(1 + dz*dz)
            verts.append((side*(x + lift + dy*h + dz*d)*.001, (y+h)*.001, (z+d)*.001))
            shade.append(light)
            if i:
                p, q = (i-1)*n + j, (i-1)*n + (j+1)%n
                faces.append((p, q, q+n, p+n))
    faces.extend((tuple(reversed(range(n))), tuple(range(3*n, 4*n))))
    if side < 0:
        faces = [f[::-1] for f in faces]
    a.mesh(bone, 'iron', verts, faces, None, True, shade)


def build(a):
    for side in (-1, 1):
        phase = .71*side + .39*a.kind
        bone = 'thigh' + str(side)
        for lid, rows in ((False, _BAG), (True, _LID)):
            cols = _CUT
            if a.lite:
                rows = [rows[i] for i in ((0, 4, 6) if lid else (0, 4, 6, 8))]
                cols = [_CUT[i] for i in (0, 2, 6, 10, 12)]
            n = len(cols)
            front, back, uv, shade, faces = [], [], [], [], []
            for i, (v, depth, width, light) in enumerate(rows):
                for j, (u, fold, shadow) in enumerate(cols):
                    arch = u*u
                    tilt = (1.7*sin(phase) - 2.4)*u
                    if lid:
                        y = -190 + 50*v + (8 - 7*v)*arch + tilt
                        z = 4 + 61*width*u
                        relief = depth - 1.8*arch + .8*sin(4*u + phase)*(1-v)
                        if a.lite:
                            relief += 2.5*v
                        tone = light*(.92 if abs(u) == 1 else 1)
                    else:
                        y = -291 + 136*v + (8 - 7*v)*arch + tilt
                        z = 4 + 59*width*u + (1-arch)*2.2*sin(5*v + phase)
                        drape = sin(pi*v)
                        relief = depth + fold*(.48 + .52*drape) + 1.4*drape*sin(5*u + 4*v + phase)
                        tone = light*shadow
                    x = _seat(y, z, a.lite)
                    front.append((x + relief, y, z))
                    back.append((x - (8 if lid else 11), y, z))
                    uv.append((.45 + .11*side + (z-4)/500, .60 + (y+215)/500))
                    shade.append(tone)
                    if i and j:
                        k = (i-1)*n + j - 1
                        faces.append((k, k+n, k+n+1, k+1))
            # Close both cloth pieces behind the thigh surface. The side
            # walls run down into the trousers even along the low knee fold.
            count = len(front)
            faces += [tuple(k+count for k in reversed(f)) for f in faces]
            border = (list(range(0, count, n)) + list(range(count-n+1, count))
                      + list(range(count-n-1, 0, -n)) + list(range(n-2, 0, -1)))
            for p, q in zip(border, border[1:] + border[:1]):
                faces.append((q, p, p+count, q+count))
            if side < 0:
                faces = [f[::-1] for f in faces]
            verts = [(side*x*.001, y*.001, z*.001) for x, y, z in front+back]
            a.mesh(bone, a.trousers, verts, faces, uv*2, True, shade + [.47]*count)
            if lid and not a.lite:
                for j in (2, n-3):
                    k = 4*n+j
                    _snap(a, bone, side, front[k], front[k-1], front[k+1],
                          front[k-n], front[k+n])
