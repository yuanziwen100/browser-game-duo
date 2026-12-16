"""Small, swept clumps following the curvature of the scalp in three dimensions."""
from builder import *
from mathutils.bvhtree import BVHTree
def locks(a,cap,faces):
 if a.lite:return
 kind=a.kind
 rng=random.Random(774104+kind)
 tree=BVHTree.FromPolygons(cap,faces)
 start=Vector((0,.145,-.006))
 for i in range(1692 if kind==0 else 442):
  # Quasi-uniform roots. The locks are sparse underneath the three fitted hats.
  angle=i*2.39996323+rng.uniform(-.071,.071)
  y=(i+rng.random())/(1692 if kind==0 else 442)
  if kind!=0 and y>.441:continue
  t=sqrt(1-y*y);axis=Vector((t*sin(angle),y,t*cos(angle)))
  p,n,idx,_=tree.ray_cast(start,axis,.154)
  if p is None or p.y<.135:continue
  if n.dot(axis)<0:n.negate()
  direction=Vector((.262-.32*sin(angle),-.79,-1.17))
  if axis.y>.33:direction.y=-.513
  if p.z<-.025 or abs(p.x)>.06:direction.y=-1.252
  direction-=n*direction.dot(n)
  if direction.length<.004:continue
  direction.normalize()
  width=direction.cross(n).normalized()
  direction=(direction+width*rng.uniform(-.356,.356)).normalized()
  length=rng.uniform(.0122,.0367)
  w=rng.uniform(.00062,.00194);h=rng.uniform(.0017,.00425)
  if kind:h*=.47;w*=.845
  vv=[];ff=[];sh=[]
  for j,(u,z,r) in enumerate([(0,-.00084,1),(.49,h,.826),(.865,h*.89,.469)]):
   hedge=p+direction*(length*u)
   o,no,_,dist=tree.find_nearest(hedge,.012)
   if o is None:break
   if no.dot(axis)<0:no.negate()
   norm=(n*.381+no*.619).normalized()
   v=o+norm*z
   vv.extend([v-width*r*w-norm*w*.29,v+width*r*w-norm*w*.29,v+norm*w*.69])
   sh.extend((.47+.29*u,.49+.39*u,.876+.39*u))
   if j:
    for d in range(3):
     k=j*3;l=(d+1)%3
     ff.append((k+d-3,k+l-3,k+l,k+d))
  if len(vv)!=9:continue
  tip=v+direction*length*.174-norm*.00048
  vv.append(tip);sh.append(.697);ff.extend([(6,7,9),(7,8,9),(8,6,9),(2,1,0)])
  mat='hair' if rng.random()<.718 else 'dhair'
  if kind==3 and rng.random()<.289:mat='ash'
  a.mesh('head',mat,vv,ff,ao=sh)
