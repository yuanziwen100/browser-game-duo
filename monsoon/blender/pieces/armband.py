"""Wet cotton armbands. Dimensions are in millimetres in the upper arm frame."""

from math import cos, pi, sin


# Across the turned lower hem, over two shallow folds and under the top hem.
# Each row gives the fraction of half width, relief above the sleeve and tone.
_CLOTH = ((-1, -4, .48), (-1, 1.7, .78), (-.94, 3.2, 1.04),
          (-.89, 3.3, 1), (-.75, 3, .93), (-.55, 3.5, 1.02),
          (-.38, 2.5, .84), (-.26, 2.7, .94), (.12, 3.6, 1.04),
          (.42, 2.8, .96), (.72, 2.6, .91), (.86, 3, .99),
          (.94, 3.4, 1.06), (1, 1.7, .77), (1, -4, .47))
_LITE = ((-1, -4, .54), (-1, 3.5, .93), (1, 3.5, .99), (1, -4, .54))


def _submit(a, side, mat, verts, faces, uv, shade):
    if side < 0:
        faces = [f[::-1] for f in faces]
    points = [(.001*side*x, .001*y, .001*z) for x, y, z in verts]
    a.mesh('upper'+str(side), mat, points, faces, uv, True, shade)


def _mix(p, q, t):
    return tuple(x+(y-x)*t for x, y in zip(p, q))


def _wrap(a, side):
    # Match the actual sleeve facets, including the two extra seam columns.
    step = pi/4 if a.lite else pi/8
    angles = [i*step for i in range(-int(pi/step), int(pi/step))]
    if not a.lite:
        angles = sorted(angles + [-.198, .144])
    rows = _LITE if a.lite else _CLOTH
    n = len(angles)
    phase = .71*a.kind + .91*side
    verts, faces, uv, shade = [], [], [], []
    for j, (v, depth, light) in enumerate(rows):
        for i, t in enumerate(angles):
            # Tension narrows the cloth at the rear knot. The soaked lower
            # edge bows slightly between the shoulder seam and the knot.
            gather = max(0, cos(t+.59))**12
            centre = -117.5 + 1.3*sin(t+phase) + .5*sin(3*t-phase)
            half = 25.2 - 6.8*gather + .35*cos(2*t+phase)
            y = centre + v*half + (1-v*v)*1.7*sin(2*t+phase)
            fold = .28*sin(4*t+phase+v) + gather*(depth-2.6)*.52
            r = depth + fold
            verts.append(((82+r)*cos(t), y, (87+r)*sin(t)))
            uv.append((.04+.91*abs(t)/pi, .52+.088*v))
            shade.append(light*(1-.21*gather-.11*max(0, -cos(t))))
            p, q = j*n+i, j*n+(i+1)%n
            size = n*len(rows)
            faces.append((p, (p+n)%size, (q+n)%size, q))
    _submit(a, side, 'wine', verts, faces, uv, shade)

    if a.kind == 3:
        # The two narrow gold bindings follow the same folds as the red tape.
        for edge in (-1, 1):
            thread, strips, tex, tone = [], [], [], []
            start = 1 if a.lite else (3 if edge < 0 else 10)
            for j in range(2):
                for i, t in enumerate(angles):
                    p = start*n+i
                    v = .5+.4*edge+.07*(j-.5) if a.lite else j
                    x, y, z = _mix(verts[p], verts[p+n], v)
                    thread.append((x+.45*cos(t), y, z+.45*sin(t)))
                    tex.append((.04+.91*abs(t)/pi, .49+.02*j))
                    tone.append(.82+.22*j)
                    if j:
                        q = (i+1)%n
                        strips.append((i, i+n, q+n, q))
            _submit(a, side, 'braid', thread, strips, tex, tone)

    def surface(t, dy, lift):
        # Interpolate the faceted cloth itself so the stitched bird and knot
        # stay attached on both the eight-sided and the detailed sleeve.
        i = next(k for k, angle in enumerate(angles) if angle > t)
        u = (t-angles[i-1])/(angles[i]-angles[i-1])
        y = -117.5+dy
        for j in range(1, len(rows)-1):
            k = j*n+i
            cur = _mix(verts[k-1], verts[k], u)
            if cur[1] >= y:
                if j > 1:
                    cur = _mix(prev, cur, (y-prev[1])/(cur[1]-prev[1]))
                break
            prev = cur
        return cur[0]+lift*cos(t), y, cur[2]+lift*sin(t)
    return surface


def _swift(a, side, surface):
    # An asymmetric, fork-tailed swift banking towards the chest's front.
    # The outline is split into the body, two tail tips, wings and short bill.
    outline = ((-9, 2), (3, 3), (8, 0), (1, -3), (-4, -2.5), (-9, -2),
               (-17, 5), (-13, 0), (-17, -6), (-17, 13), (-6, 10),
               (-12, -13), (-3, -11), (7, 5), (11, 4), (16, 1.6))
    faces = [(0, 1, 3), (1, 2, 3), (0, 3, 4), (0, 4, 5),
             (6, 0, 7), (7, 0, 5), (8, 7, 5), (9, 10, 0), (10, 1, 0),
             (4, 3, 12), (4, 12, 11), (1, 13, 2), (13, 14, 2), (14, 15, 2)]
    verts = [surface(.59+x/90, y, .85) for x, y in outline]
    uv = [(.5+.005*x, .5+.005*y) for x, y in outline]
    shade = [.88+.006*y for _, y in outline]
    _submit(a, side, 'braid' if a.kind == 3 else 'white', verts, faces, uv, shade)


# Knot and wet ends. Each cross-section runs down from the previous one.
# Height, distance around the arm, half width, lift, half depth and twist.
_KNOT = ((12, -4, 6, .5, 2, 1), (9, -4, 10, 3, 5, 2),
         (6, -3, 11, 5, 6, 1), (2, -1, 10, 4, 5, -1),
         (0, 1, 10, 6, 7, -2), (-5, 3, 11, 6, 6, -3),
         (-9, 5, 9, 3, 4, -1), (-11, 5, 5, 1, 2, 0))
_ENDS = (((1, 0, 5, 2, 2, 0), (-7, -6, 7, 4, 2, -1),
          (-15, -11, 8, 6, 1.7, -2), (-19, -13, 7, 5, 1, 0)),
         ((-1, 3, 5, 3, 2, 0), (-9, 7, 6, 6, 2.4, 1),
          (-19, 8, 8, 8, 1.8, 3), (-26, 10, 7, 7, 1, 2)))


def _tie(a, side, surface):
    if a.lite:
        parts = [(_KNOT[0], _KNOT[4], _KNOT[-1], _ENDS[1][-1])]
    else:
        parts = [_KNOT, *_ENDS]
    for index, rows in enumerate(parts):
        n = 4 if a.lite else (8 if not index else 6)
        verts, faces, uv, shade = [], [], [], []
        for j, (h, offset, width, lift, depth, twist) in enumerate(rows):
            for i in range(n):
                t = 2*pi*i/n
                u = offset + width*sin(t)
                y = h + (1.2*side*sin(t) if index and j == len(rows)-1 else 0)
                verts.append(surface(-.59+u/90, y, lift+depth*cos(t)+twist*sin(t)))
                uv.append((.36+.006*u, .55+.006*y))
                shade.append(.83+.16*cos(t))
                if j:
                    p, q = (j-1)*n+i, (j-1)*n+(i+1)%n
                    faces.append((p, q, q+n, p+n))
        faces.extend((tuple(reversed(range(n))), tuple(range(len(verts)-n, len(verts)))))
        _submit(a, side, 'wine', verts, faces, uv, shade)


def build(a):
    for side in (-1, 1):
        surface = _wrap(a, side)
        _swift(a, side, surface)
        _tie(a, side, surface)
