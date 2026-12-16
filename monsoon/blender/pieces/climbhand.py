"""First-person climbing gloves. All pattern measurements below are in mm."""

from math import cos, sin, radians, pi, sqrt, copysign


def _sub(p, q):
    return tuple(a-b for a, b in zip(p, q))


def _add(p, v, k=1):
    return tuple(a+k*b for a, b in zip(p, v))


def _unit(v):
    length = sqrt(sum(x*x for x in v))
    return tuple(x/length for x in v)


def _normal(u, v):
    x, y, z = u
    a, b, c = v
    return _unit((y*c-z*b, z*a-x*c, x*b-y*a))


def _mix(a, b, t):
    return a+(b-a)*t


def _round(t, power=.82):
    return copysign(abs(t)**power, t)


def _bridge(faces, a, b):
    for i in range(len(a)):
        faces.append((a[i-1], a[i], b[i], b[i-1]))


def _field(grid, i, j):
    """Normal for a small panel cut from an ordered piece of the glove."""
    row = grid[j]
    dx = _sub(row[min(i+1, len(row)-1)], row[max(i-1, 0)])
    ds = _sub(grid[min(j+1, len(grid)-1)][i], grid[max(j-1, 0)][i])
    return _normal(dx, ds)


# Axial distance from the ledge, centre height, half-width, half-height.
# The rounded heel nests in the moving cuff. The last loop is the web line.
_PALM = (
    (132, 44,  8,  7), (129, 44, 20, 17), (122, 44, 32, 27),
    (114, 44, 39, 34), (105, 44, 41, 36), (97, 40, 40, 33),
    (89, 36.5, 39, 31), (81, 33, 39, 28), (68, 28, 40, 24),
    (53, 24, 42, 21), (35, 21, 44, 19.8), (26, 19.5, 44.7, 19),
    (18, 18.5, 45.1, 18.4), (11, 17.5, 45, 17.4),
    (5, 15.8, 44.5, 15.6), (0, 13, 44, 13),
)
# Finger lengths measured from the finger webs. The last pair are lateral
# splay on the ledge and convergence around the rung.
_DIGITS = (
    (75, 10.7, -13,  2.6), (83, 10.6, -2.8, 1.9),
    (77, 10.1, 7.0,  1.0), (62,  9.3, 16.5, -.5),
)
_BOUNDARY = (-44, -21.5, .65, 21.9, 41.8)
# Fraction of the length, width, thickness and clearance of the pad. The
# two high spots are the proximal and distal interphalangeal joints.
_SECTIONS = (
    (.067, .99, 1.11, 1.0), (.15, .97, 1.07, 1.2),
    (.24, .93, 1.03, 1.9), (.32, .92, 1.00, 2.9),
    (.385, .94, 1.02, 3.6), (.432, .99, 1.055, 4.1),
    (.484, .99, 1.055, 4.2), (.54, .93, 1.00, 3.5),
    (.59, .90, .97, 2.7), (.66, .87, .94, 1.5),
    (.71, .91, .97, 1.1), (.755, .91, .98, .8),
    (.796, .86, .92, .5), (.84, .855, .92, .08),
    (.89, .86, .91, 0), (.94, .81, .82, .45),
    (.973, .697, .66, 1.8), (.993, .445, .43, 4.0),
    (1, .22, .22, 6.1),
)


def _hand(a, side):
    rung = a.kind == 1
    bone = 'hand%d' % side
    verts, faces, shade, uv = [], [], [], []

    def emit(mat, points, polygons, tint, mapping=None):
        if side < 0:
            polygons = [p[::-1] for p in polygons]
        xyz = [(x*side*.001, y*.001, z*.001) for x, y, z in points]
        a.mesh(bone, mat, xyz, polygons, mapping, True, tint)

    def vertex(point, tint, v=None):
        x, y, z = point
        verts.append(point)
        shade.append(tint)
        uv.append((.53+x/205, .54-z/260 if v is None else v))
        return len(verts)-1

    # One continuous outer shell. Three shared edges at the finger crotches
    # and the opening along the thenar eminence join all five digits.
    web_z = (1, -.5, -1, 1, 5.5) if rung else (-2, -7, -6, 0, 11)
    palm = []
    for j, (z, y, width, height) in enumerate(_PALM):
        ring = []
        fan = max(0., (j-9)/6)
        scallop = max(0., (j-12)/3)
        for i in range(36):
            k = i if i <= 17 else 34-i
            frac = (k-8)/8
            x = .96*frac if abs(frac) < 1.01 else copysign(1., frac)
            # Round the wrist, then flatten the metacarpals, preserving
            # a slight hollow between the heel and the ball of the palm.
            flatten = min(1., max(0., (j-4)/6))
            exponent = 2 + .72*flatten
            h = max(0., 1-abs(x)**exponent)**(1/exponent)
            top = 1 if i <= 17 else -1
            target = min(3, max(0, k//4))
            f = min(1., max(0., k/4-target))
            rz = _mix(web_z[target], web_z[target+1], f)
            dx = _mix(_BOUNDARY[target], _BOUNDARY[target+1], f)
            if k in (0, 16):
                dx += 1.55 if k == 0 else -1.55
            arch = sin(pi*f)
            xx = _mix(width*x-1.1*fan, dx, fan**1.6)
            yy = y+height*top*h
            if top < 0:
                yy += (1-x*x)*2.1*flatten*(1-fan)
            elif 7 <= j < 15:
                yy += (1.15 if j < 11 else 2.35)*arch*(1-scallop)
            if 0 <= k <= 16:
                yy = _mix(yy, 13+top*(7+6*arch), scallop**1.65)
            else:
                yy = y
            zz = z+fan**1.6*rz
            # Elide unused points inside the thumb opening.
            if 7 < j < 10 and i in (32, 33, 34, 35):
                ring.append(None)
                continue
            tone = (.78 if j < 6 else .94) + .08*arch - .18*scallop*(1-arch)
            ring.append(vertex((xx, yy, zz), tone))
        if palm:
            for i in range(36):
                if 7 < j <= 10 and (i == 0 or i >= 32):
                    continue
                faces.append((palm[-1][i-1], palm[-1][i], ring[i], ring[i-1]))
        palm.append(ring)
    faces.append(tuple(reversed(palm[0])))

    # The curved upper line of the four finger webs is shared by the
    # metacarpal surface. Each finger then gets its own 12-point section.
    end = palm[-1]
    webs = [end[35]] + [vertex((_BOUNDARY[i], 13, web_z[i]), .53)
                        for i in range(1, 4)] + [end[17]]
    fingers = []
    for d, (length, radius, spread, curl) in enumerate(_DIGITS):
        k = 4*d
        rows = [end[k:k+5] + [webs[d+1]] + end[30-k:35-k] + [webs[d]]]
        x0 = (_BOUNDARY[d]+_BOUNDARY[d+1])*.5
        z0 = (web_z[d]+web_z[d+1])*.5
        # A small independent difference in the fingers keeps a pair of
        # hands reaching for the same edge from looking like a reflection.
        drift = curl if rung else spread*(1+.08*side)
        for s, w, h, gap in _SECTIONS:
            x = x0 + drift*s**1.23
            half = radius*h
            if rung:
                # Interpolate along the actual outer circumference. Leave
                # room for the chords between neighbouring grip sections.
                angle = (s*length-z0)/(29+radius) + .017*side*s
                clearance = .25 + (.82 if .33 < s < .52 else .15)*gap*.37
                reach = 29+max(half+clearance, .91*radius+.27)
                y, z = -29+reach*cos(angle), -reach*sin(angle)
            else:
                angle = 0
                y = half + gap*(1+(.025*side+.045*d)*(1-s))
                z = z0-length*s
            ring = []
            for i in range(12):
                t = (i-2)*pi/6
                l = _round(sin(t))*radius*w
                n = _round(cos(t))*half
                # Follow the oblique web line until the first phalanx.
                dz = 0 if rung else (web_z[d+1]-web_z[d])*.5*l/radius*max(0., 1-s/.28)
                p = (x+l, y+n*cos(angle), z-n*sin(angle)+dz)
                tone = .98-.17*abs(sin(t))**6-.15*(.525 < s < .6)
                ring.append(vertex(p, tone, .54 + (length*s-z0)/260))
            _bridge(faces, rows[-1], ring)
            rows.append(ring)
        faces.append(tuple(rows[-1]))
        fingers.append(rows)

    # Cut the thumb into the side of the palm. The first sections blend the
    # heel into the first web. Its distal pad opposes the fingers on a rung.
    root = ([palm[7][i % 36] for i in range(31, 37)]
            + [palm[j][0] for j in (8, 9, 10)]
            + [palm[10][i] for i in range(35, 30, -1)]
            + [palm[j][31] for j in (9, 8)])
    thumb = [root]
    # Centre, downward yaw, forward pitch, radial and dorsal half-thickness.
    if rung:
        profile = (
            (-37,  9, 55, 60, 12, 20, 16), (-40,  2, 51, 68, 20, 17, 15),
            (-42, -6, 47, 77, 24, 15, 14), (-43,-13, 44, 83, 21, 14, 13),
            (-44,-20, 42.6, 89, 13, 13, 12.5), (-44,-26, 42, 93, 4, 12.2, 12),
            (-43,-32, 41.3, 99,  6, 11.7, 11), (-42,-37, 40,105,13,11.45,11),
            (-40,-42, 38.7,112,22,11.6,11.4), (-37,-47, 36.1,119,31,11.4,11.2),
            (-34,-51, 33.8,124,35,11,10.9), (-31,-54,31,130,39,10.8,10.6),
            (-27,-57, 27.7,132,43,9.8,9.7), (-24,-59,25,135,45,7.4,7.5),
            (-22,-60.5,23,136,46,4,4),
        )
    else:
        profile = (
            (-44, 18, 54, 22, 16, 22.5, 16.5), (-50, 16.6, 50, 17, 26, 20, 15.8),
            (-56, 15.7, 46, 12, 34, 17.6, 15), (-60, 15, 42, 9, 43, 15.3, 14.5),
            (-64, 14, 37, 8, 51, 13.7, 13.7), (-68,13,31, 7, 58, 12.7, 12.8),
            (-71,12.5, 25, 6, 63, 12, 12), (-74, 12.3, 19, 5, 67, 11.7, 11.8),
            (-76, 12.6, 13, 5, 73, 11.9, 12.1), (-77.5,12.3,8, 6, 78, 11.6,11.8),
            (-78.4,11.3, 3, 5, 81, 11, 11.25), (-79,10.9,-2, 5, 85, 10.8, 11),
            (-79.3,10.9,-7, 5, 88, 10.4, 10.2), (-79.3,11,-11, 4, 91, 8.2,8),
            (-79,11.2,-13, 4, 93, 4.5,4.2),
        )
    for j, (x, y, z, yaw, pitch, r, h) in enumerate(profile):
        t, b = radians(yaw), radians(pitch)
        u = (-cos(t)*sin(b), -sin(t)*sin(b), cos(b))
        v = (-sin(t), cos(t), 0)
        ring = []
        for i in range(16):
            phi = (i-2.5)*pi/8
            p = _add(_add((x, y, z), u, _round(cos(phi), .91)*r),
                     v, _round(sin(phi), .91)*h)
            xx, yy, zz = p
            if rung:
                # The pliable inside of the thumb flattens on contact.
                dist = sqrt((yy+29)**2 + zz**2)
                if dist < 29.35:
                    yy = (yy+29)*29.35/dist-29
                    zz *= 29.35/dist
            else:
                yy = max(0., yy)
                xx += side*2.2*(j/14)**1.55
            ring.append(vertex((xx, yy, zz), .95+.07*sin(phi), .33+j*.017))
        _bridge(faces, thumb[-1], ring)
        thumb.append(ring)
    faces.append(tuple(thumb[-1]))

    # Ease the crease at the saddle joint into the two neighbouring faces.
    # Preserve the measured profile from the free thumb joint onwards.
    seam = set(root+thumb[1]+thumb[2])
    neighbours = {i: set() for i in seam}
    for face in faces:
        for j, i in enumerate(face):
            if i in seam:
                neighbours[i].update((face[j-1], face[(j+1) % len(face)]))
    for _ in range(6):
        new = {}
        for i, adjacent in neighbours.items():
            mid = tuple(sum(verts[q][k] for q in adjacent)/len(adjacent) for k in range(3))
            new[i] = _add(verts[i], _sub(mid, verts[i]), .55)
        for i, p in new.items():
            verts[i] = p
    emit('glove', verts, faces, shade, uv)

    def panel(mat, grid, heights, edge=.5, tone=1., sink=1.3):
        """Raised sewn panel, with its cut edge rolled back into the shell."""
        n, m = len(grid[0]), len(grid)
        pts, fs, lighting, coordinates, outer = [], [], [], [], []
        for front in (True, False):
            for j, row in enumerate(grid):
                line = []
                for i, p in enumerate(row):
                    k = 2*i/(n-1)-1
                    f = 1-(1-edge)*abs(k)**3
                    point = _add(p, _field(grid, i, j), heights[j]*f if front else -sink)
                    line.append(point)
                    pts.append(point)
                    lighting.append(tone*(.81+.19*f) if front else .65)
                    coordinates.append((.5+k*.27, .13+j*.64/(m-1)))
                    if i and j:
                        t = len(pts)-1
                        quad = (t-n-1, t-n, t, t-1)
                        fs.append(quad if front else quad[::-1])
                if front:
                    outer.append(line)
        a0 = (list(range(n)) + list(range(2*n-1, n*m, n))
              + list(range(n*m-2, n*(m-1)-1, -1)) + list(range(n*(m-2), 0, -n)))
        _bridge(fs, [p+n*m for p in a0], a0)
        emit(mat, pts, fs, lighting, coordinates)
        return outer

    def cut(rows, cols):
        return [[verts[row[i % len(row)]] for i in cols] for row in rows]

    def thread(grid, path, pitch=4.5):
        """Short separate waxed stitches embedded along the panel edge."""
        points = [grid[j][i] for i, j in path]
        normals = [_field(grid, i, j) for i, j in path]
        pts, fs = [], []
        for k, p in enumerate(points[:-1]):
            delta = _sub(points[k+1], p)
            count = max(1, round(sqrt(sum(x*x for x in delta))/pitch))
            for s in range(count):
                t = (s+.5)/count
                n = _unit(_add(normals[k], _sub(normals[k+1], normals[k]), t))
                q = _normal(n, delta)
                base = len(pts)
                for f in (-.34, .34):
                    c = _add(p, delta, t+f/count)
                    foot = _add(c, n, -.22)
                    pts.extend((_add(foot, q, -.56), _add(foot, q, .56), _add(c, n, .52)))
                fs.extend(((base+2, base+1, base), (base+3, base+4, base+5)))
                _bridge(fs, [base+i for i in range(3)], [base+i for i in range(3, 6)])
        emit('grey', pts, fs, [.86]*len(pts))

    def welt(grid):
        # Folded side seams run beneath the dorsal panels, stopping before
        # the finger pad to leave the entire grip surface uninterrupted.
        pts, fs = [], []
        for j, (a, b) in enumerate(grid):
            n = _field(grid, 0, j)
            w = _unit(_sub(b, a))
            c = _add(a, _sub(b, a), .5)
            foot = _add(c, n, -.23)
            pts.extend((_add(foot, w, -.71), _add(c, n, .59), _add(foot, w, .71)))
            if j:
                _bridge(fs, range(3*j-3, 3*j), range(3*j, 3*j+3))
        fs.extend(((2, 1, 0), (3*j, 3*j+1, 3*j+2)))
        emit('suede', pts, fs, [.71, 1.03, .71]*len(grid),
             [(.11+.08*i, .12+.65*k/j) for k in range(j+1) for i in range(3)])

    def taper(row, inset):
        # Trace the glove contour as the pattern narrows at the ends.
        n = len(row)-1
        result = []
        for i in range(n+1):
            t = inset+(n-2*inset)*i/n
            k = min(n-1, int(t))
            result.append(_add(row[k], _sub(row[k+1], row[k]), t-k))
        return result

    # Suede back, broadened over the extensor tendons. The outer line of
    # lockstitch sits inside the cut edge of the patch.
    back = cut(palm[7:15], range(1, 16))
    back[0] = taper([_add(x, _sub(y, x), .24) for x, y in zip(back[0], back[1])], 2.2)
    back[1] = taper(back[1], 1.1)
    yoke = panel('suede', back, (.55, 1.9, 2.3, 2.7, 2.4, 2.1, 1.7, .55), .39)
    thread(yoke, [(1, j) for j in range(3, 0, -1)] +
           [(i, 1) for i in range(2, 14)] + [(13, j) for j in range(2, 4)])
    # Reinforce the heel, clear of the load-bearing knuckles and the rung.
    panel('suede', cut(palm[6:10], range(19, 30)), (.4, 1.3, 1.6, .5), .4, .85)

    for d, rows in enumerate(fingers):
        # Four knuckle cups, flex grooves at the interphalangeal
        # joints and separate abrasion caps over the dorsal fingertips.
        knuckle = [taper(row, inset) for row, inset in
                   zip(cut(palm[10:15], range(4*d, 4*d+5)), (.6, .3, .2, .3, .6))]
        panel('dark', knuckle, (2.6, 4.5, 5.9, 5.1, 2.1), .43)
        proximal = panel('suede', cut(rows[1:6], range(5)), (.5, 1.7, 1.95, 1.7, .4), .41)
        panel('dark', cut(rows[6:10], range(5)), (.4, 2.6, 2.4, .45), .57)
        panel('suede', cut(rows[13:19], range(5)), (.37, 1.2, 1.4, 1.3, 1.1, .5), .53)
        thread(proximal, [(1, 1), (1, 2), (1, 3)])
        welt(cut(rows[1:17], (-1, 0)))
        welt(cut(rows[1:17], (4, 5)))
    gusset = panel('suede', cut(thumb[1:10], range(4, 10)),
                   (.4, 1.3, 1.65, 1.7, 1.85, 2.1, 1.9, 1.3, .4), .46)
    thread(gusset, [(1, j) for j in range(1, 8)])
    panel('dark', cut(thumb[10:15], range(4, 10)), (.4, 1.6, 1.8, 1.3, .45), .49)
    welt(cut(thumb[1:14], (3, 4)))


def build(a):
    for side in (-1, 1):
        _hand(a, side)
