"""First-person rain sleeves. All profile measurements are mm from the wrist."""

from math import cos, exp, pi, sin


# Distance, cross section, diagonal bias, fullness of the fold and its shade.
# The fabric bunches against the glove, stretches across the forearm and
# gathers a second time above the elbow.
_CLOTH = (
    ( 59, 39, 34,   0, 0.0, .44),
    ( 69, 42, 37,   1, 0.3, .51),
    ( 74, 46, 41,   2, 0.7, .68),
    ( 79, 51, 45,   3, 1.0, .94),
    ( 86, 52, 47,   5, 1.1, .89),
    ( 91, 48, 44,   7, 0.9, .60),
    ( 96, 49, 45,   9, 1.2, .76),
    (104, 54, 48,  13, 1.1, .98),
    (114, 53, 49,  15, 0.8, .91),
    (126, 50, 46,  10, 0.6, .69),
    (133, 53, 48,   6, 0.7, .84),
    (148, 55, 51,  -4, 0.8, .96),
    (172, 57, 53, -13, 0.8, .93),
    (194, 56, 53, -16, 0.5, .78),
    (205, 58, 55, -11, 0.6, .91),
    (226, 61, 57,   4, 0.7, .96),
    (247, 61, 58,  13, 0.8, .88),
    (261, 57, 55,  16, 0.8, .68),
    (270, 61, 58,  12, 1.1, .94),
    (283, 62, 60,   4, 1.1, .92),
    (296, 59, 56,  -5, 0.9, .66),
    (306, 63, 59,  -8, 1.1, .89),
    (322, 66, 62, -12, 1.0, .95),
    (346, 65, 63,  -5, 0.8, .86),
    (378, 67, 65,   7, 0.6, .90),
    (424, 71, 67,   9, 0.6, .83),
    (455, 72, 69,   0, 0.5, .68),
)

# Keep the end under the glove rounded. In the game the palm and forearm
# pivot independently about (0,0,0) during both the reach and the pull.
_CUFF = (
    (-24, 12,  9, .53), (-21, 23, 17, .65), (-15, 33, 26, .83),
    ( -8, 39, 33, .94), (  0, 41, 36, .99), (  6, 41.6, 36.6, .93),
    ( 12, 41, 36, .61), ( 29, 41, 36, .56), ( 47, 42, 37, .60),
    ( 53, 44, 39, .89), ( 62, 45, 40, .95), ( 66, 44, 39, .73),
    ( 69, 46, 41, .98), ( 73, 39, 34, .56),
)


def _shell(a, side, material, rings, end='cap', smooth=True):
    """Connect cross sections, with a separate finish for folded cloth."""
    verts, uv, shades, faces = [], [], [], []
    n = len(rings[0])
    for ring in rings:
        for x, y, z, u, v, tone in ring:
            verts.append((.001*side*x, .001*y, .001*z))
            uv.append((u, v))
            shades.append(tone)
    last = len(verts)-n
    for p in range(0, last + (n if end == 'loop' else 0), n):
        q = (p+n) % len(verts)
        for i in range(n):
            j = (i+1) % n
            faces.append((p+i, p+j, q+j, q+i))
    if end == 'cap':
        faces.extend((tuple(reversed(range(n))), tuple(range(last, last+n))))
    elif end == 'strip':
        # Close the thin crescent along the hem without spanning the forearm.
        for i in range(n//2-1):
            f = (i, i+1, n-2-i, n-1-i)
            faces.extend((f[::-1], tuple(last+j for j in f)))
    if side < 0:
        faces = [f[::-1] for f in faces]
    a.mesh('arm'+str(side), material, verts, faces, uv, smooth, shades)


def _sleeve(a, side):
    rings = []
    for z, rx, ry, bias, fullness, tone in _CLOTH:
        ring = []
        muscle = exp(-((z-213)/83)**2)
        for i in range(24):
            t = i*pi/12
            c, s = cos(t), sin(t)
            # Diagonal tension lines fade across the arm. Vary their phase on
            # the opposite sleeve so the clenched folds do not look mirrored.
            pleat = 1.95*sin(4*t+.021*z+.78*side) + 1.14*cos(7*t-.016*z)
            pleat += 1.52*cos(3*t-.032*z+.52*side)
            r = fullness*pleat + muscle*(2.1*cos(2*t-.94) + .88*s)
            h = z + bias*(.77*c + .12*s + .11*sin(2*t+side))
            x = c*(rx+r) + 2.2*muscle
            y = s*(ry+r) - 1.6*fullness
            # The texture reverses on the underside, away from the hand view.
            arc = (i+2) % 24
            u = .08 + .84*min(arc/16, (24-arc)/8) + .055*side
            shade = tone + .022*pleat*fullness - .09*max(0, -s)
            ring.append((x, y, h, u, (z-53)/411, shade))
        rings.append(ring)
    _shell(a, side, 'camo', rings)

    # Reinforcement on the outer, dorsal surface. Its two layers use exactly
    # the same folds and diagonal bias as the sleeve underneath.
    patch = []
    for j in range(12, 25):
        row = []
        for k in range(9):
            i = (k-1) % 24
            x, y, z, _, _, tone = rings[j][i]
            edge = min(k, 8-k, j-12, 24-j)
            if edge == 0 and k in (0, 8) and j in (12, 24):
                other = rings[13 if j == 12 else 23][i]
                x, y, z = (.44*p + .56*q for p, q in zip((x, y, z), other))
            row.append((x, y, z, .17+.079*k, .09+.0034*(_CLOTH[j][0]-172),
                        tone*(.76 if not edge else .92), i*pi/12))
        ring = []
        for layer in (1, -1):
            for x, y, z, u, v, tone, t in row[::layer]:
                lift = 1.75 if layer == 1 else -1.7
                ring.append((x+lift*cos(t), y+lift*sin(t), z, u, v, tone))
        patch.append(ring)
    _shell(a, side, 'dpm', patch, 'strip')


def _wrist(a, side):
    rings = []
    for z, rx, ry, shade in _CUFF:
        ring = []
        for i in range(20):
            t = i*pi/10
            tuck = .59*sin(5*t+.041*z+side) if z >= 53 else 0
            ring.append(((rx+tuck)*cos(t), (ry+tuck)*sin(t), z,
                         .06+.088*abs(i-10), .14+.006*(z+24), shade+.064*tuck))
        rings.append(ring)
    _shell(a, side, 'glove', rings)

    # Local coordinates about the elliptical strap, measured from its outer
    # surface. The tab, buckle and thread all sit on this same tapered seat.
    def strap(t, along, lift, u, v, tone):
        r = lift+.047*along
        return ((44.8+r)*cos(t), (39.8+r)*sin(t), 30+along+1.4*cos(t), u, v, tone)

    band = []
    for along, lift, shade in ((-17, -4, .48), (-16.5, -.8, .86),
                               (-15, 0, .99), (15, 0, .93),
                               (16.5, -.9, .79), (17, -4, .49)):
        band.append([strap(i*pi/10, along, lift, .06+.088*abs(i-10),
                           .51+.006*along, shade) for i in range(20)])
    _shell(a, side, 'twill', band)

    # A rounded rectangular slider with an open centre. Its outer side is
    # buried in the main strap, its upper crossbar catches the folded tab.
    frame = []
    for w, h, lift, tone in ((.174, 18.2, -1.4, .46), (.202, 19.2, 1.5, .73),
                             (.202, 19.2, 4.8, .84), (.176, 18.1, 5.9, 1.13),
                             (.116, 15.3, 5.9, .97), (.094, 14.4, 4.8, .69),
                             (.094, 14.4, -1.4, .51)):
        corners = ((-w+.048, -h), (w-.048, -h), (w, -h+2), (w, h-2),
                   (w-.048, h), (-w+.048, h), (-w, h-2), (-w, -h+2))
        frame.append([strap(.88+x, y, lift, .5+x, .5+.02*y, tone) for x, y in corners])
    _shell(a, side, 'iron', frame, 'loop', False)

    # The return end passes through the slot then settles against the strap.
    tab = []
    for t, low, high, width in ((.80, -1.5, .9, 12.1), (.86, -.6, 4.9, 12.2),
                                (.94, 2.7, 7.9, 12.2), (1.05, 5.7, 8.7, 12.4),
                                (1.11, 5.6, 8.0, 12.5), (1.20, 1.6, 5.0, 12.5),
                                (1.32, -.8, 3.1, 12.5), (1.56, -1, 3.1, 12.5),
                                (1.80, -1, 3.1, 12.5), (2.04, -1, 3.1, 12.5),
                                (2.19, -1, 2.9, 12.5), (2.28, -.6, 2.3, 8.7)):
        section = ((-width, low, .58), (width, low, .58), (width, high-1, .79),
                   (width-1, high, 1), (1-width, high, 1), (-width, high-1, .79))
        tab.append([strap(t, z, lift, .05+.59*(t-.80), .5+.009*z, tone)
                    for z, lift, tone in section])
    _shell(a, side, 'web', tab)

    # Two interrupted rows of topstitching, inset from the folded edges.
    for sign in (-1, 1):
        for j in range(10):
            t = 1.34+j*.083
            stitch = []
            for angle in (t, t+.061):
                stitch.append([strap(angle, sign*9.3+offset, lift, .5, .5, .86)
                               for offset, lift in ((-.52, 2.45), (.52, 2.45), (0, 3.82))])
            _shell(a, side, 'grey', stitch)


def build(a):
    for side in (-1, 1):
        _sleeve(a, side)
        _wrist(a, side)
