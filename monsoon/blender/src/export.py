from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).parent))
from model import *
from stills import *
from skinfile import Cache
from occlusion import bake
clear();source=Source();cache=Cache()
for j in [0,1,2,3]:
 for lite in [False,True]:
  col,objs=actor(j,source,lite,False)
  if os.getenv("AO","1")!="0":bake(objs,os.getenv("AO")=="draft")
  cache.dump(j+(8 if lite else 0),objs,lite)
  for o in objs:
   g=o.data;bpy.data.objects.remove(o,do_unlink=True);bpy.data.meshes.remove(g)
  bpy.data.collections.remove(col)
source.close()
for idx in [0,1]:
 col,objs=climb_meshes(idx)
 if objs:cache.dump(16+idx,objs)
cache.save()
