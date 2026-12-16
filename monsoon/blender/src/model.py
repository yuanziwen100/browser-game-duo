from builder import *
from skull import character,Source
from groom import groom
from tailoring import finish
import importlib.util,struct,gzip
from functools import lru_cache
from mathutils import Color
from mathutils.bvhtree import BVHTree
sys.path.append(str(root/'pieces'))
NAMES=['丛林斥候','河岸巡卫','仓库卫士','洛昆']
BASE={'basis':(0,0,0),'pelvis':(0,.923,0),'chest':(0,.984,0),'head':(0,1.503,.052),'arms':(0,1.388,.034)}
for i in [-1,1]:
 BASE.update({'upper%d'%i:(.197*i,1.362,.022),'lower%d'%i:(.197*i,1.06,.022),'thigh%d'%i:(.099*i,.909,0),'shin%d'%i:(.099*i,.483,0),'foot%d'%i:(.099*i,.077,0),'grip%d'%i:(.197*i,.763,.024)})
MATERIALS=json.load(open(root/'materials.json'))
def color(key):
 name,c,power=MATERIALS[key]
 c=int(c,16)
 lin=Color(((c//65536)/255,(c//256%256)/255,(c%256)/255)).from_srgb_to_scene_linear()
 return tuple(float(a)*power for a in lin)
@lru_cache(None)
def material(key):
 m=bpy.data.materials.new(key)
 col=color(key);m.diffuse_color=(*col,1)
 m.use_nodes=True;tree=m.node_tree;nodes=tree.nodes;link=tree.links.new
 bsdf=next(n for n in nodes if n.type=='BSDF_PRINCIPLED')
 bsdf.location=(420,160)
 next(n for n in nodes if n.type=='OUTPUT_MATERIAL').location=(760,150)
 attr=nodes.new('ShaderNodeVertexColor');attr.layer_name='Tint';attr.location=(-230,50)
 mult=nodes.new('ShaderNodeMixRGB');mult.blend_type='MULTIPLY';mult.inputs[0].default_value=1
 mult.inputs[1].default_value=(*col,1);mult.location=(160,140);link(attr.outputs[0],mult.inputs[2])
 link(mult.outputs[0],bsdf.inputs['Base Color'])
 bsdf.inputs['Roughness'].default_value=.271 if key in ['pupil','iris','glint','ivory'] else (.51 if key in ['iron','gold','metal','epidermis','skin','elbow','ear','neck'] else .751)
 if key in ['iron','gold','metal']:bsdf.inputs['Metallic'].default_value=.44
 tex=MATERIALS[key][0]
 if tex:
  file=root.parent/'art'/(tex+'.webp')
  image=bpy.data.images.load(str(file),check_existing=True)
  if not image.packed_file:image.pack()
  sampler=nodes.new('ShaderNodeTexImage');sampler.image=image;sampler.location=(-620,410)
  colored=nodes.new('ShaderNodeMixRGB');colored.blend_type='MULTIPLY';colored.inputs[0].default_value=1
  colored.inputs[2].default_value=(*col,1);colored.location=(-182,396)
  link(sampler.outputs['Color'],colored.inputs[1]);link(colored.outputs[0],mult.inputs[1])
 if key in ['epidermis','elbow','skin','neck','ear','glove','sleeves','boot','pants','shirt']:
  n=nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=257;n.inputs['Detail'].default_value=3;n.location=(-630,-194)
  b=nodes.new('ShaderNodeBump');b.inputs['Strength'].default_value=.21;b.inputs['Distance'].default_value=.00024;b.location=(109,-183);link(n.outputs['Fac'],b.inputs['Height']);link(b.outputs[0],bsdf.inputs['Normal'])
 if key in ['dhair','hair','ash']:
  bsdf.inputs['Roughness'].default_value=.475
  bsdf.inputs['Specular IOR Level'].default_value=.126
  strand=nodes.new('ShaderNodeTexNoise');strand.location=(-361,-360)
  strand.inputs['Scale'].default_value=148.;strand.inputs['Detail'].default_value=3.
  bump=nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.74;bump.inputs['Distance'].default_value=.00044;bump.location=(80,-132)
  link(strand.outputs['Fac'],bump.inputs['Height']);link(bump.outputs['Normal'],bsdf.inputs['Normal'])
 if key=='epidermis':
  bsdf.inputs['Subsurface Weight'].default_value=.028
  bsdf.inputs['Specular IOR Level'].default_value=.268
  bsdf.inputs['Subsurface Scale'].default_value=.0019
 return m
def feature_path(a):
 allfiles=sorted((root/'pieces').glob('*.py'))
 include=os.environ.get('PIECES','').split(',')
 for file in allfiles:
  if file.stem.startswith('_') or (include!=[''] and file.stem not in include):continue
  if file.stem in ('reach','sleevefp','climbhand','climbsleeve'):continue
  spec=importlib.util.spec_from_file_location(file.stem,file)
  m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
  a.part=file.stem;m.build(a)
def emit_mesh(entries,col,part,bone,kind,decorate=True):
 vs=[];fs=[];uvs=[];c=[];fmat=[];smooths=[];names=[]
 for mat,verts,faces,uv,smooth,ao,rgb in entries:
  off=len(vs);vs.extend([pt(v) for v in verts]);uvs.extend(uv)
  fs.extend([tuple(i+off for i in f) for f in faces]);smooths.extend([smooth]*len(faces))
  if mat not in names:names.append(mat)
  fmat.extend([names.index(mat)]*len(faces))
  c.extend([tuple(max(.0001,min(3.9,f*b)) for f in colr)+(1,) for colr,b in zip(rgb,ao)])
 label='%02d · %s · %s'%(kind+1,part,bone)
 g=bpy.data.meshes.new(label);g.from_pydata(vs,[],fs);g.update()
 if g.validate(verbose=False):print('REPAIRED',label,flush=True)
 assert len(g.polygons)==len(fs),(label,'face count',len(g.polygons),len(fs))
 surface=g.uv_layers.new(name='UVMap')
 tint=g.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='POINT')
 tint.data.foreach_set('color',[x for a in c for x in a])
 for key in names:
  assert key in MATERIALS,(key,part)
  if decorate:g.materials.append(material(key))
  else:
   m=bpy.data.materials.get(key) or bpy.data.materials.new(key);g.materials.append(m)
 for f,k,sm in zip(g.polygons,fmat,smooths):
  f.use_smooth=sm;f.material_index=k
  for loop in f.loop_indices:surface.data[loop].uv=uvs[g.loops[loop].vertex_index]
 if part not in ('Sculpt','Eyes'):
  bm=bmesh.new();bm.from_mesh(g)
  bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(g);bm.free()
 g.update();g.calc_loop_triangles()
 obj=bpy.data.objects.new(label,g);col.objects.link(obj)
 obj['bone']=bone;obj['source']=part;obj['variant']=kind;obj.location=pt(BASE.get(bone,(0,0,0)))
 return obj
def actor(kind,source,lite=False,decorate=True):
 col=bpy.data.collections.new(NAMES[kind]+(' · 远景' if lite else ' · 近景'));bpy.context.scene.collection.children.link(col)
 a=Builder(kind,lite)
 character(a,source);groom(a)
 feature_path(a)
 if ('vest','chest') in a.data:finish(a)
 objs=[]
 for (part,bone),entries in a.data.items():
  if bone not in BASE:raise ValueError(bone)
  objs.append(emit_mesh(entries,col,part,bone,kind,decorate))
 print(NAMES[kind],lite,'meshes',len(objs),'verts',sum(len(o.data.vertices) for o in objs),'tris',sum(len(o.data.loop_triangles) for o in objs),flush=True)
 return col,objs

def climb_meshes(index,decorate=False):
 col=bpy.data.collections.new(('掌撑 · 箱沿','握持 · 梯档')[index]);bpy.context.scene.collection.children.link(col)
 a=Builder(index,False)
 for name in ['climbhand','climbsleeve']:
  file=root/'pieces'/(name+'.py')
  if not file.exists():continue
  spec=importlib.util.spec_from_file_location(name,file)
  m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
  a.part=file.stem;m.build(a)
 objs=[emit_mesh(entries,col,part,bone,index,decorate) for (part,bone),entries in a.data.items()]
 return col,objs
