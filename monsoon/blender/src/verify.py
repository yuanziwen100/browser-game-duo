"""Reopen saved portable character file, compare Blender topology with the shipped meshes."""
from pathlib import Path
import sys,json,os,hashlib,struct,gzip,math
sys.path.insert(0,str(Path(__file__).parent))
from base import *
filename=Path(os.getenv('VERIFY_FILE',str(root/'build'/'people.blend'))).resolve()
bpy.ops.wm.open_mainfile(filepath=str(filename))
s=bpy.context.scene
bpy.context.view_layer.update()
data=gzip.decompress((root/'build'/'people.bin.gz').read_bytes())
n,=struct.unpack_from('<I',data);db=json.loads(data[4:n+4])
assert set(db['actors'])==set(map(str,[0,1,2,3,8,9,10,11,16,17]))
def game_parts(index):
 return {(bone,part):db['records'][ref][2]//3 for bone,part,ref in db['actors'][str(index)]}
references=[(x.name,x.packed_file.size) for x in bpy.data.images if x.source=='FILE']
assert references and all(x[1]>0 for x in references)
for img in bpy.data.images:
 if img.source=='FILE':
  assert img.filepath.startswith('//textures/')
  assert all(p.filepath==img.filepath for p in img.packed_files)
  assert img.size[0]>0 and img.size[1]>0
assert bpy.data.objects['无缝背景'].hide_get()
assert not list(bpy.data.libraries)
skeletons=[o for o in bpy.data.objects if o.type=='ARMATURE']
assert len(skeletons)==4
result=[]
for k in range(4):
 arm=next(o for o in skeletons if o.name.startswith('角色 0%d'%(k+1)))
 objs=arm.children
 assert len(arm.pose.bones)==16
 assert len(objs)==len(game_parts(k)),(len(objs),len(game_parts(k)))
 table={}
 for obj in objs:
  assert obj.type=='MESH' and obj.modifiers[-1].type=='ARMATURE'
  assert obj.modifiers[-1].object==arm and obj.vertex_groups.get(obj['bone'])
  geom=obj.data
  assert geom.color_attributes.get('Tint')
  assert all(abs(sum(j.weight for j in v.groups)-1)<1e-4 for v in geom.vertices)
  geom.calc_loop_triangles()
  table[obj['bone'],obj['source']]=len(geom.loop_triangles)
  if obj['source']=='Sculpt':
   assert all(abs(a.value)<1e-5 for a in geom.shape_keys.key_blocks[1:])
   assert len(geom.vertices)>9900
   assert not any(n.type=='TEX_IMAGE' for n in geom.materials[0].node_tree.nodes)
 assert table==game_parts(k)
 deps=bpy.context.evaluated_depsgraph_get()
 lo=91;hi=-30
 for o in objs:
  evalobj=o.evaluated_get(deps)
  for v in evalobj.data.vertices:
   x,y,z=evalobj.matrix_world@v.co
   assert math.isfinite(x+y+z)
   lo=min(lo,z);hi=max(hi,z)
 assert -.01<lo<.01 and 1.65<hi<2.06,(lo,hi)
 result.append(dict(name=arm.name,sections=len(table),triangles=sum(table.values()),distanceFaces=sum(game_parts(8+k).values()),feet=round(lo,6),height=round(hi,4)))
for k,name in enumerate(['掌撑 · 箱沿','握持 · 梯档']):
 col=bpy.data.collections[name];table={}
 for o in col.objects:
  o.data.calc_loop_triangles();table[o['bone'],o['source']]=len(o.data.loop_triangles)
 assert table==game_parts(16+k)
 result.append(dict(name=name,sections=len(table),triangles=sum(table.values())))
report=dict(file=filename.name,sha256=hashlib.sha256(filename.read_bytes()).hexdigest(),blender=bpy.app.version_string,embedded=references,models=result)
(root/'qa'/'verified.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print('SAVED and verified',result)
if os.getenv('RENDER'):
 s.cycles.samples=int(os.getenv('SPP','35'))
 s.render.filepath=str(root/'views'/'lineup.png');s.render.image_settings.file_format='PNG'
 bpy.ops.render.render(write_still=True)
