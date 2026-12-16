from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).parent))
from rigging import *
from stills import *
from occlusion import bake

def cyclo(scene):
 # A continuous photo sweep, with no horizon behind the faces.
 rig=bpy.data.collections.new('摄影棚');scene.collection.children.link(rig)
 profile=[(-24,0),(1.94,0)]
 for i in range(1,23):
  a=pi/2*i/22;profile.append((1.94+1.34*sin(a),1.34*(1-cos(a))))
 profile.append((3.28,10))
 v=[(x,y,z) for y,z in profile for x in (-22,22)]
 g=bpy.data.meshes.new('无缝背景')
 g.from_pydata(v,[],[(i,i+1,i+3,i+2) for i in range(0,len(v)-2,2)])
 for f in g.polygons:f.use_smooth=True
 o=bpy.data.objects.new(g.name,g);rig.objects.link(o)
 m=bpy.data.materials.new('蓝灰背景');m.use_nodes=True
 p=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
 p.inputs['Base Color'].default_value=(.038,.063,.068,1);p.inputs['Roughness'].default_value=.76
 m.diffuse_color=(.064,.09,.09,1);g.materials.append(m)
 def area(name,xyz,target,color,energy,size,sy=None):
  l=bpy.data.lights.new(name,'AREA')
  light=bpy.data.objects.new(name,l);rig.objects.link(light);light.location=xyz
  l.color=color;l.energy=energy;l.shape='RECTANGLE' if sy else 'DISK';l.size=size
  if sy:l.size_y=sy
  light.rotation_euler=(Vector(target)-light.location).to_track_quat('-Z','Y').to_euler()
 area('暖主光',(-2.87,-3.55,3.86),(0,0,1.2),(1,.83,.692),462,2.78)
 area('冷侧光',(2.8,-2.27,2.13),(0,0,1.2),(.65,.853,1),148,2.29)
 area('雨夜轮廓',(-.64,1.74,3.52),(0,-.28,1.23),(.572,.91,1),517,4.66,1.1)
 area('灯火',(2.86,.93,1.69),(.71,-.15,1.04),(1,.46,.187),121,1.24,2.74)
 area('眼神光',(0,-2.1,1.73),(0,0,1.5),(1,.94,.763),24,1.96,.236)
 scene.world.use_nodes=True
 bg=next(n for n in scene.world.node_tree.nodes if n.type=='BACKGROUND')
 bg.inputs['Color'].default_value=(.136,.216,.251,1);bg.inputs['Strength'].default_value=.278
 scene.cycles.samples=24;scene.cycles.max_bounces=4;scene.cycles.use_denoising=True
 scene.cycles.use_adaptive_sampling=True;scene.cycles.adaptive_threshold=.036
 scene.view_settings.view_transform='AgX'
 scene.view_settings.look='AgX - Medium High Contrast'
 scene.camera.name='相机 · 四人全身'
 scene.camera.data.lens=76;scene.camera.data.clip_end=160
 scene.render.resolution_x=2200;scene.render.resolution_y=1298
 aim(scene,(0,0,.956),yaw=0,elev=3.61,d=7.961)
 # Leave the authoring viewport clean, centred and free to orbit.
 for screen in bpy.data.screens:
  for area in screen.areas:
   if area.type!='VIEW_3D':continue
   space=area.spaces.active
   space.overlay.show_overlays=False
   space.shading.type='SOLID';space.shading.light='STUDIO';space.shading.color_type='SINGLE'
   space.shading.studio_light='paint.sl';space.shading.single_color=(.584,.54,.49)
   space.shading.show_cavity=True;space.shading.cavity_type='BOTH'
   space.shading.show_shadows=True
   v=space.region_3d
   v.view_perspective='ORTHO';v.view_distance=3.204
   v.view_location=(0,0,.949);v.view_rotation=Euler((math.radians(86),0,0)).to_quaternion()
 return rig

def notes():
 txt=bpy.data.texts.new('关于人物工程.txt')
 txt.write('''雨幕行动  /  湄岚河口
角色雕塑与衣装    01 丛林斥候    02 河岸巡卫    03 仓库卫士    04 洛昆

默认以纯色展示轮廓。切换到渲染预览或按 F12 可查看材质和布光。
每个角色可单独显示。进入姿态模式可转动关节。头部 Sculpt 对象可调闭眼和收眉。
掌撑与握持是第一人称双手的两组姿态，在大纲视图中打开对应集合后可查看。
贴图已打包。面部的底色和暗部附着在顶点，移除材质仍有完整五官。
角色均为虚构成年人。
头部起点为 Blender Studio / Human Base Meshes v1.4.1 / GEO-head_animation_realistic。
https://download.blender.org/demo/asset-bundles/human-base-meshes/
本工程重新塑造脸型和表情，并建模衣物、四肢、毛发、眼睛、第一人称手套。
''')

if __name__=='__main__':
 clear();scene=studio(clay=False);scene.name='雨幕行动 · 角色棚'
 source=Source();draft=os.environ.get('AO')=='draft'
 for j in range(4):
  col,objs=actor(j,source,False,True)
  if os.getenv('AO','1')!='0':bake(objs,draft)
  sk=bone_rig(j,col,objs)
 source.close()
 for i in range(2):hand_exhibit(i)
 cyclo(scene);notes()
 bpy.context.view_layer.objects.active=None
 bpy.context.preferences.filepaths.save_version=0
 bpy.data.orphans_purge(do_recursive=True)
 bpy.context.view_layer.update()
 for im in bpy.data.images:
  if im.type=='IMAGE' and im.source=='FILE':
   if not im.packed_file:im.pack()
   im.filepath='//textures/'+Path(im.filepath).name
   for packed in im.packed_files:packed.filepath=im.filepath
 for s in bpy.data.screens:
  for a in s.areas:
   for slot in a.spaces:
    if slot.type=='FILE_BROWSER' and slot.params:slot.params.directory=b'//'+(b'_'*160);slot.params.directory=b'//'
 bpy.data.objects['无缝背景'].hide_set(True)
 scene.render.filepath='//人物预览.png'
 file=root/'build'/('draft.blend' if draft else 'people.blend')
 bpy.ops.wm.save_as_mainfile(filepath=str(file),relative_remap=False,compress=True)
 print('SAVED',file,flush=True)
 if os.environ.get('TESTSHOT'):
  scene.render.resolution_percentage=62;scene.cycles.samples=6
  shot(scene,'lineup.jpg.png')
