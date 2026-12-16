// Dimensions shared with village.js. Local u runs parallel to the eave,
// v runs down the sloped sheet. Heights refer to the top of the visible sheet.
export const roofSide=.82,roofOverhang=.75;
export function canopy(tall,h){
 return tall
  ? {z:.935,y:h-.05,extra:.61,depth:1.93,angle:.193,thickness:.094}
  : {z:.934,y:2.56,extra:.36,depth:2.02,angle:.156,thickness:.081}
}
export function makeRoofs(houses){
 const surfaces=[];
 function add(house,kind,q,distance,width,depth,base,slope){
  const x=house.x+(q?distance:0),z=house.z+(q?0:distance);
  const w=q?depth:width,d=q?width:depth;
  const tile={houseId:house.idx,kind,mat:'metal',x,z,w,d,l:x-w/2,r:x+w/2,n:z-d/2,f:z+d/2,
   height(X,Z){
    const along=q?X-x:Z-z;
    return base-slope*(kind==='roof'?Math.abs(along):along)
   },
   intersection(X,Y,Z,dx,dy,dz,limit){
    const u=q?X-x:Z-z,du=q?dx:dz;
    for(let sign=kind==='roof'?-1:1;sign<=1;sign+=2){
     const denom=dy+sign*slope*du;
     if(Math.abs(denom)<1e-8)continue;
     const t=(base-Y-sign*slope*u)/denom;
     if(t<0||t>=limit||(kind==='roof'&&sign*(u+du*t)<-.00001))continue;
     if(this.covers(X+t*dx,Z+t*dz))limit=t
    }
    return limit
   },
   covers(X,Z,margin=0){
    return X>=this.l-margin&&X<=this.r+margin&&Z>=this.n-margin&&Z<=this.f+margin
   }};
  surfaces.push(tile);return tile
 }
 for(const b of houses){
  const q=b.direction,half=(q?b.w:b.d)/2,rise=b.roof;
  const angle=Math.atan2(rise,half),extra=roofOverhang*.97*Math.cos(angle)+.076*Math.sin(angle);
  b.sheet=add(b,'roof',q,0,(q?b.d:b.w)+2*roofSide,2*(half+extra),
   b.h+rise+.076/Math.cos(angle),rise/half);
  for(const side of [0,1]){
   const tall=b.h>4.34&&b.style!==4;
   if(side!==q&&(!tall||side!==0))continue;
   const a=canopy(tall,b.h),k=Math.cos(a.angle);
   add(b,'awning',side,(side?b.w:b.d)/2+a.z+a.thickness*.5*Math.sin(a.angle),
    (side?b.d:b.w)+a.extra,a.depth*k,a.y+a.thickness*.5*k,Math.tan(a.angle))
  }
 }
 return surfaces
}
