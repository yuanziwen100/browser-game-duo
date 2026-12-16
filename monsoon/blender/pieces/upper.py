"""Field shirt sleeves from the shoulder cap to the turned-up elbow hem."""

from math import cos, pi, sin


# Millimetres in the shoulder frame. Positive dx is outboard on either arm.
# The two flat sections under the armband deliberately have no pleating.
#   y    dx   z   rx  rz  bias  fold  shade
_CUT = (
    (  74, -21, -8, 22, 30,  -1,   0, 1.00),
    (  67, -17, -7, 42, 51,  -4,   0, 1.00),
    (  51,  -8, -6, 63, 73,  -6,   0, 1.00),
    (  30,  -3, -6, 76, 89,  -5,   0,  .99),
    (  -7,   0, -4, 86, 98,   0,   0,  .99),
    ( -32,   0, -3, 85, 96,   8,   1,  .99),
    ( -48,   0, -2, 84, 93,  12,  -5,  .96),
    ( -62,   0, -1, 84, 91,  10,   2, 1.00),
    ( -85,   0,  0, 82, 87,   0,   0,  .98),
    (-150,   0,  0, 82, 87,   0,   0,  .97),
    (-161,   0, -1, 81, 85,  -4,   1, 1.00),
    (-173,   0, -2, 79, 82, -11,  -4,  .94),
    (-186,   1, -2, 78, 81, -13,   3, 1.00),
    (-199,   1, -1, 75, 77,  -6,  -4,  .93),
    (-211,   1,  0, 75, 76,   2,   3,  .99),
    (-221,   1,  1, 72, 72,   6,   1,  .97),
    (-230,   0,  1, 66, 66,   7,  -1,  .67),
    # The lip turns out and back up the arm before rolling down again.
    (-228,   0,  1, 72, 71,   7,   0,  .86),
    (-231,   0,  1, 75, 74,   7,   0, 1.04),
    (-238,   0,  1, 76, 75,   7,   0, 1.00),
    (-245,   0,  1, 72, 71,   6,   0,  .92),
    (-265,   0,  1, 72, 71,   5,   0,  .96),
    (-271,   0,  1, 69, 68,   5,   0,  .76),
    (-276,   0,  1, 72, 71,   5,   0, 1.01),
    (-293,   0,  0, 72, 71,   3,   0,  .94),
    (-301,   0,  0, 65, 64,   0,   0,  .79),
    (-294,   0,  0, 49, 48,   0,   0,  .53),
)


def build(a):
    if a.lite:
        rows = (0, 2, 4, 8, 9, 16, 19, 24, 25)
        samples = [(i*pi/4, 0, 1) for i in range(-4, 4)]
    else:
        rows = range(len(_CUT))
        # Stitch the raised shoulder seam into the fabric itself. Let it
        # disappear under the flat band and widen out the columns below.
        samples = [(i*pi/8, 0, 1) for i in range(-8, 8) if i]
        samples += [(-.066, -.35, .88), (0, 2.1, 1.04), (.048, -.8, .72)]
        samples.sort()

    n = len(samples)
    for side in (-1, 1):
        verts, faces, uv, ao = [], [], [], []
        phase = .61*a.kind + 1.07*side
        for row in rows:
            y, dx, dz, rx, rz, bias, fold, shade = _CUT[row]
            base = len(verts)
            shoulder = max(0, min(1, (y+85)/23, (74-y)/15))
            loose = max(0, min(1, (-150-y)/20, (y+230)/24))
            for angle, lift, tone in samples:
                t = angle
                if lift and angle:
                    t *= 1 + 2*(1-shoulder)
                t += shoulder*(.13 - .0011*y)
                c, s = cos(t), sin(t)
                # Pressure under the arm pulls one crease across the back.
                # Below the band, folds diverge toward the inside elbow.
                if row < 8:
                    slant = .82*c + .17*s + .12*cos(2*t + phase)
                    pull = .47 - .36*c - .18*s
                elif row < 15:
                    slant = .66*c - .39*s + .22*sin(3*t + phase)
                    pull = .61 + .28*s + .14*cos(2*t + phase)
                else:
                    slant = .38*c + .51*s + .23*sin(2*t + phase)
                    pull = .6
                h = y + bias*slant
                grain = (1.23*sin(5*t + .012*y + phase)
                         + .74*cos(3*t - .023*y - phase))
                relief = fold*pull + shoulder*lift + (.55*shoulder + loose)*grain
                if 16 <= row <= 24:
                    relief += .87*sin(4*t + phase + .014*y)
                x = side*(dx + c*(rx + relief))
                z = dz + s*(rz + relief)
                verts.append((.001*x, .001*h, .001*z))

                # Mirror the cloth at the two side seams. The returned
                # fabric runs in the opposite direction on the cuff.
                u = .09 + .8*abs(angle)/pi + .035*side
                v = (h+306)/390 if row <= 16 else (-h-145)/390
                uv.append((u, v))
                shadow = .12*max(0, -c)*shoulder + .028*max(0, -fold*pull)
                ao.append((shade-shadow)*(1 + shoulder*(tone-1)))
            if base:
                for i in range(n):
                    p, q = base+i, base+(i+1)%n
                    faces.append((p-n, q-n, q, p))

        # The dark, recessed underside meets the separate moving elbow.
        top = len(verts)
        verts.extend([(side*-.022, .077, -.008), (0, -.291, 0)])
        uv.extend([(.49, .997), (.49, .42)])
        ao.extend([1, .50])
        for i in range(n):
            j = (i+1) % n
            faces.append((top, j, i))
            faces.append((top+1, base+i, base+j))
        if side < 0:
            faces = [f[::-1] for f in faces]
        a.mesh('upper'+str(side), a.shirt, verts, faces, uv, True, ao)
