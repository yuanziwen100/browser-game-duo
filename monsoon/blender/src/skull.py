"""Anatomical foundation: Blender Studio Human Base Meshes, realistic animation topology.
All variant shapes, expressions and colour layers are authored in local space here.
Local coordinate calculations are in millimetres. Real units in meshes are metres.
No pictures or frontal facial UV projection are used."""
from builder import *
from base import origin

class Source:
 def __init__(self):
  with bpy.data.libraries.load(str(origin),link=False) as (f,g):
   g.objects=['GEO-head_animation_realistic']
  self.obj=g.objects[0];bpy.context.collection.objects.link(self.obj)
  self.cache={}
  self.obj.hide_render=True
 def close(self):
  bpy.data.objects.remove(self.obj,do_unlink=True)
 def load(self,level):
  if level in self.cache:return self.cache[level]
  o=self.obj;m=o.modifiers[0]
  m.levels=min(level,m.total_levels)
  bpy.context.view_layer.update()
  obj=o.evaluated_get(bpy.context.evaluated_depsgraph_get());geo=obj.to_mesh()
  verts=[tuple(p*900 for p in v.co) for v in geo.vertices]
  faces=[tuple(f.vertices) for f in geo.polygons]
  print('Source L',level,m.levels,m.total_levels,len(verts),len(faces))
  obj.to_mesh_clear()
  self.cache[level]=verts,faces;return verts,faces

def reshape(x,y,z,k):
 # Vary the bone structure rather than scaling the full head. Protect eyelid
 # contact locally and preserve the concentric loops around the mouth.
 X=abs(x);s=-1 if x<0 else 1
 face=ease(25,72,z)
 jaw=(1-ease(23,86,y))
 lateral=ease(8,55,X)
 xb=(5.4,-2.8,6.8,1.5)[k]*G(y-37,37)*lateral
 xb+=(3.2,-1.8,2.6,1.4)[k]*G(y-89,21)*lateral
 xb+=(-.1,.83,.7,1.45)[k]*G(y-153,41)*lateral
 x+=s*xb
 # Main cheek masses and hollows.
 z+=face*((3.1,1.4,3.8,1.7)[k]*G(X-40,19)*G(y-93,17)
  -(1.1,3.2,.3,2.1)[k]*G(X-46,20)*G(y-56,22)
  +(.8,2.6,1.2,3.6)[k]*G(X-43,15)*G(y-32,18))
 # Inner brow contracted, outer brow raised. A slight left/right asymmetry
 # breaks the neutral expression and changes the upper lid silhouette.
 oy=y-121.25;ox=X-32.3
 brow=G(oy-17,11)*G(ox,22)*face
 z+=brow*(2.1,2.55,2.91,3.61)[k]
 y+=brow*((X-35)*.196-1.34+(.31,1.58,.6,1.14)[k]*s)
 lid=G(oy,10.3)*G(ox,15.5)*ease(72,85,z)
 # Thicken the upper lid and fold it down over the globe.
 if -14<oy<21 and abs(ox)<24 and z>72:
  dy=-(1.07,.614,1.63,1.03)[k]*ease(0,3.2,oy)+.77*ease(0,-3.1,oy)
  y+=dy*lid
  z+=.64*lid
  z-=.39*G(y-128.6,1.1)*lid
 y+=lid*(.13-(.072,.096,.098,.087)[k]*oy+.038*ox)
 # Pinch the glabella and give each tip, columella and alar rim their
 # own silhouette. Preserve depth inside the nostril.
 n=G(y-79,15)*G(X,20)*ease(83,108,z)
 x+=s*n*(1.84,1.35,2.67,1.8)[k]*ease(0,13,X)
 z+=n*((-2.7,1.77,-3.85,1.55)[k]+1.8*G(X-14,5))
 z+=G(X,9)*G(y-109,21)*face*(-2.3,-.5,-3,-1.1)[k]
 z+=G(y-137,13)*face*(1.35*G(X-6,3)-.46*G(X,2))
 # Lip compression and downturn at mouth corners, and layered chin.
 lip=G(y-48,11)*G(X,30)*face
 y+=lip*(-.044*(y-49)-3.04*G(X-22,7)+.52*s)
 z+=lip*(.68,1.1,-.14,.5)[k]
 z+=G(X,21)*G(y-17,11)*face*(1.81,2.33,-.9,1.9)[k]
 y-=G(X,32)*G(y-12,19)*face*(1.7,3.8,1.6,2.2)[k]
 # Furrows under the eye and around the cheek on the two older men.
 age=(.26,.73,.32,1.0)[k]
 furrow=G(X-35,14)*G(y-109-.009*ox**2,1.65)
 furrow+=.94*G(X-(16+(80-y)*.28),2.7)*G(y-63,17)
 z-=age*1.08*furrow*face
 z-=age*G(X,44)*face*sum(.57*G(y-149-j*6-.0025*X**2,1.6) for j in range(3))
 y-=age*G(X-27,17)*G(oy+10,8)*face*1.3
 # Neck disappears inside collar and narrows towards neckline.
 neck=(1-ease(-16,24,y))*(1-ease(66,89,z))
 x*=1-.123*neck;z-=neck*3.5
 # Less tapered jaw, more asymmetric cheek mass in the mature faces.
 x+=s*lateral*G(y-31,23)*(2.1,.41,2.39,2.43)[k]
 z+=G(X,26)*G(y-15,14)*face*(1.72,.43,2.4,.14)[k]
 if k in [1,3]:
  z-=face*G(X-44,13)*G(y-107-.011*ox**2,2.1)*1.43
  z+=face*G(X-34,14)*G(y-110,2.3)*1.4
  z-=face*G(X-31,22)*G(y-65+.87*(X-23),3.4)*1.47
  y-=face*G(X-34,19)*G(y-66,22)*1.57
 # Compress the top lip into a shallow cupid's bow. The jaw and the
 # philtrum move independently, giving each face its own resting pose.
 z+=face*(G(y-54,4.12)*G(X,7)*(1-.69*G(X,2.17))-.76*G(y-62,6)*G(X,2.83))
 z-=face*G(X-24,4.8)*G(y-46,6)*1.303
 y+=face*G(X,23)*G(y-46,12)*(.46-1.41*G(X-19,6)-.087*(y-46))
 z-=face*G(X,16)*G(y-39,5)*.597
 x+=face*G(X,22)*G(y-46,9)*s*ease(0,16,X)*(.8,1.57,.84,2.21)[k]
 # Small asymmetries of bone, nose and mouth.
 x+=face*(G(y-85,18)*G(X,18)*(.53,1.41,-.81,1)[k]+G(y-39,19)*G(X,32)*(-.83,.42,.91,-1.01)[k])
 y+=face*(.32*s*G(y-79,23)*G(X-36,19)+.49*s*G(y-129,19)*G(X-38,16))
 z+=face*(.76*G(X,6.9)*G(y-88,13)+.89*G(X-34,15)*G(y-99,9)-.85*G(X-19,9)*G(y-95,18))
 z-=face*G(y-120,8)*G(X-48,8)*.74
 z+=face*G(X-36,11)*G(y-104+.138*(x*s-32),5)*(1.06,.64,.95,.55)[k]
 z-=face*G(X-35,17)*G(y-101+.132*(x*s-32),1.77)*(.48,.98,.47,1.639)[k]
 z-=face*G(X-26,14)*G(y-58+1.38*(X-24),2.08)*(.83,1.51,.31,1.57)[k]
 return x,y,z

def pigment(x,y,z,k):
 X=abs(x)
 face=ease(22,77,z)
 ear=ease(71,85,X)*G(y-94,39)
 rim=(1-ease(45,82,z))*G(y-99,28)*ease(42,79,X)
 orb=G(X-32,21)*G(y-120,9)*face
 brow=G(X-31,22)*G(y-136,6)*face
 lips=G(X,23)*G(y-48,7)*ease(87,99,z)
 cheek=G(X-42,22)*G(y-87,17)*face
 fold=G(y-49,1.9)*G(X,25)*face
 nose=G(y-76,5)*G(X,19)*ease(80,105,z)*(1-ease(106,115,z))
 shade=(1-.39*orb-.24*brow-.26*ear-.19*rim-.63*fold-.54*nose)
 shade*=1-.33*G(X-32,23)*G(y-123,9)*face
 shade*=1-.38*G(X-31,14)*G(y-125.41-.69*G(X-35,4),1.74)*face
 shade*=1-.32*G(y-77,3.1)*G(X-12,5.6)*face
 shade*=1-.2*G(y-33,3.3)*G(X,17)*face
 shade*=.64+.36*ease(-11,45,y)
 shadow=(1-ease(51,85,y))*ease(13,68,z)*(1-G(X,22)*G(y-48,9))
 shade*=1-shadow*(.36,.26,.33,.59)[k]
 shade*=1-.19*G(X-43,18)*G(y-58,14)
 shade*=1-.34*G(X,26)*G(y-59,5)*face
 shade*=1-.53*G(X-47,19)*(1-ease(14,45,y))*face if k==3 else 1.
 shade*=1-.21*G(X-34,13)*G(y-111,3.9)*face
 shade*=1-.41*G(X-32,17)*G(y-124.5,2.4)*face
 shade*=1-(.19,.27,.22,.36)[k]*G(X-27,9)*G(y-54+1.25*(X-25),12)*face
 shade*=1-.38*G(y-50,1.8)*G(X,24)*face
 if k in (1,3):
  shade*=1-.74*G(X-14,13)*G(y-58+max(0,X-15)*.59,5.6)*face
  shade*=1-.39*G(X,13)*G(y-23,11)*face
 if k==3:
  shade*=1-.41*(1-ease(38,69,y))*ease(0,36,X)
  shade*=1-.184*G(y-107-.011*(X-32)**2,1.8)*face*G(X-41,15)
  shade*=1-.18*face*G(X,48)*sum(G(y-148-j*6-.0025*X**2,1.2) for j in range(3))
 age=[.32,.65,.42,1][k]
 shade*=1-.096*age*G(X-(16+(80-y)*.29),2.1)*G(y-63,18)
 # Fine under-eye folds, nasolabial channels and the shadow of the upper lash line.
 shade*=1-.245*G(X-32,17)*G(y-121.96-.079*(X-32),1.25)*face
 shade*=1-(.23+.26*age)*G(X-35,16)*G(y-102+.132*(X-32),1.92)*face
 shade*=1-.284*G(X-26,13)*G(y-58+1.38*(X-24),2.511)*face*age
 shade*=1-.368*G(X-24,5)*G(y-44,3)*face
 shade*=1-.25*G(X,20)*G(y-34.5,2.37)*face
 shade*=1-.27*G(X-12,8)*G(y-76,3.58)*face
 shade*=1-.224*G(X-4,2.87)*G(y-143,8)*face*age
 shade*=1-.194*G(X-33,18)*G(y-134,5.17)*face
 if k==3:
  shade*=1-.45*G(X-23,21)*(1-ease(17,46,y))*ease(12,45,z)
  shade*=1-.38*G(X-45,18)*(1-ease(29,79,y))*ease(6,39,z)
 # Wind, tiny scars and patchy pigmentation. Variation is attached to the shape.
 wave=.84*sin(.217*x+.405*z+.062*y)+.74*sin(.489*y-.367*z)+.85*cos(.463*x-.186*y+.37*z)
 pores=cos(x*2.1-y*.751+z*.436)*sin(1.293*y-z*.58)
 age_mark=G(x-(-33,33,-29,38)[k],19)*G(y-87,23)*face
 shade*=1+.028*wave+.033*pores-.209*age_mark*max(0.,wave-.5)
 shade*=1-.28*G(x+(49,-43,51,-46)[k],10)*G(y-78-.51*x*(-1 if k in [0,2] else 1),8)*face*max(.25,1+wave*.74)
 shade*=1-.133*max(0,1.05*wave-.6)*face*G(X-52,23)*G(y-86,53)
 if k in (0,2):shade*=1-.34*G(x-(-36 if k==0 else 37),27)*G(y-86+x*.56,7.3)*face*(.77+.31*wave+.15*pores)
 if k==1:shade*=1-.28*G(x+25-.521*(y-114),1.23)*G(y-114,18)*face
 if k==3:shade*=1-.234*G(x-37+.347*(y-122),.921)*G(y-122,28)*face
 # The darkest tones sit behind the stubble, not on the cheeks.
 shade*=1+.029*sin(1.63*x-1.45*y+z)*cos(2.55*z-y)
 warm=cheek+.73*ear+.34*nose
 base=[(.417,.163,.084),(.36,.139,.067),(.434,.194,.093),(.317,.13,.068)][k]
 return tuple(b*shade*k0 for b,k0 in zip(base,(1+.044*warm-.07*lips,1-.101*warm-.473*lips-.059*shadow,1-.072*warm-.221*lips+.116*shadow)))

def character(a,source,detail=1):
 a.part='Sculpt'
 verts,faces=source.load(0 if a.lite else detail)
 keep=[f for f in faces if min(verts[i][2] for i in f)>103.]
 ids=sorted({i for f in keep for i in f})
 indices={v:i for i,v in enumerate(ids)}
 shape=[];uv=[];rgb=[]
 for i in ids:
  x,d,z=verts[i];x,y,z=reshape(x,z-157.58,-d-27.9,a.kind)
  if y<6:
   # Continue the anatomical neck down into the shirt. A raised larynx
   # and the two oblique tendons survive head turns without a collar seam.
   t=ease(5,-46,y);fr=ease(-61,7,z)
   ridge=G(abs(x)-30-.43*(y+25),6.4)*G(y+25,27)
   x*=1+.13*t
   z=z*(1-.052*t)+2.5*t
   z+=fr*ease(6,-11,y)*(3.8*G(x,11)*G(y+16,8)+4.6*ridge+9.18*t)
   y-=36*ease(-21,-51,y)
  shape.append((x*.001,y*.001,z*.001))
  uv.append((.5+math.atan2(x,z)/tau,sat(.196+y*.00318)))
  rgb.append(pigment(x,y,z,a.kind))
 a.mesh('head','epidermis',shape,[[indices[i] for i in f] for f in keep],uv,True,rgb=rgb)
 a.part='Eyes'
 for sign in [-1,1]:
  x=.0323*sign
  a.oval('head','ivory',(x,.12011,.07594),(.01225,.01203,.01224),10 if a.lite else 24,8 if a.lite else 16)
  a.oval('head','iris',(x*.976,.1199,.08643),(.00581,.00583,.00204),10 if a.lite else 22,5 if a.lite else 9)
  if not a.lite:
   a.oval('head','pupil',(x*.976,.11994,.08807),(.00278,.00274,.00069),16,7)
   a.oval('head','glint',(x*.976-.00158,.12115,.08887),(.00044,.00039,.00024),8,5)
