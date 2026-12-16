"""Rain-darkened canvas cover for the third portrait. Head-local millimetres."""

from math import cos, hypot, pi, sin


# Height, half width and depth, fore/aft centre, tilt, light, seam relief.
# The first rings turn underneath the brim. The wet binding is continuous
# with the crown, so it has no exposed edges even from below.
_PROFILE = (
    (154, 70, 92, -7, 1, .36, 0),
    (147.3, 88, 112, -7, 1, .46, 0),
    (145.9, 94.8, 122.8, -6, 1, .65, 0),
    (147.4, 97.1, 126, -6, 1, .88, 0),
    (150.2, 97.25, 126.7, -6, 1, 1.16, 0),
    (152.1, 95.5, 124.5, -6, 1, 1.05, 0),
    (152.6, 92.85, 120.6, -6, 1, .56, .18),
    (156.2, 92.1, 118.3, -6, .98, .95, .82),
    (167.4, 91.9, 116.4, -6, .86, 1.09, 1),
    (184, 89.25, 111.5, -6.5, .65, 1.05, 1),
    (202, 84.7, 104.1, -7, .46, 1.03, 1),
    (219, 75.6, 92.75, -7.5, .28, 1.02, 1),
    (233, 61.8, 76.6, -8.5, .14, 1.09, .96),
    (245, 43.7, 54, -9, .05, 1.03, .86),
    (251.2, 23, 28.1, -9, .01, 1, .57),
)

# Cross section of a pressed seam, with the folded side slightly higher.
_PANEL = (
    (0, -.56, .61), (.019, .98, 1.14), (.059, .19, .93),
    (.262, 0, 1), (.5, .32, 1.04), (.735, 0, 1),
    (.944, -.11, .89), (.982, .45, 1.08),
)


def _cover(a):
    verts, faces, uv, light = [], [], [], []
    profile = [_PROFILE[i] for i in (0, 3, 7, 10, 12, 14)] if a.lite else _PROFILE
    panel = ((0, 0, .86), (1/3, 0, 1), (2/3, 0, 1)) if a.lite else _PANEL
    n = 6 * len(panel)
    for j, (y, rx, rz, z0, tilt, shade, relief) in enumerate(profile):
        for i in range(n):
            k, r = divmod(i, len(panel))
            u, dr, tint = panel[r]
            # A small bias in the cloth grain moves the joins around the dome.
            t = (k + u - .5) * pi / 3 + .026 + .094 * (1-tilt)
            s, c = sin(t), cos(t)
            dip = 15*c + 2.7*cos(2*t) + 1.42*s - .67*sin(3*t)
            fold = (.57*sin(13*t + .089*y) + .34*cos(7*t - .11*y)) * tilt
            swell = relief * (dr + fold)
            radial = min(1., rx / 89)
            width = swell*radial + (.95 if a.lite and j else 0)
            x = (rx + width)*s - .86*(1-tilt)
            z = (rz + width)*c + z0 + 2.3*tilt*max(0., c)**6
            h = y + tilt*dip + swell*(1-radial*radial)**.5
            # Map the fabric radially down the sides, keeping the weave
            # continuous over the pole and the six recessed seams.
            uv_radius = .47 * (rx/98)**.69 * (1 - .28*(1-tilt))
            light_bias = 1 + relief*(tint - 1 + .044*fold + .034*sin(k*2.1))
            verts.append((x*.001, h*.001, z*.001))
            uv.append((.5 + uv_radius*s, .5 + uv_radius*c))
            light.append(shade * light_bias)
            if j:
                p, q = (j-1)*n + i, (j-1)*n + (i+1) % n
                faces.append((p, q, q+n, p+n))
    top = len(verts)
    verts.extend(((-.00086, .2537, -.009), (0., .176, -.007)))
    uv.extend(((.5, .5), (.5, .5)))
    light.extend((1., .27))
    for i in range(n):
        q = (i+1) % n
        faces.append((top-n+i, top-n+q, top))
        faces.append((q, i, top+1))
    a.mesh('head', 'cloth', verts, faces, uv, True, light)


# Half of a single continuous tape. The last two values roll its front
# edge inward over the cheek and flatten it along the underside of the jaw.
_CHEEK = (
    (84, 155, 13, -1, 2.4), (82.2, 139, 18, -1, 2.5),
    (79.6, 125, 23, -1.6, 2.5), (77.25, 113, 27.6, -1.45, 2.5),
    (76.65, 96, 33, -.6, 2.45), (74.2, 80, 39, -.6, 2.5),
    (71.35, 65, 44, -1.2, 2.5), (68.25, 52, 49, -1.7, 2.4),
    (64.85, 42, 53, -2, 2.2), (60, 34, 56.4, -2, 1.9),
    (54.2, 27.6, 59, -1.85, 1.75), (48, 21.9, 61, -1.8, 1.65),
    (41.25, 16.4, 62.5, -1.4, 1.35), (33.65, 11.2, 63, -1, .8),
    (25, 6.55, 63.75, -.55, .5), (16, 2.95, 64, -.25, .35),
    (8, .9, 64, -.1, .3), (0, .05, 64, 0, .3),
)


def _tape(a):
    half = _CHEEK
    section = ((-1, .48, .73), (0, 1.51, 1.03), (1, .48, .8),
               (.95, -.96, .68), (0, -1.26, .56), (-.95, -.96, .68))
    if a.lite:
        half = [_CHEEK[i] for i in (0, 3, 5, 7, 9, 12)]
        half.append((12, 1.23, 64, -.13, .3))
        section = ((-1, 1.3, .79), (1, 1.3, .94), (0, -.65, .6))
    left = half if a.lite else half[:-1]
    path = [(-x, y, z, -dx, dy) for x, y, z, dx, dy in left] + list(reversed(half))
    verts, faces, uv, light = [], [], [], []
    n = len(section)
    for j, (x, y, z, dx, dy) in enumerate(path):
        prev, nxt = path[max(0, j-1)], path[min(j+1, len(path)-1)]
        nx, ny = nxt[1] - prev[1], prev[0] - nxt[0]
        length = hypot(nx, ny)
        nx, ny = nx/length, ny/length
        nz = -(nx*dx + ny*dy)/6.2
        v = j / (len(path)-1)
        for i, (u, thickness, shade) in enumerate(section):
            d = thickness + (1.12 if a.lite else 0)
            verts.append(((x + u*dx + d*nx)*.001, (y + u*dy + d*ny)*.001,
                          (z + u*6.2 + d*nz)*.001))
            uv.append((.519 + .398*v - .012*u, .085 + .256*v + .018*u))
            light.append(shade)
            if j:
                p, q = (j-1)*n+i, (j-1)*n+(i+1) % n
                faces.append((p+n, q+n, q, p))
    faces.extend((tuple(range(n)), tuple(reversed(range(len(verts)-n, len(verts))))))
    a.mesh('head', 'twill', verts, faces, uv, True, light)


def _trim(a):
    # A shallow buckle motif at one temple. Its silhouette follows the tape.
    verts, faces, light = [], [], []
    rings = ((4.6, 6.2, -.65, .57), (7.3, 9.8, -.65, .66),
             (7.3, 9.8, 1.04, .97), (6.73, 9.23, 1.61, 1.22),
             (5.17, 6.77, 1.61, .92), (4.6, 6.2, 1.04, .59))
    for j, (h, w, d, shade) in enumerate(rings):
        for i, (u, v) in enumerate(((h, w-1.7), (h-1.7, w), (1.7-h, w),
                                     (-h, w-1.7), (-h, 1.7-w), (1.7-h, -w),
                                     (h-1.7, -w), (h, 1.7-w))):
            x = 78.76 + .137*u - .201*v + .97*d
            y = 114.9 + .928*u + .37*v - .055*d
            z = 27.2 - .343*u + .907*v + .235*d
            verts.append((x*.001, y*.001, z*.001))
            light.append(shade)
            p, q = j*8, (j+1) % len(rings)*8
            k = (i+1) % 8
            faces.append((p+i, p+k, q+k, q+i))
    a.mesh('head', 'iron', verts, faces, None, False, light)


def build(a):
    if a.kind != 2:
        return
    _cover(a)
    _tape(a)
    if not a.lite:
        _trim(a)
