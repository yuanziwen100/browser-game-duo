"""Welted rubber soles and crossed cord laces. Dimensions in millimetres."""
from math import cos, hypot, pi, sin

# Half of the leather last at the welt, outward normal and toe/arch rise.
_EDGE = ((0,189,-6,0,1,9),(27,186,-5,.3,.95,7),(48,175,-3,.72,.7,4),
         (59,154,-1,.97,.24,1),(61.5,114,0,1,0,0),(58,78,1,1,-.12,0),
         (50,44,3,.99,-.1,6),(49,13,2,1,0,5),(52,-22,0,1,0,0),
         (48,-50,0,.94,-.35,0),(31,-69,0,.58,-.82,1),(0,-76,0,0,-1,3))


def _mm(x,y,z):
    return (x*.001,y*.001,z*.001)


def _sole(a, side, bone):
    ids = [0,2,4,6,9,11,-9,-6,-4,-2] if a.lite else list(range(12))+list(range(-10,0))
    n = len(ids)
    def ring(h,d,rise):
        out = []
        for j in ids:
            x,z,b,nx,nz,lift = _EDGE[abs(j)]
            x = side*b + (x+nx*d)*(-1 if j<0 else 1)
            out.append(_mm(x,h+lift*rise,z+nz*d))
        return out
    levels = [(-77,2,1),(-71,5,.8),(-46,5,0),(-40,1,0)] if a.lite else [
        (-70,2,1),(-66,5,1),(-53,5,.3),(-50,3,0),(-47,6,0),(-43,6,0),(-40,1,0)]
    verts,faces,ao = [],[],[]
    for l,(h,d,r) in enumerate(levels):
        verts.extend(ring(h,d,r))
        ao.extend([(.82 if a.lite else (.56,.85,.92,.58,1.04,1.11,.82)[l])]*n)
        if l:
            for i in range(n):
                j = (l-1)*n+i
                k = (l-1)*n+(i+1)%n
                faces.append((j,k,k+n,j+n))
    # Span the underside from edge to edge so the toe spring follows the last.
    for offset in (0,len(verts)-n):
        for i in range(n//2):
            f = tuple(dict.fromkeys(offset+j%n for j in (i,i+1,-i-1,-i)))
            faces.append(f if offset else f[::-1])
    a.mesh(bone,'black',verts,faces,None,False,ao)
    if a.lite:
        return
    # Short dashes sit on the vertical lip just below the top bevel.
    verts, faces = [], []
    edge = ring(-45,6.3,0)
    for i,(x,y,z) in enumerate(edge):
        u,_,v = edge[(i+1)%n]
        count = max(1,round(hypot(u-x,v-z)/.014))
        for j in range(count):
            k = len(verts)
            for t,b in ((.14,-1),(.86,-1),(.86,1),(.14,1)):
                p = (j+t)/count
                verts.append((x+(u-x)*p,y+b*.00075,z+(v-z)*p))
            faces.append((k,k+1,k+2,k+3))
    a.mesh(bone,'dark',verts,faces,None,False)
    # Separate chevron lugs at the heel and ball, leaving the arch clear.
    verts, faces = [], []
    for z,w,bias,lift in ((-55,30,0,1),(-34,50,0,0),(-10,49,0,0),
                          (64,52,2,1),(92,59,1,0),(120,61,0,0),(148,55,-1,2)):
        for sign in (-1,1):
            outline = [(4,z+11),(w,z+1),(w,z-15),(4,z-5)]
            if sign == -1:
                outline.reverse()
            k = len(verts)
            for h in (-77+lift,-62+lift):
                for x,f in outline:
                    verts.append(_mm(side*bias+sign*x,h,f))
            faces += [(k+3,k+2,k+1,k),(k+4,k+5,k+6,k+7)]
            for j in range(4):
                u,v = k+j,k+(j+1)%4
                faces.append((u,v,v+4,u+4))
    a.mesh(bone,'black',verts,faces,None,False)


def _tongue(a, bone, rows, off, side):
    verts, faces, uv, ao = [], [], [], []
    xs = [-1,0,1] if a.lite else [-1,-.78,0,.78,1]
    n = len(xs)
    for i,(y,z,w) in enumerate(rows):
        for j,t in enumerate(xs):
            verts.append(_mm(t*w,y+off,z-7*t*t-(9 if abs(t)==1 else 0)))
            uv.append(((t+1)/2,i/(len(rows)-1)))
            ao.append(.62 if abs(t)==1 else .93)
            if i and j:
                k = len(verts)-1
                faces.append((k-n-1,k-n,k,k-1))
    a.mesh(bone,'boot',verts,faces,uv,True,ao)
    if a.lite:
        return
    # Each crossing bows forward over the padded tongue. The top strand
    # clears the lower cord, with both ends buried at the eyelet line.
    sockets, lids = [], []
    for i,(y,z,w) in enumerate(rows[1:-1],1):
        rise = rows[i+1][0]-rows[i-1][0]
        run = rows[i+1][1]-rows[i-1][1]
        length = hypot(rise,run)
        for sign in (-1,1):
            k = len(sockets)
            for j in range(5):
                dx = 3.6*cos(j*2*pi/5)
                up = 3.6*sin(j*2*pi/5)
                sockets.append(_mm(.75*w*sign+dx,off+y+up*rise/length,
                                   z-3.15+up*run/length-.3*sign*dx))
            lids.append(tuple(range(k,k+5)))
    a.mesh(bone,'iron',sockets,lids,None,False)
    for (y,z,w),(h,f,v) in zip(rows[1:-2],rows[2:-1]):
        for sign in (-1,1):
            pts = []
            for t in (0,.25,.5,.75,1):
                q = 1-2*t
                bow = 4.2 if sign == side else 0
                x = sign*q*(w+(v-w)*t)*.75
                pts.append(_mm(x,off+y+(h-y)*t,z+(f-z)*t+2.5-8*q*q+bow*(1-q*q)))
            a.tube(bone,'dark',pts,.00215,4,True)


def build(a):
    for side in (-1,1):
        foot = 'foot'+str(side)
        _sole(a,side,foot)
        _tongue(a,foot,[(0,133,27),(6,128,29),(17,107,29),(32,86,28),
                        (49,68,26),(56,60,25)],0,side)
        _tongue(a,'shin'+str(side),[(43,57,26),(54,60,26),(73,61,27),
                        (93,63,28),(112,65,29),(131,67,30),(139,64,28)],-406,side)
