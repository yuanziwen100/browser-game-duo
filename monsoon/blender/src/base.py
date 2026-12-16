import bpy,os
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
origin=next((root/'inputs'/'base').glob('**/human_base_meshes_bundle.blend'),root/'inputs'/'base'/'human_base_meshes_bundle.blend')
for directory in ('build','qa','views'):(root/directory).mkdir(exist_ok=True)
if __name__=='__main__':
 with bpy.data.libraries.load(str(origin),link=False) as (src,dst):
  print("COLLS",src.collections)
  dst.objects=[x for x in src.objects if 'head' in x.lower() or 'eye' in x.lower()]
 for o in dst.objects:
  if o.type=='MESH':print('OBJ',o.name,len(o.data.vertices),tuple(round(k,4) for k in o.dimensions),tuple(round(k,3) for k in o.location),[m.type for m in o.modifiers])
