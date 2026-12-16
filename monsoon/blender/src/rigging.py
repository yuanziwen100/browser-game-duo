"""Editable game characters. Object origins and bone names match the game."""
from model import *
from facial import add_controls

def to_bl(p):return Vector(pt(p))
def bone_rig(k,collection,parts):
 code='0%d'%(k+1)
 name='角色 '+code+' · '+NAMES[k]
 skeleton=bpy.data.armatures.new(name)
 sk=bpy.data.objects.new(name,skeleton);collection.objects.link(sk)
 bpy.context.view_layer.objects.active=sk;sk.select_set(True)
 bpy.ops.object.mode_set(mode='EDIT')
 sk.show_in_front=False;skeleton.display_type='STICK'
 joints=skeleton.edit_bones
 base={key:to_bl(v) for key,v in BASE.items()}
 def bone(key,tail,parent=None):
  b=joints.new(key);b.head=base[key];b.tail=base[tail] if isinstance(tail,str) else Vector(tail)
  if parent:b.parent=joints[parent]
  b.use_connect=bool(parent and (b.head-b.parent.tail).length<1e-6)
  b.head_radius=.022;b.tail_radius=.017
  return b
 bone('basis',(0,.186,0)).use_deform=False
 bone('pelvis','chest','basis')
 bone('chest','head','pelvis')
 bone('head',(0,-.052,1.754),'chest')
 for side in (-1,1):
  i=str(side)
  base['grip'+i]=base['lower'+i]+Vector((0,0,-.289))
  bone('thigh'+i,'shin'+i,'pelvis')
  bone('shin'+i,'foot'+i,'thigh'+i)
  bone('foot'+i,base['foot'+i]+Vector((0,-.169,-.028)),'shin'+i)
  bone('upper'+i,'lower'+i,'chest')
  bone('lower'+i,'grip'+i,'upper'+i)
  bone('grip'+i,base['grip'+i]+Vector((0,0,-.115)),'lower'+i)
 bpy.ops.object.mode_set(mode='OBJECT')
 # These glove meshes are built in the same closed pose used while walking.
 # Rotate their measured wrist centres onto the hand's hanging rest position.
 for o in parts:
  key=o['bone'];piece=o['source']
  o.parent=sk
  if key.startswith('grip'):
   side=1 if key=='grip1' else -1
   v=to_bl((.039,-.018,-.039) if side>0 else (-.043,-.019,-.036))
   orient=v.rotation_difference(Vector((0,0,1)))
   q=Quaternion((0,0,1),side*.42)@orient
   o.location=base[key]-q@v;o.rotation_mode='QUATERNION';o.rotation_quaternion=q
  group=o.vertex_groups.new(name=key);group.add(list(range(len(o.data.vertices))),1.,'REPLACE')
  if piece=='Sculpt':
   collar=o.vertex_groups.new(name='chest')
   for v in o.data.vertices:
    if v.co.z>=.013:continue
    neck=ease(-.039,.013,v.co.z)
    group.add([v.index],neck,'REPLACE')
    collar.add([v.index],1-neck,'REPLACE')
  add_controls(o)
  mod=o.modifiers.new('关节 · '+key,'ARMATURE');mod.object=sk
  mod.use_deform_preserve_volume=True
 sk.select_set(False)
 def orient(name,x=0,y=0,z=0):
  b=sk.pose.bones[name];basis=b.bone.matrix_local.to_quaternion()
  b.rotation_mode='QUATERNION'
  b.rotation_quaternion=basis.inverted()@Euler((x,y,z),'XYZ').to_quaternion()@basis
 # Small changes of angle and weight distribution across the line.
 lead=[1,-1,1,-1][k]
 orient('chest',.041,lead*.01,-lead*.051)
 orient('head',[-.021,.022,.033,-.037][k],lead*.027,[.101,-.114,.073,-.096][k])
 for side in (-1,1):
  i=str(side);step=side*lead
  orient('upper'+i,.121+.084*step,-side*(.254-.024*step),-.041*side)
  orient('lower'+i,-.344-.102*step,.091*side,side*.131)
  orient('grip'+i,.06,.016*side,.081*side)
  orient('thigh'+i,-.091-step*.129,-.103*side,0)
  orient('shin'+i,.191)
  orient('foot'+i,-.100+step*.129,.103*side,side*.167)
 sk.location=((k-1.5)*.851,[.041,-.039,.024,-.027][k],0)
 sk.rotation_euler.z=(.061,.172,-.112,-.078)[k]
 sk.scale=((1.,.971,1.034,1.051)[k],)*3
 bpy.context.view_layer.update()
 # Ground the soles by measuring the fully posed vertices, not the bind pose.
 zs=[]
 for obj in parts:
  if obj['bone'].startswith('foot'):
   pose=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
   zs.extend((pose.matrix_world@v.co).z for v in pose.data.vertices)
 sk.location.z-=min(zs)
 sk['角色']=NAMES[k];sk['说明']='在姿态模式可转动关节，头部 Sculpt 对象包含闭眼和收眉形态。'
 return sk

def hand_exhibit(index):
 col,parts=climb_meshes(index,True)
 for obj in parts:
  bone=obj['bone'];side=-1 if '-' in bone else 1
  obj.location=to_bl((side*.192,1.208,-2.0-index*.89))
  if bone.startswith('arm'):obj.location+=to_bl((0,.044,.105))
 col.hide_render=True;col.hide_viewport=True
 return col,parts
