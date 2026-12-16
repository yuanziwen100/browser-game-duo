import * as THREE from 'three';

// Coordinates in metres, with the intake to the front (-Z).
// All the rigid pieces below are batched by surface, including the individual fasteners.
const liveries = [
  [0xf4f7f7, 0xf03312, 0x21eaff, 0xff1738],
  [0xffae00, 0x17182c, 0xff9a21, 0xff3708],
  [0x7437ff, 0xe9fbff, 0xbb4dff, 0xfb1197],
  [0x00bea7, 0xedff59, 0x5affc4, 0xff1155],
  [0xff215b, 0x271e44, 0xff3783, 0xff730b],
  [0x1d3ffd, 0xf8f9fa, 0x35b3ff, 0x5b9bff]
];

const black = 0x0a101b, rubber = 0x171e28, iron = 0x303b48, gun = 0x536070,
  steel = 0x9ba6ad, glass = 0x0b2637, brass = 0xc58946;
const Y = [0,1,0], X = [1,0,0], Z = [0,0,1], sub = (a,b) => a.map((x,i)=>x-b[i]),
  sum = (a,b) => a.map((x,i)=>x+b[i]), mul = (a,l)=>a.map(x=>x*l),
  mix=(a,b,t)=>a.map((x,i)=>x*(1-t)+b[i]*t),
  dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  unit=a=>mul(a,1/(Math.hypot(...a)||1));
const colors = new Map();
function paint(c) {
  if (!colors.has(c)) colors.set(c,new THREE.Color(c).toArray());
  return colors.get(c);
}
function section(table,z) {
  let i=1;
  while(i<table.length-1 && z>table[i][0]) i++;
  const a=table[i-1], b=table[i];
  return mix(a,b,(z-a[0])/(b[0]-a[0]));
}
function cuts(table,a,b) {
  return [a,...table.map(row=>row[0]).filter(z=>z>a&&z<b),b];
}
const fuselage=[
  [-2.84,0,-.175,.115,.075],[-2.59,0,-.16,.26,.13],[-2.02,0,-.11,.43,.21],
  [-1.27,0,-.06,.59,.32],[-.47,0,-.055,.68,.43],[.28,0,-.06,.72,.49],
  [.97,0,-.04,.672,.48],[1.53,0,-.065,.558,.413],[2.1,0,-.092,.473,.342],
  [2.34,0,-.11,.38,.284]
];
const nacelle=[
  [-1.93,.678,-.14,.08,.088],[-1.45,.795,-.054,.196,.22],[-.82,.97,.013,.278,.315],
  [-.07,1.12,.036,.364,.393],[.585,1.255,.049,.446,.449],[1.48,1.365,.068,.502,.485],
  [1.94,1.405,.038,.493,.473],[2.29,1.415,.025,.468,.427]
];
// Clockwise when viewed from behind. The first edge is the upper deck.
const deck=[[-.64,1],[.59,1],[.945,.633],[1,.145],[.91,-.31],[.62,-.84],[.32,-1],
  [-.38,-1],[-.81,-.72],[-1,-.22],[-1,.49]];
const centerProfile=[[-.64,1],[.64,1],[.94,.66],[1,.14],[.91,-.37],[.66,-.83],[.38,-1],
  [-.38,-1],[-.66,-.83],[-.91,-.37],[-1,.14],[-.94,.66]];
const jetProfile=[[-.64,1],[.58,1],[1,.52],[.98,-.41],[.61,-.99],[-.56,-.99],[-1,-.44],[-1,.45]];
let markings,flareMap;
function makeCanvas(size,draw) {
  const c=document.createElement('canvas');
  c.width=c.height=size;draw(c.getContext('2d'),size);
  const t=new THREE.CanvasTexture(c);
  t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=4;
  return t;
}
function racingNumbers() {
  return markings ||= makeCanvas(1024,ctx=>{
    const ink='#0a101b', scarlet='#f3320b';
    function polygon(c,points) {
      ctx.fillStyle=c;
      ctx.beginPath();
      points.forEach(([x,y])=>ctx.lineTo(x,y));
      ctx.closePath();ctx.fill();
    }
    function label(t,x,y,size,color=ink) {
      ctx.fillStyle=color;
      ctx.font='900 '+size+'px Arial, sans-serif'; ctx.fillText(t,x,y);
    }
    ctx.save();ctx.translate(80,56);ctx.transform(1,0,-.17,1,0,0);
    polygon(ink,[[0,39],[37,0],[168,0],[197,32],[197,214],[156,257],[29,257],[0,228]]);
    polygon('#f9fcfd',[[59,64],[74,50],[137,50],[137,190],[120,207],[59,207]]);
    polygon(ink,[[214,0],[421,0],[421,53],[303,257],[228,257],[347,57],[214,57]]);
    for(let j=0;j<3;j++)polygon(scarlet,[[0,283+j*26],[195,283+j*26],[195,298+j*26],[0,298+j*26]]);
    label('AX / 7',220,346,64);
    ctx.restore();
    label('R I F T L I N E',43,469,53);
    ctx.save();ctx.translate(512,0);
    for(let i=0;i<3;i++){
      const x=12+i*111;
      polygon(i===0?scarlet:ink,[[x,298],[x+146,66],[x+235,66],[x+91,298]]);
    }
    label('RIFTLINE',14,389,101);
    label('O C E A N   R A C I N G',24,450,38);
    ctx.restore();
    ctx.save();ctx.translate(0,512);
    polygon(scarlet,[[44,255],[148,58],[257,255]]);
    polygon('#fffcf2',[[88,229],[148,111],[216,229]]);
    label('!',131,215,88,scarlet);
    label('CAUTION',289,172,144);
    label('T U R B I N E   /   I N T A K E',295,253,46);
    for (let k=0;k<60;k++) {
      ctx.fillStyle=ink;ctx.fillRect(41+15*k,338,4+((k*k%7)*1.2),95);
    }
    ctx.restore();
  });
}
function thrustGlow(){
  return flareMap ||= makeCanvas(128,(ctx,n)=>{
    const g=ctx.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);
    [[0,1],[.15,.85],[.31,.42],[.58,.125],[1,0]].forEach(([r,a])=>g.addColorStop(r,'rgba(255,255,255,'+a+')'));
    ctx.fillStyle=g;ctx.fillRect(0,0,n,n);
  });
}

export function createShip(index=0) {
  const group=new THREE.Group();
  group.name='RIFTLINE / '+(index? 'Rival '+index : 'AX-07');
  const own=index===0;
  const [white,red,plasma,brake]=liveries[index%liveries.length];
  let side=1;
  const make=()=>({p:[],n:[],c:[],uv:[]});
  const skin=make(), metals=own?make():skin, cabin=own?make():skin, glow=make(), decal=make();
  function tri(bucket,color,a,b,c,n1,n2,n3,uv1,uv2,uv3) {
    const tint=paint(color);
    for(const k of (side<0?[0,2,1]:[0,1,2])) {
      const p=k===0?a:k===1?b:c, n=k===0?n1:k===1?n2:n3;
      bucket.p.push(p[0]*side,p[1],p[2]);
      bucket.n.push(n[0]*side,n[1],n[2]);
      bucket.c.push(...tint);
      if (uv1) bucket.uv.push(...(k===0?uv1:k===1?uv2:uv3));
    }
  }
  function quad(bucket,color,a,b,c,d,target) {
    const n=unit(cross(sub(c,a),sub(d,b)));
    if (target && dot(n,target)<0) return quad(bucket,color,d,c,b,a);
    tri(bucket,color,a,b,c,n,n,n);
    tri(bucket,color,c,d,a,n,n,n);
  }
  function cap(bucket,color,loop,back) {
    const center=mul(loop.reduce(sum,[0,0,0]),1/loop.length);
    const n=back?Z:[0,0,-1];
    loop.forEach((p,i)=>{
      const q=loop[(i+1)%loop.length];
      tri(bucket,color,center,back?q:p,back?p:q,n,n,n);
    });
  }
  function ring([z,x,y,w,h],profile,s=1){
    return profile.map(([u,v])=>[x+u*s*w,y+v*s*h,z]);
  }
  // Loft with optional bevel at each cut, so wide panels cast a fine dark seam.
  function shell(bucket,colors,table,profile,bevel=0,capColor=null){
    const rows=bevel?[table[0],section(table,table[0][0]+bevel),
      ...table.slice(1,-1),section(table,table.at(-1)[0]-bevel),table.at(-1)]:table;
    const loops=rows.map((r,i)=>ring(r,profile,(bevel&&(i===0||i===rows.length-1))?.948:1));
    for(let j=0;j<loops.length-1;j++){
      const a=loops[j],b=loops[j+1];
      for(let i=0;i<a.length;i++) {
        const k=(i+1)%a.length;
        const color=Array.isArray(colors)?colors[i%colors.length]:colors;
        if(color!=null) quad(bucket,color,a[i],b[i],b[k],a[k]);
      }
    }
    if(capColor!=null) {
      cap(bucket,capColor,loops[0],false);cap(bucket,capColor,loops.at(-1),true);
    }
  }
  function panels(table,profile,bands){
    shell(metals,black,table.map(([z,x,y,w,h])=>[z,x,y,w*.963,h*.963]),profile,0,rubber);
    for(let [a,b,cols] of bands) {
      const f=own ? .013 : .002;
      const slice=cuts(table,a+f,b-f).map(z=>section(table,z));
      shell(skin,cols,slice,profile,own?.014:0);
    }
  }
  function ribbon(bucket,color,table,profile,edge,a,b,u,v,ue=u,ve=v,depth=1.012,tex) {
    const top=cuts(table,a,b).map(z=>{
      const l=ring(section(table,z),profile,depth);
      const p=l[edge],q=l[(edge+1)%l.length],t=(z-a)/(b-a);
      return [mix(p,q,u+(ue-u)*t),mix(p,q,v+(ve-v)*t),t];
    });
    for(let i=1;i<top.length;i++){
      const [p,q,t]=top[i-1],[r,s,h]=top[i];
      if(!tex) {quad(bucket,color,p,r,s,q);continue}
      const n=unit(cross(sub(r,p),sub(q,p)));
      const [x1,y1,x2,y2]=tex, l=side>0?x1:x2, ri=side>0?x2:x1;
      const y=1-y1-t*(y2-y1),yB=1-y1-h*(y2-y1);
      tri(bucket,color,p,r,s,n,n,n,[l,y],[l,yB],[ri,yB]);
      tri(bucket,color,s,q,p,n,n,n,[ri,yB],[ri,y],[l,y]);
    }
  }
  function tube(bucket,color,a,b,r,r2=r,steps=6) {
    const axis=unit(sub(b,a));
    const u=unit(cross(axis,Math.abs(axis[1])<.9?Y:X)),v=cross(axis,u);
    const point=t=>sum(mul(u,Math.sin(t)),mul(v,Math.cos(t)));
    let last=v;
    for(let i=0;i<steps;i++){
      const w=point((i+1)*Math.PI*2/steps);
      quad(bucket,color,sum(a,mul(last,r)),sum(b,mul(last,r2)),sum(b,mul(w,r2)),sum(a,mul(w,r)));
      last=w;
    }
  }
  // A cut, tapered airfoil. Provide a convex outer surface and the local thickness vector.
  function foil(bucket,c,edge,outline,thickness) {
    const lower=outline.map(v=>sub(v,thickness));
    const n=unit(thickness);
    const center=mul(outline.reduce(sum,[0,0,0]),1/outline.length);
    for(let i=0;i<outline.length;i++){
      const j=(i+1)%outline.length;
      quad(bucket,edge,outline[i],outline[j],lower[j],lower[i],sub(mix(outline[i],outline[j],.5),center));
      if(i===0||j===0)continue;
      const flip=dot(cross(sub(outline[i],outline[0]),sub(outline[j],outline[0])),n)<0;
      const b=flip?j:i,c1=flip?i:j;
      tri(bucket,c,outline[0],outline[b],outline[c1],n,n,n);
      const m=mul(n,-1);
      tri(bucket,c,lower[0],lower[c1],lower[b],m,m,m);
    }
  }

  const centerColors=[white,white,rubber,iron,gun,black,iron,black,gun,iron,rubber,white];
  panels(fuselage,centerProfile,[
    [-2.84,-2.60,[red,red,iron,black,iron,black,black,black,iron,black,iron,red]],
    [-2.60,-1.41,centerColors],[-1.41,.55,centerColors],
    [.55,1.48,centerColors],[1.48,2.34,[iron,white,black,iron,gun,black,iron,black,gun,iron,black,white]]
  ]);
  ribbon(skin,red,fuselage,centerProfile,0,-2.57,-1.57,.27,.73,.39,.61);
  shell(metals,rubber,[[-2.61,0,-.244,.235,.06],[-.72,0,-.364,.49,.108],
    [.87,0,-.48,.507,.17],[2.254,0,-.32,.258,.112]],centerProfile,0,iron);

  // A separate compound-curved windscreen, recessed into its sealing frame.
  const canopy=[
    [-1.816,0,.146,.075,.022],[-1.565,0,.214,.239,.109],
    [-1.192,0,.279,.38,.245],[-.65,0,.339,.484,.411],[-.19,0,.396,.496,.485],
    [.17,0,.429,.456,.475],[.56,0,.445,.365,.376],[.835,0,.442,.276,.24],
    [1.138,0,.426,.164,.052]
  ];
  const domeSteps=own?18:8;
  const arch=Array.from({length:domeSteps+1},(_,i)=>{
    const t=Math.PI*(i/domeSteps-.5);return [Math.sin(t),Math.cos(t)];
  });
  if(own){
    for(const z of [-1.96,-1.846]) {
      ribbon(metals,black,fuselage,centerProfile,0,z,z+.049,.182,.818);
    }
    for(const s of [-1,1]){
      side=s;
      let prior;
      for(const [z,x,y,w] of canopy) {
        const pos=[x+w+.008,y-.009,z];
        if (prior)tube(metals,gun,prior,pos,.025,.026,5);
        prior=pos;
      }
      ribbon(metals,rubber,fuselage,centerProfile,1,-2.52,-1.69,.15,.88,.106,.63,1.019);
      ribbon(glow,0xbbffff,fuselage,centerProfile,1,-2.44,-1.813,.33,.742,.22,.413,1.036);
    }
    side=1;
  }
  const frame=[[1,-.44],[-1,-.44]];
  shell(metals,black,canopy.map(([z,x,y,w,h])=>[z,x,y-.026,w+.013,h-.022]),[...arch,...frame],0,iron);
  const loops=canopy.map(r=>ring(r,arch));
  function normal(i,j) {
    const row=loops[i];
    const u=sub(row[Math.min(j+1,row.length-1)],row[Math.max(0,j-1)]);
    const v=sub(loops[Math.min(i+1,loops.length-1)][j],loops[Math.max(0,i-1)][j]);
    return unit(cross(v,u));
  }
  for(let i=1;i<loops.length;i++)for(let j=1;j<arch.length;j++) {
    const a=loops[i-1][j-1], b=loops[i][j-1], c=loops[i][j],d=loops[i-1][j];
    const na=normal(i-1,j-1),nb=normal(i,j-1),nc=normal(i,j),nd=normal(i-1,j);
    tri(cabin,glass,a,b,c,na,nb,nc);tri(cabin,glass,c,d,a,nc,nd,na);
  }
  for(const z of (own?[-1.535,.593,.635]:[.593])){
    const l=ring(section(canopy,z),arch,1.008);
    for(let i=1;i<l.length;i++)tube(metals,z===.635?steel:rubber,l[i-1],l[i],z===.635?.008:.02,.018,4);
  }
  // A rear fairing and a heat exchanger recessed below the tail ridges.
  const spine=[[.671,0,.554,.224,.104],[.934,0,.462,.269,.159],[1.289,0,.389,.226,.1],[1.534,0,.349,.177,.055]];
  shell(skin,white,spine,centerProfile,.022,iron);
  ribbon(skin,red,spine,centerProfile,0,.703,1.496,.12,.88,.37,.63,1.038);
  const vaneCount=own?7:4;
  for(let i=0;i<vaneCount;i++) {
    const z=1.455+i*(.774/vaneCount),[,x,y,w,h]=section(fuselage,z);
    const dx=w*.63,dy=y+h;
    foil(metals,i%3===0?gun:iron,black,[[-dx,dy+.032,z],[dx,dy+.032,z],[dx*.87,dy+.081,z+.093],[-dx*.87,dy+.081,z+.093]],[0,.037,0]);
  }
  shell(metals,[rubber,gun,iron,black,steel,black,iron,gun],
    [[2.217,0,-.108,.405,.302],[2.38,0,-.116,.391,.268],[2.424,0,-.108,.343,.218]],jetProfile,0,black);
  for (const s of [-1,1]){
    side=s;
    // Split rear stop lamp, lower diffuser teeth, and the central suspension.
    const back=(bucket,c,a,b,y1,y2,w1,w2,z)=>quad(bucket,c,[a,y1,z],[b,y2,z],[b,y2+w2,z],[a,y1+w1,z],Z);
    back(glow,brake,.011,.219,-.026,-.022,.068,.068,2.433);
    back(glow,brake,.219,.319,-.022,-.094,.068,.068,2.433);
    if(own){
      back(metals,gun,.045,.281,-.205,-.207,.029,.032,2.437);
      back(glow,0xffb4a4,.011,.218,.002,.006,.016,.016,2.437);
      for(let k=0;k<3;k++){
        const x=.062+k*.103;
        foil(metals,iron,gun,[[x,-.302,1.977],[x,-.176,2.4],[x,-.304,2.538],[x,-.487,2.289]],[.028,0,0]);
      }
    }
    // Load-bearing swept wing and gapped cooling channels.
    foil(metals,iron,rubber,[[.31,-.122,-1.488],[.846,-.086,-1.338],[1.647,-.167,1.547],
      [1.136,-.233,2.146],[.338,-.262,1.304]],[0,.155,0]);
    foil(skin,white,gun,[[.362,.109,-1.612],[.791,.11,-1.27],[1.148,.256,.395],
      [.752,.284,.356],[.392,.237,-.124]],[0,.218,0]);
    foil(metals,rubber,black,[[.428,.187,.315],[.978,.193,.518],[1.365,.146,1.334],
      [.833,.112,1.382],[.383,.143,.844]],[0,.17,0]);
    const strut=[.464,.096,1.255],mount=[1.236,.02,2.049];
    tube(metals,iron,strut,mount,.113,.158);
    tube(metals,steel,mix(strut,mount,.204),mix(strut,mount,.57),.136,.162);
    tube(metals,rubber,mix(strut,mount,.56),mount,.17,.159);
    if(own){
      for(let k=0;k<6;k++){
        const a=mix(strut,mount,.58+k*.057),b=mix(strut,mount,.605+k*.057);
        tube(metals,k===1?brass:gun,a,b,.182,.18,8);
      }
      for(let j=0;j<5;j++){
        const z=.468+j*.131;
        foil(metals,gun,black,[[.615,.178,z],[.998,.154,z+.196],[1.036,.241,z+.284],[.601,.256,z+.078]],[0,.054,0]);
      }
      const cables=[[.427,.048,1.564],[.744,-.03,1.881],[.926,-.048,2.086],[1.124,-.048,2.128]];
      for(let i=1;i<cables.length;i++)tube(metals,brass,cables[i-1],cables[i],.027);
    }
    const cowl=[white,white,white,red,iron,rubber,black,iron,gun,iron,white];
    panels(nacelle,deck,[
      [-1.93,-1.446,[red,red,red,iron,rubber,black,iron,gun,black,gun,red]],
      [-1.446,-.616,cowl],[-.616,.469,cowl],[.469,1.581,cowl],
      [1.581,1.817,[red,red,red,rubber,iron,black,iron,gun,black,gun,red]],
      [1.817,2.29,[white,white,red,black,iron,gun,rubber,black,iron,gun,white]]
    ]);
    const stripe=(bucket,c,edge,a,b,u,v,u1=u,v1=v,d=1.012)=>ribbon(bucket,c,nacelle,deck,edge,a,b,u,v,u1,v1,d);
    stripe(skin,red,0,-1.422,-.638,.10,.89,.18,.55);
    stripe(skin,red,0,-.586,.438,.18,.539,.005,.156);
    stripe(skin,red,0,.501,1.55,.005,.152,.004,.084);
    stripe(skin,red,1,-1.42,1.532,.63,.99,.22,.99);
    stripe(skin,black,2,-.57,1.565,.06,.88,.016,.996);
    stripe(glow,plasma,2,-.485,1.424,.398,.659,.445,.582,1.026);
    stripe(glow,plasma,10,-1.412,-.672,.241,.469,.105,.176,1.024);
    stripe(skin,rubber,0,1.874,2.253,.033,.96,.24,.78);
    if(own){
      ribbon(decal,0xffffff,nacelle,deck,0,.548,1.51,.186,.941,.17,.943,1.014,
        s===1?[0,0,.5,.5]:[.5,0,1,.5]);
      ribbon(decal,0xffffff,nacelle,deck,0,-.286,.347,.482,.986,.338,.944,1.016,[0,.5,1,1]);
      stripe(skin,black,0,-1.422,.435,.96,1,.921,1);
      stripe(skin,red,0,1.471,1.552,.2,.93);
      stripe(skin,iron,0,.52,1.441,.958,.978);
      stripe(skin,iron,0,.51,1.446,.169,.184,.119,.134);
      stripe(skin,red,1,.319,.418,.02,.332,.079,.359);
      stripe(metals,gun,1,1.968,2.213,.077,.796,.141,.844);
      for (let k=0;k<5;k++){
        const z=1.989+k*.041;
        stripe(skin,black,1,z,z+.022,.16,.648,.211,.692,1.024);
      }
      for(let j=0;j<4;j++) {
        const z=1.918+j*.079;
        stripe(metals,gun,0,z,z+.035,.19+j*.022,.84-j*.022,.196+j*.022,.84-j*.022,1.033);
      }
      for(const z of [-.678,-.533,.382,.545,1.514,1.883,2.192]) {
        const [,x,y,w,h]=section(nacelle,z);
        const pos=[x+.531*w,y+h+.003,z];
        tube(metals,black,pos,sum(pos,[0,.012,0]),.019,.013,8);
        tube(metals,steel,sum(pos,[0,.012,0]),sum(pos,[0,.017,0]),.012,0,8);
      }
    } else {
      // Each rival has a distinct dorsal livery. These marks share the geometry
      // buffer with the hull so they cost no extra textures or draw calls.
      const band=(z,w,start,end)=>stripe(skin,red,0,z,z+w,start,end,start+.14,end+.14,1.018);
      if (index===1){
        band(.663,.344,.17,.829);
        band(1.075,.105,.17,.829);
        band(1.244,.074,.17,.829);
      } else if(index===2) {
        stripe(skin,red,0,.504,1.545,.32,.453,.32,.453,1.018);
        stripe(skin,red,0,.504,1.545,.523,.808,.523,.808,1.018);
      } else if(index===3) {
        stripe(skin,red,0,.5,.916,.497,.541,.188,.921,1.018);
        stripe(skin,red,0,.916,1.524,.188,.921,.513,.557,1.018);
        stripe(skin,iron,0,.69,1.212,.477,.565,.49,.58,1.032);
      } else if(index===4) {
        for(let k=0;k<4;k++){
          const z=.621+.168*k;
          const u=.217+.18*(k%2);
          stripe(skin,red,0,z,z+.168,u,u+.18);
          stripe(skin,red,0,z,z+.168,u+.36,u+.54);
        }
      } else {
        stripe(skin,red,0,.528,1.498,.233,.698,.713,.912,1.018);
        stripe(skin,red,0,.783,1.514,.18,.246,.5,.586,1.018);
      }
      for(let k=0;k<3;k++) stripe(metals,gun,0,1.939+k*.089,1.979+k*.089,.205,.8,.229,.778,1.038);
    }
    // Staggered side blades and a canted upper rudder.
    foil(metals,iron,black,[[1.028,-.135,-.978],[1.468,-.121,-.438],[1.982,-.214,1.273],
      [1.884,-.23,1.802],[1.316,-.227,1.061]],[0,.076,0]);
    foil(skin,red,rubber,[[1.324,-.105,-.508],[1.484,-.105,-.302],[1.969,-.188,1.209],[1.813,-.184,1.086]],[0,.042,0]);
    const sweep=[0,-.25,.14,.035,-.135,.085][index%6];
    const p0=[1.55,.352,.608],p1=[1.823,.727+sweep*.55,1.566+sweep*.5],p2=[1.998,.98+sweep,2.407+sweep],
      p3=[1.919,.655+sweep*.48,2.497+sweep*.65],p4=[1.773,.245,2.152];
    foil(metals,rubber,iron,[p0,p1,p2,p3,p4],[.091,0,0]);
    const pt=(a,b,t)=>mix(a,b,t);
    const f0=pt(p0,p1,.245), f1=pt(p1,p2,.733),f2=pt(p3,p4,.2),f3=pt(p4,p0,.398);
    const fin=(bucket,c,pts)=>{
      const offset=[.012,0,0];
      foil(bucket,c,c,pts.map(q=>sum(q,offset)),[.116,0,0]);
    };
    fin(skin,white,[f0,f1,f2,f3]);
    fin(skin,red,[pt(p1,p2,.768),p2,p3,pt(p3,p4,.174)]);
    if(own) {
      const a=pt(f0,f1,.341), b=pt(f0,f1,.405), c=pt(f3,f2,.134), d=pt(f3,f2,.062);
      foil(metals,iron,iron,[a,b,c,d].map(v=>sum(v,[.024,0,0])),[.142,0,0]);
      const inset=mix(p4,p3,.4);
      tube(metals,gun,sum(inset,[0,0,.013]),sum(p3,[0,0,.013]),.02,.026);
    }
    tube(glow,brake,sum(p3,[-.044,0,0]),sum(p4,[-.044,0,0]),.026,.019,4);
    // Recessed turbines: layered hard-surface shrouds with inset hot rings.
    const turbine=(bucket,cols,rows,end=null)=>shell(bucket,cols,
      rows.map(([z,w,h])=>[z,1.417,.012,w,h]),jetProfile,0,end);
    turbine(metals,iron,[[2.171,.461,.397],[2.37,.46,.43],[2.572,.393,.352]],black);
    turbine(metals,[gun,iron,rubber,gun,iron,gun,iron,gun],[[2.25,.45,.431],[2.316,.486,.452],[2.361,.47,.437]]);
    turbine(glow,brake,[[2.367,.465,.435],[2.399,.461,.427]]);
    turbine(metals,[rubber,iron,gun,rubber,iron,gun,iron,rubber],[[2.403,.47,.432],[2.548,.457,.404],[2.634,.407,.356],[2.634,.343,.295],[2.544,.32,.286]]);
    turbine(glow,plasma,[[2.561,.334,.299],[2.653,.321,.284],[2.653,.277,.235]]);
    turbine(metals,black,[[2.654,.28,.238],[2.635,.229,.193]]);
    turbine(glow,plasma,[[2.633,.234,.197],[2.653,.173,.124]],0xf8ffff);
    if(own){
      const rings=[[2.422,1.417,.012,.476,.445],[2.553,1.417,.012,.462,.409],[2.644,1.417,.012,.412,.362]];
      for(let k=0;k<jetProfile.length;k++){
        ribbon(metals,gun,rings,jetProfile,k,2.429,2.639,.094,.848,.183,.82);
        ribbon(metals,black,rings,jetProfile,k,2.461,2.572,.413,.502,.418,.503,1.013);
      }
      // Small raised circumferential turbine clips.
      for (const i of [0,1,7]) {
        ribbon(metals,steel,rings,jetProfile,i,2.446,2.495,.146,.311,.176,.296,1.018);
        ribbon(metals,steel,rings,jetProfile,i,2.446,2.495,.691,.856,.701,.819,1.018);
      }
    }
  }
  side=1;
  function flush(bucket,material,name){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(bucket.p,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(bucket.n,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(bucket.c,3));
    if(bucket.uv.length)geometry.setAttribute('uv',new THREE.Float32BufferAttribute(bucket.uv,2));
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name=name;group.add(mesh);return mesh;
  }
  const standard=(metalness,roughness,envMapIntensity=1)=>new THREE.MeshStandardMaterial({vertexColors:true,metalness,roughness,envMapIntensity});
  flush(skin,standard(.195,.294,.92),'Bodywork');
  if(own){
    flush(metals,standard(.643,.364,1.25),'Frame');
    flush(cabin,standard(.481,.104,1.4),'Windscreen');
    if(typeof document!=='undefined'){
      flush(decal,new THREE.MeshStandardMaterial({map:racingNumbers(),alphaTest:.29,roughness:.53,metalness:.15,
        polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),'Race graphics');
    }
  }
  flush(glow,new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}),'Lighting');
  // The twin plumes share a single shader and draw call. Outer shells fall away
  // along the normal to avoid the usual solid cone artefact at chase-camera angles.
  const plumes=make();
  for (const sign of [-1,1]) {
    side=sign;
    for(const scale of [1,.475]){
      const rim=[[0,1.417,.012,.322*scale,.268*scale],[.15,1.417,.012,.363*scale,.306*scale],
        [.48,1.417,.012,.181*scale,.117*scale],[1,1.417,.012,.018*scale,.016*scale]];
      shell(plumes,scale===1?plasma:0xecffff,rim,jetProfile);
    }
  }
  const thrust=new THREE.ShaderMaterial({
    uniforms:{power:{value:0},pulse:{value:0},turn:{value:0},lengthZ:{value:0}},
    vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec3 tint; varying vec3 st;
      uniform float lengthZ,turn;
      void main(){
        vec3 p=position; float v=p.z;
        p.z*=lengthZ*(1.-turn*sign(p.x)*.16);
        p.x+=.13*turn*p.z*v;
        vec4 cam=modelViewMatrix*vec4(p,1.);
        vec2 viewXY=(vec4(-cam.xyz,0.)*modelViewMatrix).xy;
        vec2 radius=normalize(position.xy-vec2(1.417*sign(p.x),.012));
        float edge=dot(viewXY/max(.001,length(viewXY)),vec2(-radius.y,radius.x));
        tint=color;st=vec3(v,sign(p.x),edge);
        gl_Position=projectionMatrix*cam;
      }`,
    fragmentShader:`
      varying vec3 tint; varying vec3 st;
      uniform float power,pulse;
      void main() {
        float t=st.x;
        float edge=abs(st.z);
        float waves=.83+.17*sin(32.*t-.65*pulse+st.y-1.9*edge);
        float feather=1.-smoothstep(.08,.946,edge);
        float streaks=.90+.10*sin(st.z*33.+.37*pulse-32.*t);
        float strength=pow(1.-t,2.26)*waves*feather*streaks;
        gl_FragColor=vec4(tint,strength*(.35+.65*power));
        #include <colorspace_fragment>
      }`
  });
  const tail=flush(plumes,thrust,'Twin ion streams');
  tail.position.z=2.648;
  // Enclose the entire shader-stretched plume even while turning at full boost.
  tail.geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,0,3.6),5.1);
  const sparks=[];
  if(typeof document!=='undefined') {
    const haloMat=new THREE.SpriteMaterial({map:thrustGlow(),color:plasma,transparent:true,
      blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
    for (const s of [-1,1]){
      const spr=new THREE.Sprite(haloMat);
      spr.position.set(s*1.417,.012,2.727);
      spr.name='Engine glow';
      group.add(spr);sparks.push(spr);
    }
  }
  group.userData.animate=(time,speed=0,boost=0,steer=0)=>{
    const offset=time*51+index*7.3;
    const jitter=1+Math.sin(offset)*.038+Math.cos(1.63*offset)*.026;
    const amount=.38*speed+.62*boost;
    thrust.uniforms.pulse.value=offset;
    thrust.uniforms.turn.value=steer;
    thrust.uniforms.power.value=amount;
    thrust.uniforms.lengthZ.value=(.58+2.32*speed+2.89*boost)*jitter;
    for (let k=0;k<sparks.length;k++){
      const flare=sparks[k],w=(1.16+.37*speed+1.13*boost)*jitter;
      flare.scale.set(w*1.36,w,1);
      flare.material.opacity=(.62+.28*amount)*jitter;
    }
  };
  group.userData.animate(0);
  return group;
}
