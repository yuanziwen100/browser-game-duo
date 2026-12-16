from builder import *
from locks import locks
from mathutils.bvhtree import BVHTree
from math import atan2
def groom(a):
 _,vs,faces,_,_,_,_=a.data[('Sculpt','head')][0]
 tree=BVHTree.FromPolygons(vs,faces)
 rng=random.Random(8595+a.kind)
 k=a.kind;lite=a.lite
 def ray(x,y):
  v,n,idx,d=tree.ray_cast((x*.001,y*.001,.19),(0,0,-1))
  return v
 def scalp(phi,y,l):
  s,c=sin(phi),cos(phi)
  v,n,_,_=tree.ray_cast((s*.201,y*.001,c*.201-.008),(-s,0,-c))
  if v is None:return Vector((0,.236,-.013))
  return v+Vector((s,.2,c))*(l*.001)
 def taper(bone,mat,p,q,c,w):
  # Fine, tapered locks which read as hair in profile.
  line=Vector(q)-Vector(p)
  ortho=Vector(c).cross(line)
  if ortho.length_squared<1.e-12:return
  ortho.normalize();o=ortho*w;normal=Vector(c)*w*.784
  mid=Vector(p).lerp(Vector(q),.46)+normal
  vv=[Vector(p)-o,Vector(p)+o,mid-o*.79,mid+o*.79,mid+normal*.81,Vector(q)]
  a.mesh(bone,mat,vv,[(0,1,4),(0,4,2),(4,1,3),(2,4,5),(4,3,5),(0,2,5,3,1)],smooth=True,ao=[.48,.49,.79,.89,1.25,.73])
 # Angled brows made from an underlying ridged volume and short fibres.
 a.part='Brows'
 for sign in [-1,1]:
  count=6 if lite else 19
  vv=[];ff=[];shade=[]
  for i in range(count):
   t=i/(count-1)
   x=sign*(12.6+t*42.92)
   h=131.55+(5.1,6.1,5.6,6.14)[k]*sin(t*2.45-.24)-8.22*max(0,t-.64)+sign*.483+(1 if k==1 else 0)+.24*sin(8*t-2*sign)
   w=.54+1.29*sin(t*pi)+(.63,.926,.84,.97)[k]*(1-t)+.173*sin(24*t+sign+k)
   for l in range(4):
    y=h+w*[-.98,-.47,.42,1.02][l]
    v=ray(x,y);v.z+=[-.00034,.00041,.00082,-.00031][l]
    vv.append(v);shade.append([.61,.83,1.2,.918][l])
    if l>0 and i>0:
     j=i*4+l;ff.append((j-5,j-1,j,j-4) if sign>0 else (j-4,j,j-1,j-5))
   if not lite:
    for j in range(5):
     z=h+rng.uniform(-w*1.38,w*1.31)
     p=ray(x,z);q=ray(x+sign*(1.3+rng.random()*3.33),z+2.67-4.61*t+rng.uniform(-.69,.69))
     p.z+=.00022;q.z+=.00061
     taper('head','ash' if k==3 and rng.random()<.14 else ('hair' if j else 'dhair'),p,q,(0,0,1),rng.uniform(.00013,.00037))
  a.mesh('head','dhair',vv,ff,ao=shade)
 # The forehead is clean. The hairline curves over the ear and into the nape.
 a.part='Hair'
 def hairbase(phi):
  c=cos(phi);s=sin(phi)
  return 56+6*cos(3*phi)+82*ease(-.415,.1,c)+48*ease(.15,.71,c)+9*ease(.61,.85,c)-22*G(c-.308,.1)+5*sin(4.6*phi+.31)+k*1.7
 n=22 if lite else 68;m=10 if lite else 19;vv=[];sh=[];uv=[]
 for j in range(m):
  t=j/(m-1)
  for i in range(n):
   a0=tau*i/n-pi;y=hairbase(a0);y+=t*(234.6-y)
   offset=3.61+sin(t*6.9+16*a0)+(.75 if k==0 else -.24)*cos(39*a0-7*t)
   v=scalp(a0,y,offset)
   v.y+=t*t*(.0046+(k==0)*.0023)
   vv.append(tuple(v));sh.append(.59+.26*cos(a0*24+8*t)+.39*t);uv.append((i/n,t))
 fs=corners(n,m,False);fs.append(tuple(range((m-1)*n,m*n)))
 a.mesh('head','hair',vv,fs,uv,True,sh)
 if not lite:
  for i in range(244 if k==0 else 172):
   a0=rng.uniform(-pi,pi);y=hairbase(a0)+rng.uniform(5,23)
   c,s=cos(a0),sin(a0)
   if c>.598:continue
   start=scalp(a0,y,3.1);end=scalp(a0+rng.uniform(.023,.148),y-rng.uniform(11,21),3.3)
   end.y-=.004*abs(s)
   if (start-end).length>.039 or (abs(c)<.21 and end.y<.136):continue
   taper('head','ash' if k==3 and rng.random()<.16 else ('dhair' if i%5==0 else 'hair'),start,end,(s,.14,c),.00053+.00071*rng.random())
  locks(a,vv,fs)
 # Broken, tapered volumes follow the skin. The light flecks are individual
 # strands so the silhouette and density change with the angle of the head.
 a.part='Beard'
 if k==2:return
 if k in [1,3]:
  for s in [-1,1]:
   count=7 if lite else 23
   vv=[];ff=[];sh=[]
   for j in range(count):
    t=j/(count-1);x=s*(.76+26.65*t)
    h=59.35-9.2*t**1.59+.81*sin(t*5.74)+.168*s
    w=.93+3.23*sin((.132+.831*t)*pi)
    for l in range(5):
     y=h+w*(l-2)*.5
     p=ray(x,y);p.z+=[-.0003,.00133,.0018,.00112,-.00031][l]
     vv.append(p);sh.append([.51,.647,.958,.86,.69][l])
     if l and j:
      z=5*j+l
      ff.append((z-6,z-1,z,z-5) if s>0 else (z-5,z,z-1,z-6))
   a.mesh('head','dhair',vv,ff,ao=sh)
 if lite:return
 def bristle(x,y,length,slope,w,grey,forward=.31):
  v=ray(x,y)
  if v is None or v.z<.028:return
  q=ray(x+length*slope,y-length)
  if q is None or (q-v).length>length*.0027:q=v+Vector((slope,-1,0))*(length*.001)
  v.z+=.00012;q.z+=length*forward*.001
  typ='ash' if rng.random()<grey else ('dhair' if rng.random()<.59 else 'hair')
  taper('head',typ,v,q,Vector((x*.012,-.186,1)).normalized(),w*.001)
 if k in (1,3):
  for j in range(407 if k==3 else 328):
   x=rng.uniform(-25.2,25.2);f=abs(x/25)
   y=63.4-9.22*f**1.51+rng.uniform(-5.5,1.6)
   bristle(x,y,rng.uniform(3.2,7.81),.582*math.copysign(1,x)+rng.uniform(-.31,.097),rng.uniform(.095,.259),.191 if k==3 else .018,.27)
 for _ in range([1136,1731,0,4382][k]):
  x=rng.uniform(-64,64);ax=abs(x);y=rng.uniform(1,77)
  chin=y<30+.013*max(ax-15,0)**2+2*sin(ax*.27) and y>ax*.358-4
  jaw=abs(y-43-.77*(ax-48))<14 and 34<ax<64
  if not chin and not jaw:continue
  if k==1 and ax>19 and rng.random()<.84:continue
  if k==0 and rng.random()<.22:continue
  if k==3 and y>34 and ax<40:continue
  length=([1.27,3.91,0,6.38][k]*(1-.37*ease(28,62,ax)))*rng.uniform(.42,1.48)
  grey=(.12+.24*G(ax-25,13)) if k==3 else 0
  bristle(x,y,length,-.28*x/60+rng.uniform(-.21,.27),rng.uniform(.082,.184)+length*.0127,grey,rng.uniform(.164,.404))
