// Valve 220 convex brush writer. All face winding is chosen from an interior point.
const fs=require('node:fs'),sizes=require('../build/sizes.json')
const {hypot,round,abs,min,max,cos,sin,PI}=Math
const sub=(v,u)=>v.map((x,i)=>x-u[i]),add=(v,u)=>v.map((x,i)=>x+u[i]),mul=(v,s)=>v.map(x=>x*s)
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
const unit=v=>mul(v,1/hypot(...v)),center=pts=>mul(pts.reduce((s,v)=>add(s,v),[0,0,0]),1/pts.length)
const fmt=n=>Number(n.toFixed(6)),vec=v=>v.map(fmt).join(' ')
const groups=new Map(),entities=[],usage=new Map()
const group=(id,props)=>{if(groups.has(id))return groups.get(id);const p={props,brushes:[]};groups.set(id,p);return p}
const world=group('base',{classname:'worldspawn',mapversion:'220',wad:'monsoon.wad;',message:'Monsoon | Mei Lan Estuary',skyname:'mlstorm',sounds:0,MaxRange:6500})
const detail=group('detail',{classname:'func_detail',zhlt_detaillevel:1,zhlt_clipnodedetaillevel:1})
const trim='ornament'
function decor(x,y,alpha=false,layer=''){
 return group((alpha?'a':'d')+layer+':'+Math.floor(x/1100)+'|'+Math.floor(y/1140),{classname:'func_illusionary',zhlt_noclip:1,rendermode:alpha?4:0,renderamt:255,skin:-1})
}
function entity(name,origin,props={}){
 const e={classname:name,...props}
 if(origin)e.origin=vec(origin.map(round))
 entities.push(e);return e
}
const glows=new Set()
function lamp(x,y,z,c='255 165 82 206'){let k=[x,y,z].map(round).join(' ');if(!glows.has(k))entity('light',[x,y,z],{_light:c});glows.add(k)}
const style=(name,scale=1,fit=false)=>({name,scale,fit})
const fit=name=>style(name,1,true)
function face(pts,inside,tex){
 let [a,b,c]=pts
 let n=unit(cross(sub(a,b),sub(c,b)))
 if(dot(n,sub(a,inside))<0){[a,c]=[c,a];n=mul(n,-1)}
 if(!n.every(Number.isFinite)||abs(dot(n,sub(a,inside)))<.0001)throw Error('degenerate plane '+pts.join(';'))
 if(pts.some(p=>abs(dot(sub(p,a),n))>.03))throw Error('nonplanar '+pts.join(';'))
 let axis=abs(n[2])>.658?'z':abs(n[0])>abs(n[1])?'x':'y'
 let id=(n['xyz'.indexOf(axis)]>0?'+':'-')+axis
 if(typeof tex==='function')tex=tex(id,n,pts)
 if(typeof tex==='string')tex=style(tex,tex==='mn_pine'?1.36:tex==='mn_bark'?1.4:1)
 const {name,scale=1}=tex
 if(!sizes[name])throw Error('Missing texture '+name)
 usage.set(name,(usage.get(name)||0)+1)
 let u,v
 if(tex.u){u=tex.u;v=tex.v}
 else if(abs(n[2])>.98){u=[1,0,0];v=[0,-1,0]}
 else if(axis==='z'){
  u=abs(n[1])>abs(n[0])?[1,0,0]:[0,1,0]
  v=unit(cross(u,n))
 }else{u=unit(cross([0,0,1],n));v=unit(cross(u,n))}
 function uv(ax,size){
  if(!tex.fit)return vec(ax)+' 0 ] '+fmt(scale)
  const q=pts.map(p=>dot(p,ax)),lo=min(...q),hi=max(...q)
  if(hi-lo<.001)throw Error('bad axes '+name+pts.join(';'))
  const s=(hi-lo)/size
  return vec(ax)+' '+fmt(((-lo/s)%size+size)%size)+' ] '+fmt(s)
 }
 const [U,us]=uv(u,sizes[name][0]).split(' ] '),[V,vs]=uv(v,sizes[name][1]).split(' ] ')
 return '( '+vec(a)+' ) ( '+vec(b)+' ) ( '+vec(c)+' ) '+name+' [ '+U+' ] [ '+V+' ] 0 '+us+' '+vs
}
function poly(g,pts,faces,tex){
 const mid=center(pts)
 if(g===trim){
  const id='tr'+Math.floor(mid[0]/900)+' '+Math.floor(mid[1]/900)
  g=group(id,{classname:'func_illusionary',zhlt_noclip:1,rendermode:0,renderamt:255,skin:-1})
 }
 const data=faces.map((s,i)=>face(s.map(j=>pts[j]),mid,Array.isArray(tex)?tex[i]:tex))
 g.brushes.push('{\n'+data.join('\n')+'\n}')
}
const sides=[[0,1,2,3],[4,5,6,7],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]]
function box(g,x0,y0,z0,x1,y1,z1,tex){
 if(x1<=x0||y1<=y0||z1<=z0)throw Error('inverted box '+[x0,y0,z0,x1,y1,z1])
 const pts=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
 poly(g,[z0,z1].flatMap(z=>pts.map(([x,y])=>[x,y,z])),sides,tex)
}
function block(g,x,y,z,w,d,h,tex){
 box(g,x-w/2,y-d/2,z,x+w/2,y+d/2,z+h,tex)
}
function cylinder(g,x,y,z,r,h,n,tex,turn=PI/8){
 const pts=Array.from({length:n},(_,i)=>[x+round(cos(turn+i*PI*2/n)*r),y+round(sin(turn+i*PI*2/n)*r)])
 const ids=pts.map((_,j)=>j)
 poly(g,[z,z+h].flatMap(z=>pts.map(([x,y])=>[x,y,z])),[ids,ids.map(i=>i+n),...ids.map(i=>[i,i+n,(i+1)%n+n,(i+1)%n])],tex)
}
function beam(g,a,b,w,d,tex){
 const axis=unit(sub(b,a)),u=unit(cross(abs(axis[2])>.98?[1,0,0]:[0,0,1],axis)),v=cross(u,axis)
 const pts=[a,b].flatMap(p=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([i,j])=>add(p,add(mul(u,i*w/2),mul(v,j*d/2)))))
 poly(g,pts,sides,tex)
}
// A masked panel is a thin brush, textured on both broad sides.
function panel(g,anchor,u,v,texture,thickness=1.5,double=true){
 const dir=unit(cross(u,v)),n=mul(dir,thickness/2)
 let pts=[anchor,add(anchor,u),add(add(anchor,u),v),add(anchor,v)]
 const t={...fit(texture),u:unit(u),v:unit(v)}
 poly(g,[...pts.map(p=>add(p,n)),...pts.map(p=>sub(p,n))],sides,[t,double?t:'NULL','NULL','NULL','NULL','NULL'])
}
function card(x,y,z,w,h,angle,name,g=decor(x,y,name[0]==='{'),th=2){
 let u=[cos(angle)*w,sin(angle)*w,0]
 panel(g,sub([x,y,z+h],mul(u,.5)),u,[0,0,-h],name,th)
}
function finish(file){
 let count=0
 function lump(obj,brushes=[]){
  let pairs=Object.entries(obj).map(([k,v])=>'"'+k+'" "'+v+'"')
  return '{\n'+[...pairs,...brushes].join('\n')+'\n}'
 }
 const text=[...Array.from(groups.values()).filter(g=>g.brushes.length).map(g=>{count+=g.brushes.length;return lump(g.props,g.brushes)}),...entities.map(e=>lump(e))].join('\n')+'\n'
 fs.writeFileSync(file,text)
 console.log(count,'brushes',entities.length,'entities',groups.size,'solids/groups',usage.size,'textures')
}
module.exports={sub,add,mul,dot,cross,unit,center,vec,group,world,trim,detail,decor,entity,lamp,fit,style,poly,box,block,cylinder,beam,panel,card,finish}
