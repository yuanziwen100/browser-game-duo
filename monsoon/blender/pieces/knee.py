"""Cloth knee pads cut around the shared trouser seam. Dimensions in mm."""

from math import copysign, cos, pi, sin


def _wrap(angle, y, lift):
    # The meeting ring is 68 x 71 mm in half-section. Below the knee
    # the calf moves back, and the slightly flattened side panels fade.
    above, below = max(0, y + 21), max(0, -21 - y)
    width = 68 + .12*above + .05*below
    depth = 71 + .125*above + min(9, .17*below)
    centre = 1 + min(6, .105*above) - min(11, .176*below)
    rounding = min(1, max(0, (80 + y)/53))
    s, c = sin(angle), cos(angle)
    x = s*(width + lift + 4*rounding*c*c)
    z = centre + c*(depth + lift + 6*rounding*s*s)
    return x*.001, y*.001, z*.001


# Radius on the pattern, height above cloth, brightness. The binding
# rolls over the edge and dips into a pressed channel before the cushion.
_PAD = ((.98, -4, .46), (1, 5, .72), (.985, 8.1, .94),
        (.951, 9, 1.06), (.906, 8.7, .95), (.88, 7.1, .63),
        (.845, 8, .87), (.754, 12.4, 1), (.54, 15.7, 1), (.28, 17, .99))
_PAD_LITE = ((1, -4, .59), (.95, 11, .89), (.54, 17, 1))


def _pad(a, bone, side):
    n = 8 if a.lite else 24
    rings = _PAD_LITE if a.lite else _PAD
    verts, faces, uv, shade = [], [], [], []
    for row, (radius, lift, light) in enumerate(rings):
        for i in range(n):
            t = 2*pi*i/n
            u = radius*copysign(abs(cos(t))**.68, cos(t))
            v = radius*copysign(abs(sin(t))**.68, sin(t))
            # A wider crown and inward-curving lower corners keep the
            # bottom of the pad clear of the calf as the leg flexes.
            angle = u*(1.03 + .071*v - .046*v*v)
            y = -22 + 65*v + 2.6*side*u
            verts.append(_wrap(angle, y, lift))
            uv.append((.5 + .27*u, .5 + .24*v))
            shade.append(light)
            if row:
                p, q = (row-1)*n+i, (row-1)*n+(i+1)%n
                faces.append((p, q, q+n, p+n))
    # Two fans close the curved backing and the shallow padded crown.
    first, last = len(verts), len(verts)-n
    verts.extend((_wrap(0, -22, -5), _wrap(0, -22, 17.6)))
    uv.extend(((.5, .5), (.5, .5)))
    shade.extend((.48, 1))
    for i in range(n):
        j = (i+1)%n
        faces.extend(((first, j, i), (first+1, last+i, last+j)))
    a.mesh(bone, 'web', verts, faces, uv, True, shade)


# Closed cross-section of the woven tape, from its buried underside
# around both turned edges. The low-resolution version keeps the face.
_TAPE = ((-1, -2, .46), (-1, 3, .72), (-.89, 5, 1.05),
         (-.69, 5.3, .91), (.69, 5.3, .92), (.89, 5, 1.04),
         (1, 3, .76), (1, -2, .48))
_TAPE_LITE = ((0, -5, .55), (-1, 6.5, .9), (1, 6.5, .95))


def _strap(a, bone, side, lower):
    n = 8 if a.lite else 16
    rows = _TAPE_LITE if a.lite else _TAPE
    phase = .71*side + .39*a.kind
    twist = side*(.064 - .045*sin(.13 + phase))
    verts, faces, uv, shade = [], [], [], []
    for row, (v, lift, light) in enumerate(rows):
        for i in range(n):
            t = 2*pi*i/n
            angle = t + twist
            outside = side*sin(angle)
            if lower:
                y = -64 + 9*v + 7*outside + 2*sin(2*angle + phase)
                # Extra room for the compressed cloth behind the shin.
                relief = 1.7*(1-cos(angle))
            else:
                y = -21 + 11*v + 2*outside - 2*cos(angle)
                relief = 0
            verts.append(_wrap(angle, y, lift+relief))
            uv.append((.08 + .84*min(i, n-i)*2/n, .46 + .047*v))
            shade.append(light)
            p, q = row*n+i, row*n+(i+1)%n
            size = n*len(rows)
            faces.append((p, q, (q+n)%size, (p+n)%size))
    a.mesh(bone, 'belt', verts, faces, uv, True, shade)


def build(a):
    for side in ((1,), (-1,), (-1, 1), (-1, 1))[a.kind]:
        bone = 'shin' + str(side)
        _strap(a, bone, side, False)
        _strap(a, bone, side, True)
        _pad(a, bone, side)
