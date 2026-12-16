"""Bake short-range indirect occlusion in Blender, no image projection."""
from builder import *
from mathutils.bvhtree import BVHTree
from functools import lru_cache
import hashlib
@lru_cache(None)
def samples(N):
 # Rough cosine-weighted hemisphere
 return [(cos(i*2.39996323)*sqrt((i+.41)/N),sin(i*2.39996323)*sqrt((i+.41)/N),sqrt(1-(i+.41)/N)) for i in range(N)]
def bake(objs,draft=False):
 vertices=[];polys=[]
 # Use actual assembled clothing as occluders, including under the folded bands.
 sections={'Beard','Brows','Hair','Eyes'}
 for o in objs:
  if o['source'] in ['Beard','Brows']:continue
  n0=len(vertices);g=o.data
  vertices.extend([v.co+o.location for v in g.vertices])
  for f in g.polygons:polys.append([n0+i for i in f.vertices])
 tree=BVHTree.FromPolygons(vertices,polys)
 for obj in objs:
  if obj['source'] in ['Beard','Hair','Brows']:continue
  head=obj['bone']=='head'
  if draft and not head:continue
  skin=obj['source']=='Sculpt';eye=obj['source']=='Eyes'
  g=obj.data;attr=g.color_attributes['Tint']
  dist=.057 if head else .127
  eps=.00026 if head else .00072
  count=(24 if skin else 13) if draft else (58 if skin else (22 if eye else 12))
  dirs=samples(count)
  shades=[]
  for v in g.vertices:
   normal=v.normal
   if not normal.length_squared:shades.append(.77);continue
   p=v.co+obj.location+normal*eps
   X=normal.orthogonal().normalized();Y=normal.cross(X)
   # Tilt the sample disc slightly upwards towards the sky.
   occ=0
   for x,y,z in dirs:
    ray=X*x+Y*y+normal*z
    d=tree.ray_cast(p,ray,dist)[3]
    if d!=None:occ+=(1-.73*d/dist)*(.94+.36*ray.z)
   l=1-occ/count
   if eye:l=.49+.51*l
   elif skin:l=.037+.963*max(0,l)**1.71
   else:l=.138+.862*max(0,l)**1.32
   shades.append(l)
  near=[[] for _ in shades]
  for e in g.edges:
   i,j=e.vertices[:];near[i].append(j);near[j].append(i)
  for _ in range(1 if skin else 2):
   shades=[v*.62+.38*sum(shades[i] for i in near[k])/max(1,len(near[k])) for k,v in enumerate(shades)]
  for i,ao in enumerate(shades):
   r,g,b,w=attr.data[i].color;attr.data[i].color=(r*ao,g*ao,b*ao,w)
