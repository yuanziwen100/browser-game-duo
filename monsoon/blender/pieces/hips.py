"""Trouser seat, fly and slant pockets, in the pelvis frame."""

from math import cos, exp, pi, sin


# Millimetres. The bottom rings turn under the crotch between the moving
# thighs. The last three rings tuck under the webbing and shirt.
# height, half width, half depth, centre z, fold rise, relief, pocket opening
_CUT = (
    (-100,  18,  13,  -4,  0,  0,    0),
    ( -94,  75,  45,  -5,  2,  0,    0),
    ( -81, 126,  85,  -7,  6,  1,    0),
    ( -68, 161, 104,  -9, 11, -2,    0),
    ( -58, 176, 114, -10, 13,  4,    0),
    ( -49, 183, 118, -11, 12, -4,    0),
    ( -41, 185, 122, -12, 11,  3,   .45),
    ( -29, 185, 124, -12, 10,  0,   .89),
    ( -20, 185, 125, -12,  9, -3,  1.00),
    (  -9, 185, 125, -12,  8,  3,  1.00),
    (   9, 184, 125, -12,  5,  0,   .94),
    (  25, 182, 123, -12,  3,  1,   .76),
    (  36, 180, 121, -12,  1,  0,   .38),
    (  41, 179, 120, -12,  0,  0,    0),
    (  61, 175, 118, -12,  0,  0,    0),
    (  85, 170, 113, -11,  0,  0,    0),
    ( 107, 162, 106,  -9,  0,  0,    0),
)


def _panel(y, side, opening, lite):
    """Arc angle from the fly, turned edge height, local seam shading."""
    if lite:
        return [(t, 0, 1) for t in (0, .34, .67, .95, 1.24, pi/2, 1.99,
                                      2.38, 2.76, pi)]
    # A curved facing on one side only. The two plies roll into the centre
    # seam beneath it. Limit the turn so no columns coincide at the crotch.
    fly = min(1, max(0, (y+69)/32))
    turn = .51 + .49*fly
    lip = fly if side > 0 else 0
    points = [(0, -1.4, .68), (.017, .8, .96), (.035, 1.9, 1.04),
              (.089*turn, 1.5*lip, 1), (.112*turn, -.8*lip, 1-.24*lip),
              (.129*turn, .7*lip, 1), (.20, 0, 1)]
    # Move the edge loops diagonally across the front. Fold the front ply
    # out, then back underneath the pocket facing. No separate floating trim.
    u = min(1, max(0, (41-y)/90))
    mouth = .545 + .56*u + .029*sin(pi*u)
    points.extend((.20 + (mouth-.29)*i/3, 0, 1) for i in (1, 2, 3))
    edge = ((-.050, .5, .98), (-.028, 2.9, 1.04), (-.009, 4.3, 1.08),
            (.006, -1.7, .48), (.032, -.9, .76), (.066, .9, .99))
    points.extend((mouth+dt, lift*opening, 1+(value-1)*opening)
                  for dt, lift, value in edge)
    points.extend((mouth+.066 + (pi/2-mouth-.066)*i/3, 0, 1)
                  for i in (1, 2, 3))
    points.extend((t, 0, 1) for t in (1.79, 2.01, 2.25, 2.5, 2.72, 2.91, 3.04))
    points.extend(((pi-.040, .6, .97), (pi-.019, 1.8, 1.05), (pi, -1, .72)))
    return points


def build(a):
    cut = [_CUT[i] for i in (0, 2, 4, 6, 9, 12, 14, 16)] if a.lite else _CUT
    verts, faces, uv, shade = [], [], [], []
    for row, (y, width, depth, centre, rise, fold, opening) in enumerate(cut):
        # Follow the perimeter from the right hip across the front and around
        # the left side. The two panels share both centre seam vertices.
        ring = []
        for side in (-1, 1):
            panel = _panel(y, side, opening, a.lite)
            if side < 0:
                panel = panel[-2:0:-1]
            ring.extend((side, *p) for p in panel)
        count = len(ring)
        slack = min(1, (y+100)/28, max(0, (61-y)/30))
        roundness = min(1, max(0, (61-y)/62))
        for side, t, lap, light in ring:
            s, c = sin(t), cos(t)
            phase = .71*side + .39*a.kind
            # Lift the folds obliquely away from the crotch. Below the belt
            # the rear cloth rounds over each leg, drawing in at the seam.
            bias = s*(.93*c + .18*sin(3*t+phase))
            ripple = slack*s*(1.45*sin(7*t+phase+y*.018) + .7*cos(5*t-phase))
            relief = fold*s*(.55 + .52*c + .21*cos(3*t-phase))
            tuck = 12*exp(-((pi-t)/.23)**2)*slack
            # Extra ease under the lower pocket stop keeps the facing clear
            # of the moving thigh where the two cloth shells overlap.
            ease = 2.8*exp(-((y+38)/24)**2 - ((t-1.04)/.26)**2)
            offset = ripple + relief + ease + slack*lap - tuck
            x = s*(width*(1 + (.18+.12*roundness)*c*c) + offset)
            z = centre + c*(depth*(1 + (.28+.21*roundness)*s*s) + offset)
            h = y + rise*bias
            verts.append((.001*side*x, .001*h, .001*z))
            # Fold the UVs down the side seams so neither centre seam
            # interpolates from one edge of the fabric texture to the other.
            uv.append((.5 + side*.44*s, .47 + .00194*h))
            tone = 1 + .035*min(0, relief) - .013*tuck - .13*(1-slack)
            shade.append(tone*(1 + slack*(light-1)))
        if row:
            start = (row-1)*count
            for i in range(count):
                p, q = start+i, start+(i+1)%count
                faces.append((p, q, q+count, p+count))
    faces.append(tuple(reversed(range(count))))
    faces.append(tuple(range(len(verts)-count, len(verts))))
    a.mesh('pelvis', a.trousers, verts, faces, uv, True, shade)
