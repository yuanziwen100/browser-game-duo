from model import *
import hashlib,struct
class Cache:
 def __init__(self):
  self.keys=list(MATERIALS.keys())
  self.store={'materials':self.keys,'units':40000,'records':{},'actors':{}}
  self.stream=bytearray()
 def dump(self,actor,objects,lite=False):
  out=[]
  for ob in objects:
   g=ob.data
   if ob['source']=='Sculpt' and lite:
    mod=ob.modifiers.new('Distant relief',type='DECIMATE')
    mod.ratio=.411
    ob2=ob.evaluated_get(bpy.context.evaluated_depsgraph_get());g=ob2.to_mesh()
   g.calc_loop_triangles()
   tint=g.color_attributes.get('Tint').data
   keys=[self.keys.index(x.name) for x in g.materials]
   vb=bytearray();idx=[];indices={}
   uv=g.uv_layers.active.data
   normal=lambda f:max(-127,min(127,round(f*127)))
   pack=struct.Struct('<hhhbbbBHHBBB').pack
   for tri in g.loop_triangles:
    mat=keys[tri.material_index]
    for loop in tri.loops:
     i=g.loops[loop].vertex_index
     source=(i,mat,0 if tri.use_smooth else tri.polygon_index+1)
     k=indices.get(source)
     if k is None:
      v=g.vertices[i];p=local(v.co);n=local(v.normal if tri.use_smooth else tri.normal)
      u,t=uv[loop].uv
      k=indices[source]=len(indices)
      rgb=tint[i].color[:3]
      vb.extend(pack(*(round(f*40000) for f in p),*(normal(f) for f in n),mat,round(sat(u)*65535),round(sat(t)*65535),*(min(255,round(sqrt(max(0,c))*157)) for c in rgb)))
     idx.append(k)
   assert len(indices)<65536
   raw=vb+struct.pack('<%dH'%len(idx),*idx)
   digest=hashlib.blake2s(raw,digest_size=8).hexdigest()
   if digest not in self.store['records']:
    self.store['records'][digest]=[len(self.stream),len(indices),len(idx)]
    self.stream+=raw
   out.append([ob['bone'],ob['source'],digest])
   if ob['source']=='Sculpt' and lite:
    ob2.to_mesh_clear();ob.modifiers.remove(mod)
  self.store['actors'][str(actor)]=out
 def save(self):
  path=root/'build'/'people.bin.gz'
  header=json.dumps(self.store,ensure_ascii=False,separators=(',',':')).encode('utf-8')
  raw=struct.pack('<I',len(header))+header+self.stream
  path.write_bytes(gzip.compress(raw,compresslevel=7,mtime=0))
  print("exported",len(self.store['records']),len(raw),path.stat().st_size)
