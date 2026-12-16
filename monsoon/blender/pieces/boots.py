"""Leather uppers and gaiters. Section dimensions in mm, points in bone space."""
from math import cos, pi, sin


# Each course describes half the last, running from the toe down the outside
# edge to the heel. The arch is narrower and biased toward the little toe.
_LAST = (
    (-42, (0,189),(27,186),(48,175),(59,154),(61.5,114),(58,78),(50,44),(49,13),(52,-22),(48,-50),(31,-69),(0,-76)),
    (-35, (0,188),(27,185),(48,174),(59,153),(61,113),(57,77),(49,43),(48,12),(52,-22),(48,-50),(31,-69),(0,-76)),
    (-23, (0,185),(27,181),(47,169),(58,150),(60,111),(55,76),(47,42),(48,11),(52,-22),(47,-51),(30,-70),(0,-76)),
    (-12, (0,177),(27,173),(45,161),(55,142),(58,106),(53,71),(46,40),(47,10),(51,-22),(47,-50),(30,-69),(0,-75)),
    ( -4, (0,159),(27,154),(43,142),(51,121),(54,96),(50,65),(46,36),(47, 9),(51,-22),(46,-49),(29,-68),(0,-74)),
    (  3, (0,130),(27,124),(39,114),(46,100),(49,81),(48,56),(46,32),(47, 6),(50,-22),(45,-49),(28,-67),(0,-73)),
    ( 12, (0,110),(27,104),(37, 94),(43, 81),(46,66),(46,46),(46,26),(48, 3),(49,-22),(44,-48),(28,-66),(0,-72)),
    ( 23, (0, 93),(27, 87),(37, 77),(42, 66),(45,51),(46,36),(47,18),(49, 0),(48,-23),(43,-47),(28,-65),(0,-71)),
    ( 35, (0, 77),(27, 71),(37, 61),(42, 50),(46,38),(48,24),(49,10),(49,-6),(47,-25),(42,-46),(27,-64),(0,-70)),
    ( 48, (0, 63),(27, 57),(36, 49),(42, 39),(45,27),(47,15),(48, 3),(47,-12),(44,-29),(39,-47),(25,-62),(0,-68)),
    ( 60, (0, 51),(23, 42),(31, 35),(36, 27),(41,17),(44, 8),(45,-3),(44,-16),(41,-31),(35,-48),(23,-60),(0,-65)),
)
_BIAS = (-6, -5, -3, -1, 0, 1, 3, 2, 0, 0, 0, 0)
_LIGHT = (.62,.78,.88,.96,1.06,.98,.89,.86,.84,.77,.56)

# Height, half width, front, back, oblique fold amplitude, light.
# Fold the lip back into the boot. The trouser bottoms enter this recess.
_SHAFT = (
    (-420,42,43,-62,0,.55), (-383,45,50,-67,1,.69),
    (-360,50,57,-71,2,.87), (-353,52,56,-73,4,1.04),
    (-346,49,56,-69,5,.71), (-338,53,57,-74,4,.98),
    (-319,55,59,-76,2,.92), (-298,57,61,-78,1,.98),
    (-284,58,62,-79,0,.82), (-281,60,63,-80,0,.91),
    (-270,61,63,-81,0,1.03), (-266,60,62,-80,0,.94),
    (-267,55,56,-74,0,.65), (-288,54,54,-72,0,.42),
)


def _shell(a, bone, sections):
    n = len(sections[0])
    pts, uv, occlusion, faces = [], [], [], []
    for i, row in enumerate(sections):
        for j, (x,y,z,u,v,shade) in enumerate(row):
            pts.append((x*.001, y*.001, z*.001))
            uv.append((u, v))
            occlusion.append(shade)
            if i:
                k = (i-1)*n+j
                q = (i-1)*n+(j+1)%n
                faces.append((k,q,q+n,k+n))
    faces.append(tuple(reversed(range(n))))
    faces.append(tuple(range(len(pts)-n,len(pts))))
    a.mesh(bone, 'boot', pts, faces, uv, True, occlusion)


def _foot(a, s):
    # Both feet have their own mirrored arch; wind around +Y in both cases.
    cols = [0,2,4,6,9,11,-9,-6,-4,-2] if a.lite else list(range(12))+list(range(-10,0))
    rows = []
    for i in ([0,3,5,7,10] if a.lite else range(len(_LAST))):
        y, *course = _LAST[i]
        row = []
        for j in cols:
            k = abs(j)
            x, z = course[k]
            x = (-x if j < 0 else x) + s*_BIAS[k]*max(0,1-i/6)
            # Softer leather over the lateral toes. Keep the welt planar.
            lateral = max(0,s*x/61)
            drop = lateral*max(0,1-abs(i-4)/4)*max(0,1-k/6)*4
            shade = _LIGHT[i] * (1-.12*max(0,1-abs(k-6)/2))
            row.append((x,y-drop,z,.04+.92*k/11,.04+.92*i/10,shade))
        rows.append(row)
    _shell(a,'foot'+str(s),rows)


def _shaft(a, s):
    rows = []
    n = 8 if a.lite else 16
    angles = [2*pi*j/n for j in range(n)]
    if not a.lite:
        angles.extend((pi-.118, pi+.118))
        angles.sort()
    for i in ([0,2,11] if a.lite else range(len(_SHAFT))):
        y,w,front,back,fold,shade = _SHAFT[i]
        if a.lite and i == 11:
            w,front,back = 61,63,-81
        row = []
        for t in angles:
            x = w*sin(t)
            z = (front+back+(front-back)*cos(t))*.5
            tilt = s*fold*sin(t)*(.87+.35*cos(t))
            wrinkle = fold*.31*sin(3*t+.53*a.kind)*sin(t)
            x += wrinkle*sin(t)
            z += wrinkle*cos(t)
            light = shade
            # The stitched back seam runs into the rolled collar and heel.
            if not a.lite and 1 < i < 9:
                if abs(t-pi) < .01:
                    z -= 1.7
                    light *= 1.07
                elif abs(t-pi) < .12:
                    light *= .83
            row.append((x,y+tilt,z,.04+.92*min(t,2*pi-t)/pi,.03+.94*i/13,light))
        rows.append(row)
    _shell(a,'shin'+str(s),rows)


def build(a):
    for side in (-1,1):
        _foot(a,side)
        _shaft(a,side)
