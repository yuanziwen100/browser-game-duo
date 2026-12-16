"""Shared controls for the head sculpt, baked game meshes and Blender rig."""
from builder import *

def lid_weight(p):
 x,y,z=local(p)*1000
 X=abs(x);h=y-120-.078*(X-32.)
 return ease(-.83,.94,h)*(1-ease(4.1,10.6,h))*(1-ease(11.9,17.4,abs(X-32.)))*ease(73,82,z)

def add_controls(obj):
 # Keep these single controls in the authoring file for pose & silhouette checks.
 part=obj['source']
 if part not in ['Sculpt','Brows','Lash']:return
 obj.shape_key_add(name="Basis")
 if part=='Sculpt' or part=='Lash':
  key=obj.shape_key_add(name='静息 · 闭眼',from_mix=False);key.value=0
  for v in key.data:
   w=lid_weight(v.co) if part=='Sculpt' else 1.
   v.co.z-=w*.00765;v.co.y-=w*.00069
 if part=='Brows' or part=='Sculpt':
  key=obj.shape_key_add(name='神态 · 收眉',from_mix=False);key.value=0
  for v in key.data:
   x,y,z=local(v.co)*1000
   m=G(abs(x)-14,16)*G(y-134,9)*ease(69,88,z)
   v.co.x-=math.copysign(m*.00186,x);v.co.z-=m*.00243;v.co.y-=m*.0012
