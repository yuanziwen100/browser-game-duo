import math,random,os,sys,bpy,bmesh,json
from math import sin,cos,pi,exp,sqrt,tau
from pathlib import Path
from mathutils import Vector,Matrix,Quaternion,Euler
from collections import defaultdict
from base import root
def sat(x):return max(0,min(1,x))
def ease(a,b,x):
 x=sat((x-a)/(b-a));return x*x*(3-2*x)
def G(x,s):return exp(-(x/s)**2)
def pt(v):return (v[0],-v[2],v[1])
def local(v):return Vector((v[0],v[2],-v[1]))
def safe(v,default):return v.normalized() if v.length_squared>1e-14 else Vector(default)
def profile(x,k):return math.copysign(math.pow(abs(x),k),x)
def corners(n,rows,cap):
 faces=[]
 for j in range(rows-1):
  for i in range(n):
   u=j*n+i;v=j*n+(i+1)%n
   faces.append((u,v,v+n,u+n))
 if cap:faces.extend((tuple(reversed(range(n))),tuple(range((rows-1)*n,rows*n))))
 return faces
class Builder:
 def __init__(self,kind,lite):
  self.kind,self.lite=kind,lite
  self.shirt=['sleeves','dpm','od','commander'][kind]
  self.trousers=['pants','cloth','camo','jungle'][kind]
  self.canvas=['twill','vest','cloth','vest'][kind]
  self.part='base';self.data=defaultdict(list)
 def mesh(self,bone,mat,verts,faces,uv=None,smooth=True,ao=None,rgb=None):
  label=(self.part,bone)
  if len(verts)<3 or not faces:raise ValueError(label)
  if uv is None:uv=[(.5,.5)]*len(verts)
  if ao is None:ao=[1.]*len(verts)
  if rgb is None:rgb=[(1,1,1)]*len(verts)
  assert len(verts)==len(uv)==len(ao)==len(rgb),(label,mat,len(verts),len(uv),len(ao),len(rgb))
  self.data[label].append((mat,list(verts),list(faces),list(uv),smooth,list(ao),list(rgb)))
 def loft(self,bone,mat,rows,n=16,roundness=1,wrinkle=0,cap=True):
  vertices=[];uv=[];ao=[]
  for j,row in enumerate(rows):
   x,y,z,rx,rz,*etc=row;rot=etc[0] if etc else 0;slope=etc[1] if len(etc)>1 else 0
   for i in range(n):
    a=tau*(i/n-.5);u=sin(a);v=cos(a)
    off=wrinkle*(sin(3*a+.81*j)*.54+sin(5*a+.347*j)*.55)
    X=rx*profile(u,roundness)*(1+off);Z=rz*profile(v,roundness)*(1+off)
    vertices.append((x+X*cos(rot)+Z*sin(rot),y+wrinkle*min(rx,rz)*sin(2*a+j*.73)+u*slope,z+Z*cos(rot)-X*sin(rot)))
    uv.append((i/n,j/(len(rows)-1)))
    ao.append(1+off*2.7)
  self.mesh(bone,mat,vertices,corners(n,len(rows),cap),uv,True,ao)
 def oval(self,bone,mat,center,radii,n=12,m=8,rot=(0,0,0)):
  verts=[];uv=[];matr=Euler(rot,'XYZ').to_matrix()
  for j in range(1,m):
   h=pi*(j/m-.5)
   for i in range(n):
    a=tau*(i/n-.5)
    v=Vector((radii[0]*sin(a)*cos(h),radii[1]*sin(h),radii[2]*cos(a)*cos(h)))
    verts.append(tuple(matr@v+Vector(center)));uv.append((i/n,j/m))
  fs=corners(n,m-1,False)
  for j in [0,1]:
   mid=len(verts);k=(m-2)*n*j
   verts.append(tuple(matr@Vector((0,radii[1]*(j*2-1),0))+Vector(center)));uv.append((.5,j))
   for i in range(n):
    a=k+i;b=k+(i+1)%n;fs.append((a,b,mid) if j else (a,mid,b))
  self.mesh(bone,mat,verts,fs,uv)
 def box(self,bone,mat,center,size,bevel=0,rot=(0,0,0)):
  w,h,d=size;M=Euler(rot,'XYZ').to_matrix()
  if bevel>0:
   bm=bmesh.new()
   bmesh.ops.create_cube(bm,size=1.)
   for v in bm.verts:v.co.x*=w;v.co.y*=h;v.co.z*=d
   bmesh.ops.bevel(bm,geom=list(bm.edges),offset=min(bevel,min(size)*.475),segments=1,profile=.5,affect='EDGES')
   bm.verts.index_update()
   vertices=[v.co.copy() for v in bm.verts];faces=[tuple(v.index for v in f.verts) for f in bm.faces];bm.free()
  else:
   vertices=[Vector((i*w*.5,j*h*.5,k*d*.5)) for i in (-1,1) for j in (-1,1) for k in (-1,1)]
   faces=[(0,1,3,2),(4,6,7,5),(1,0,4,5),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
  uv=[(.5+v.x/w,.5+v.y/h) for v in vertices]
  self.mesh(bone,mat,[tuple(M@v+Vector(center)) for v in vertices],faces,uv,False)
 def tube(self,bone,mat,points,radii,n=6,cap=True):
  if isinstance(radii,(int,float)):radii=[radii]*len(points)
  assert len(points)==len(radii)
  vs=[];uv=[];pts=list(map(Vector,points));a=None
  for j,(p,r) in enumerate(zip(pts,radii)):
   axis=safe(pts[min(j+1,len(pts)-1)]-pts[max(0,j-1)],(0,1,0))
   if a is None:a=safe(axis.orthogonal(),(1,0,0))
   a=safe(a-axis*a.dot(axis),axis.orthogonal().normalized())
   b=axis.cross(a)
   for i in range(n):
    t=tau*i/n;vs.append(tuple(p+a*(r*cos(t))+b*(r*sin(t))));uv.append((i/n,j/(len(pts)-1)))
  self.mesh(bone,mat,vs,corners(n,len(points),cap),uv)
