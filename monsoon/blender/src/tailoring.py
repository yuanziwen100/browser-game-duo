"""Extra physical layers on the front of the canvas coat."""
from builder import *
from mathutils.bvhtree import BVHTree
def finish(a):
 _,vs,fs,*_=a.data[('vest','chest')][0]
 tree=BVHTree.FromPolygons(vs,fs)
 def surface(x,y):
  pt,_,_,_=tree.ray_cast((.001*x,.001*y,.31),(0.,0.,-1.))
  return pt.z*1000 if pt else 134.
 a.part='ShirtFront'
 lite=a.lite;k=a.kind
 def point(x,y,dep):return (.001*x,.001*y,.001*(surface(x,y)+dep))
 def panel(cx,cy,W,H,rows,mat,buckle,seed,turn=0):
  # Build a closed gusset and rounded flap against the curved vest surface.
  n=10 if lite else 24;vv=[];ao=[];uv=[];ff=[];sides=[]
  for j,(rx,ry,dep,dark) in enumerate(rows):
   for i in range(n):
    angle=i*tau/n
    u=profile(cos(angle),.355);v=profile(sin(angle),.316)
    x=cx+W*.5*u*rx;y=cy+H*.5*v*ry+turn*u
    if buckle:y+=3.7*abs(u)*max(0,-v)
    else:y+=v*1.19*sin(6.33*u+seed)
    depth=dep+min(1,j/2)*(.94*sin(2.74*u+1.42*v+seed)+.48*sin(7.06*v-2.46*u+seed))
    vv.append(point(x,y,depth));ao.append(dark*(.919+.081*v))
    uv.append((.5+x/342,.02+y/410))
    if j:
     p=j*n+i;q=j*n+(i+1)%n
     ff.append((p-n,q-n,q,p))
  ff.append(tuple(reversed(range(n))))
  t=len(vv);vv.append(point(cx,cy,rows[-1][2]+.94));uv.append((.5+cx/342,.02+cy/410));ao.append(1.057)
  for i in range(n):ff.append((t-n+i,t-n+(i+1)%n,t))
  a.mesh('chest',mat,vv,ff,uv,True,ao)
 def stitch(xy,depth,rad=.48,mat='tan'):
  if not lite:a.tube('chest',mat,[point(x,y,d if len(pt)==3 else depth) for pt in xy for x,y,d in [(*pt,depth) if len(pt)==2 else pt]],rad*.001,4)
 for s in (-1,1):
  # The smaller document pocket is open on one side on the commander.
  W=[112,118,116,110][k];H=[103,94,111,81][k];X=s*(82 if k!=3 else 77)
  Y=([198,168,167,222][k]+(-1 if k==1 else 1)*s*4)
  dep=[18.7,24.,25.,12.][k];turn=s*(1.4 if k==3 else 2.1)
  if k==0 and s<0:W=87;X=-94;Y=172
  if k==1 and s>0:Y=195
  if k==2:W=125;X=s*81
  seed=k*2.92+s
  free='od' if k==2 else ('web' if k==1 else 'vest')
  fabric=['twill','cloth','dpm','commander'][k]
  rows=[(1,1,-6,.36),(1,1,dep*.58,.66),(.962,.962,dep*.88,1),(.851,.836,dep,.94),(.48,.56,dep-.69,.99)]
  if lite:rows=rows[::2]
  panel(X,Y,W,H,rows,fabric,False,seed,turn)
  y=Y+H*.315
  rows=[(.977,.96,dep*.57,.4),(1,1,dep+2.6,.78),(.99,.94,dep+4.34,1.15),(.921,.847,dep+4,1),(.52,.4,dep+4.51,1)]
  panel(X,y,W+1,39 if k!=3 else 33,rows if not lite else rows[::2],free,True,seed,turn)
  if not lite:
   # Seam, button flange, a cloth centre pleat, and a few larger thread catches.
   stitch([(X+W*.41*t/5,y-13.44+turn*t/5+2.33*abs(t/5)) for t in range(-5,6)],dep+5.17,.62,'khaki')
   for j in [-1,1]:
    stitch([(X+j*(11 if k!=3 else 7),Y-H*.396,dep-.58),(X+j*(10 if k!=3 else 6),Y-.21*H,dep+2.2),(X+j*(9 if k!=3 else 6),Y+.189*H,dep+.85)],dep,1.12,free)
   a.oval('chest','dark',point(X,y-3.4,dep+4.79),(.0074,.0074,.0028),10,5)
   a.oval('chest','gold' if k in (0,3) else 'grey',point(X,y-3.4,dep+6.7),(.0053,.0053,.00247),12,5)
   if k!=3:
    stitch([(X-s*W*.396,Y-H*.347),(X-s*W*.401,Y-.22*H),(X-s*W*.379,Y+H*.167)],dep+.34,.55,'khaki')
  # A short web strap extends out from beneath the buckle into the pocket.
  y0=Y+.455*H;y1=283
  for j in range(1 if lite else 2):
   X0=s*118
   if j==0:
    panel(X0,(y1+y0)*.5,26,y1-y0+4,[(1,1,-3,.62),(1,1,3,.78),(.871,.93,4.6,.93)],'web',False,seed)
   else:
    stitch([(X0+s*8,y0+.34*(y1-y0)),(X0+s*8,.5*(y1+y0)),(X0+s*8,y1-4)],4.98,.62,'khaki')
 if not lite and k in (0,1,3):
  cx=-56 if k!=1 else 55
  panel(cx,267,69,18,[(1,1,-1,.62),(1,1,2.8,.98),(.94,.88,3.42,1)],'olive',False,k)
  for i in range(3 if k==3 else 2):
   stitch([(cx-18+i*9,262),(cx-13+i*9,272)],4.29,1.647,'braid')
