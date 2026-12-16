// Static island meshes share two materials. Dimensions in metres, sea level -45.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const { sin, cos, min, max, hypot } = Math;
const SEA = -45, DECK = -26;
const paint = hex => new THREE.Color(hex);
const signal = (r, g, b) => Object.assign(new THREE.Color(r, g, b), { luminous: true });
const chalk = paint(0xe0e1d8), ivory = paint(0xfff3db), grey = paint(0xb1b9b7);
const zinc = paint(0x819093), plate = paint(0x495e68), iron = paint(0x273e4b);
const shadow = paint(0x142733), glass = paint(0x164454), glass2 = paint(0x32636d);
const hazard = paint(0xff601c), ember = paint(0xd54010), gold = paint(0xffb735);
const aqua = signal(.02, 2.7, 3.45), ice = signal(.69, 2.3, 2.6);
const amber = signal(4.9, .64, .035), warm = signal(2.1, 1.62, .76);
const facet = () => ({ p: [], n: [], c: [], i: [] });

// Accumulate indexed, flat-shaded faces directly. No per-window scene objects.
function build(target, surface, light, draw) {
  const solid = facet(), lit = facet();
  let ox = 0, oy = 0, oz = 0, cs = 1, sn = 0;
  function place(x, y, z, angle, fn) {
    const old = [ox, oy, oz, cs, sn];
    ox += x*cs + z*sn;
    oy += y;
    oz += z*cs - x*sn;
    cs = old[3]*cos(angle) - old[4]*sin(angle);
    sn = old[4]*cos(angle) + old[3]*sin(angle);
    fn();
    [ox, oy, oz, cs, sn] = old;
  }
  function face(v, color, k = 1) {
    const [a, b, c] = v;
    const x = b[0]-a[0], y = b[1]-a[1], z = b[2]-a[2];
    const i = c[0]-a[0], j = c[1]-a[1], w = c[2]-a[2];
    const nx = y*w-z*j, ny = z*i-x*w, nz = x*j-y*i;
    const length = hypot(nx,ny,nz);
    if (length < 1e-8) return;
    const data = color.luminous ? lit : solid;
    const base = data.p.length/3;
    const vx = (cs*nx+sn*nz)/length, vy = ny/length, vz = (cs*nz-sn*nx)/length;
    for (const [px, py, pz] of v) {
      data.p.push(ox + px*cs + pz*sn, oy + py, oz + pz*cs - px*sn);
      if (data === solid) data.n.push(vx,vy,vz);
      data.c.push(color.r*k, color.g*k, color.b*k);
    }
    for(let q=2; q<v.length; q++) data.i.push(base,base+q-1,base+q);
  }
  function hull(a, b, color) {
    const n = a.length;
    for (let i=0; i<n; i++) {
      const j=(i+1)%n;
      face([a[i],a[j],b[j],b[i]],color);
    }
    face(a.reverse(),color,.63);
    face(b,color);
  }
  function section(x, y, z, w, d, cut) {
    const a=w/2, b=d/2, c=min(cut,a*.94,b*.94);
    if (!c) return [[x-a,y,z+b],[x+a,y,z+b],[x+a,y,z-b],[x-a,y,z-b]];
    return [[x-a+c,y,z+b],[x+a-c,y,z+b],[x+a,y,z+b-c],[x+a,y,z-b+c],
      [x+a-c,y,z-b],[x-a+c,y,z-b],[x-a,y,z-b+c],[x-a,y,z+b-c]];
  }
  function box(x,y,z,w,h,d,color,cut=0,topW=w,topD=d,lean=0) {
    hull(section(x,y,z,w,d,cut), section(x+lean,y+h,z,topW,topD,cut), color);
  }
  function drum(x,y,z,r,h,color,rt=r,n=12) {
    const a=[], b=[];
    for (let i=0;i<n;i++) {
      const t=TAU*i/n;
      a.push([x+r*sin(t), y, z+r*cos(t)]);
      b.push([x+rt*sin(t), y+h, z+rt*cos(t)]);
    }
    hull(a,b,color);
  }
  function beam(x,y,z,ex,ey,ez,w,d,color) {
    const dx=ex-x, dy=ey-y, dz=ez-z, len=hypot(dx,dy,dz), xy=hypot(dx,dy);
    if (len<.001) return;
    const ax=xy ? dy/xy : 1, ay=xy ? -dx/xy : 0;
    const bx = ay*dz/len, by=-ax*dz/len, bz=(ax*dy-ay*dx)/len;
    const cross = (x,y,z) => [[-1,1],[1,1],[1,-1],[-1,-1]].map(([i,j]) =>
      [x+(i*w*ax+j*d*bx)/2, y+(i*w*ay+j*d*by)/2, z+j*d*bz/2]);
    hull(cross(x,y,z),cross(ex,ey,ez),color);
  }
  function panel(x,y,z,w,h,color) {
    face([[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z]],color);
  }
  // Annular sectors lie in the XY plane. True front, back and inner walls.
  function arc(r,R,z,thick,a,b,n,color) {
    const f = z+thick/2, k = z-thick/2;
    const slice = t => {
      const u=cos(t),v=sin(t);
      return [[r*u,r*v,f],[R*u,R*v,f],[R*u,R*v,k],[r*u,r*v,k]];
    };
    let last=slice(a);
    if (b-a < TAU-.0001) face([...last].reverse(),color,.68);
    for (let i=1;i<=n;i++) {
      const next=slice(a+(b-a)*i/n);
      face([last[0],last[1],next[1],next[0]],color);
      face([last[1],last[2],next[2],next[1]],color,.9);
      face([last[2],last[3],next[3],next[2]],color);
      face([last[3],last[0],next[0],next[3]],color,.79);
      last=next;
    }
    if (b-a < TAU-.0001) face(last,color,.68);
  }
  draw({place,box,drum,beam,panel,arc,face});
  for (const data of [solid,lit]) {
    if (!data.i.length) continue;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(data.p,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(data.c,3));
    if (data===solid) geo.setAttribute('normal',new THREE.Float32BufferAttribute(data.n,3));
    geo.setIndex(data.i);
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo,data===solid ? surface : light);
    mesh.name = data===solid ? 'Harbour structure' : 'Navigation lights';
    mesh.matrixAutoUpdate=false;
    target.add(mesh);
  }
}

// Geometric naval stencils. Stroke ends are cut on a diagonal.
function stencil(g, code, cx, y, z, h, color) {
  const segments = ['012345','12','01643','01623','5612','05623','056432','012','0123456','056123'];
  let x=cx-(code.length-1)*h*.33;
  for (const digit of code) {
    for (const s of segments[+digit]) {
      const i=+s, horiz=i===0 || i===3 || i===6;
      const u = x+(horiz?0:i===1||i===2?.22:-.22)*h;
      const v = y+(horiz?(i===0?.94:i===3?.06:.5):(i===1||i===5?.72:.28))*h;
      const shape=[[-.21,0],[-.151,-.061],[.151,-.061],[.21,0],[.151,.061],[-.151,.061]];
      g.face(shape.map(([a,b])=>horiz?[u+h*a,v+h*b,z]:[u-h*b,v+h*a,z]),color);
    }
    x+=h*.66;
  }
}

function mast(g,x,y,z,h,wide=1) {
  g.drum(x,y,z,wide*1.6,h*.33,plate,wide,8);
  g.drum(x,y+h*.33,z,wide,h*.36,ivory,wide*.63,8);
  g.drum(x,y+h*.69,z,wide*.6,h*.31,hazard,wide*.24,6);
  g.box(x,y+h*.54,z,wide*6,wide*.65,wide*1.35,iron);
  g.box(x,y+h*.73,z,wide*2.7,wide*1.2,wide*1.8,iron);
  g.box(x,y+h,z,wide*1.1,wide*1.2,wide*1.1,amber);
}

function pontoon(g,w,d) {
  const {box,place}=g;
  box(0,SEA-5,0,w-16,12,d-16,iron,7,w-6,d-6);
  box(0,-38.2,0,w-5,1.6,d-5,ember,7);
  box(0,-36.6,0,w-6,5.8,d-6,plate,7,w-12,d-12);
  box(0,-30.8,0,w-1,3.5,d-1,grey,7);
  box(0,-27.3,0,w,1.3,d,iron,7);
  for (let i=0;i<4;i++) place(0,0,0,i*TAU/4,()=>{
    const L=i%2?d:w, z=(i%2?w:d)/2;
    const n=Math.floor((L-15)/10);
    for (let j=0;j<=n;j++) {
      const x = (j-n/2)*(L-18)/n;
      box(x,-39,z-2.1,2.5,11,3.25,j===0||j===n?hazard:iron);
      box(x,-27.4,z-.15,2.8,.76,.7,j%3 ? ice : amber);
    }
    box(0,-30,z-.38,L-19,.66,.5,plate);
    for(const sign of [-1,1]) box(sign*(L/2-10),DECK,z-3,4,2.2,3,zinc,.4);
  });
}

function bridge(g,x,y,z,w,d) {
  const {box,place,panel}=g;
  box(x,y,z,w*.73,5,d*.76,zinc,3,w,d);
  box(x,y+5,z,w+1,1.7,d+1,ivory,3.2);
  box(x,y+6.7,z,w-3,6.2,d-3,glass,3,w-1,d-1);
  box(x,y+12.9,z,w+2,1.8,d+2,chalk,3);
  box(x,y+14.7,z,w-2,1.5,d-2,plate,3);
  for(let i=0;i<4;i++) place(x,y,z,i*TAU/4,()=>{
    const L=(i%2?d:w)-9, h=(i%2?w:d)/2;
    panel(0,5.3,h+.6,L*.78,.64,ice);
    const n=max(2,Math.floor(L/4));
    for(let j=0;j<=n;j++) {
      const u=(j-n/2)*L/n;
      g.beam(u,6.65,h-1.39,u,13,h-.38,.52,.64,iron);
      if(j<n && j%4!==3) panel(u+L/n*.5,8.6,h-.94,L/n-.8,1.05,j%3?glass2:warm);
    }
  });
}

function tower(g,x,z,w,h,id,style=0) {
  const {place,box,panel,beam}=g, d=w*.9;
  place(x,DECK,z,0,()=>{
    box(0,0,0,w+10,11,d+10,zinc,4,w+3,d+3);
    box(0,11,0,w+4,3,d+4,iron,3);
    box(0,14,0,w,h-14,d,plate,3,w-3,d-3);
    box(0,h-8,0,w+2,5,d+2,iron,3);
    box(0,h-3,0,w-2,4,d-2,zinc,2);
    for(const side of [-1,1]) {
      box(side*w*.41,14,-d*.21,w*.26,h-9,d*.51,style?grey:chalk,1.7);
      box(side*w*.43,h*.17,d*.24,w*.24,h*.57,d*.52,grey,1.8,w*.2,d*.44);
      box(side*w*.56,h*.27,-d*.19,.84,h*.63,d*.25,plate);
      box(side*w*.58,h*.38,-d*.21,.4,h*.35,1.08,aqua);
    }
    for (const turn of [0,Math.PI]) place(0,0,0,turn,()=>{
      const f=d*.5, skin=style===2 ? hazard : chalk;
      box(-w*.12,15,f-.5,w*.61,h*.66,5,skin,1.3);
      box( w*.33,15,f-1,w*.16,h*.73,4,ivory,1);
      box( w*.215,15,f-1,w*.043,h*.75,2.8,iron);
      panel(w*.215,h*.27,f+.46,.59,h*.48,aqua);
      panel(-w*.13,h*.28,f+2.08,w*.5,1.7,style===2?chalk:hazard);
      panel(-w*.13,h*.28-1.7,f+2.08,w*.5,.58,iron);
      if(id) stencil(g,id,-w*.12,h*.385,f+2.12,w*.39,iron);
      for(let i=0;i<5;i++) panel(-w*.13,h*.65+i*1.37,f+2.08,w*.41,.65,plate);
      for(let j=0;j<3;j++) {
        const y=h*(.31+j*.16);
        box(w*.33,y,f+1.05,w*.17,.86,.8,j===2?hazard:iron);
      }
    });
    box(-w*.12,h*.66+15,d*.5-.5,w*.62,2,5.1,iron,1.2);
    box(0,h*.8,0,w+3,2,d+1,style?hazard:ivory,2);
    if(style!==1) {
      bridge(g,0,h-3,0,w+13,d+9);
      box(-w*.12,h+13,0,w*.63,5,d*.48,grey,1.4);
      mast(g,-w*.2,h+18,0,h*.24,1.28);
      mast(g,w*.41,h+13,-2,h*.135,.82);
      for (const side of [-1,1])
        beam(-w*.2,h+30,0,side*w*.48,h+13,-4,.29,.29,iron);
    } else {
      box(-w*.11,h+1,0,w*.69,7,d*.72,grey,2);
      box(0,h+8,0,w*.94,1.8,d*.8,ivory,1);
      mast(g,0,h+10,0,h*.29,.88);
    }
  });
}

function containers(g,x,z,rows,cols) {
  const stack=[chalk,ember,plate,hazard,zinc,glass2];
  for (let i=0;i<rows;i++) for(let j=0;j<cols;j++) {
    const u=x+(i-(rows-1)/2)*9.6,v=z+(j-(cols-1)/2)*4.15;
    const count=1+(3*i+5*j+Math.floor(i/2))%3;
    for(let k=0;k<count;k++) {
      const y=DECK+3.8*k;
      g.box(u,y,v,9.3,3.62,3.9,stack[(5*i+j+3*k)%6]);
      if(j===cols-1) {
        g.panel(u-2.9,y+1.94,v+1.99,2,.7,ivory);
        for(let r=0;r<4;r++) g.panel(u+4-r*1.24,y+.29,v+2,.24,3,iron);
      }
    }
  }
}

function controlIsland(g,id,tall) {
  pontoon(g,146,81);
  tower(g,-9,-7,37,tall,id);
  tower(g,-54,7,20,tall*.53,'',1);
  tower(g,41,-14,24,tall*.65,'',1);
  const h=DECK+tall*.36;
  g.box(17,h,-10,44,6.3,8,iron);
  g.box(17,h+.84,-10,44,3.4,8.3,grey);
  g.box(17,h+1.3,-5.74,44,1,1,aqua);
  g.beam(9,h-18,-9,30,h,-9,2.6,4.7,grey);
  bridge(g,-3,DECK,23,63,19);
  containers(g,46,19,4,5);
  mast(g,-61,DECK,-21,27,.83);
}

function crane(g,x,z,k) {
  const {box,beam}=g;
  g.place(x,DECK,z,0,()=>{
    const H=47*k;
    for(const side of [-1,1]) {
      const a=side*8*k;
      for(const end of [-1,1]) {
        beam(end*15*k,1,a,end*5*k,H,a,4*k,5*k,chalk);
        box(end*15*k,0,a,8*k,5*k,7*k,iron,.7);
        beam(end*7*k,H*.65,a,0,H+33*k,a*.55,2.8*k,3*k,hazard);
        beam(0,H+31*k,a*.55,end*(end>0?61:32)*k,H+6*k,a*.55,.51*k,.51*k,iron);
      }
      beam(0,H+31*k,a*.55,36*k,H+6*k,a*.55,.48*k,.48*k,iron);
      beam(-12*k,H*.35,a,12*k,H*.35,a,2.5*k,3*k,zinc);
      box(19*k,H,a*.55,110*k,5*k,2.4*k,hazard);
      box(19*k,H+5*k,a*.55,110*k,.8*k,2.5*k,ivory);
      box(19*k,H-.7*k,a*.55,110*k,.9*k,2.6*k,iron);
      for (const u of [36,46]) beam(u*k,H,a*.45,u*k,H-20*k,a*.45,.4*k,.4*k,iron);
    }
    box(0,H+30*k,0,5*k,3*k,13*k,grey);
    box(0,H+33*k,0,2*k,1.4*k,1.9*k,amber);
    box(72*k,H,0,4*k,6*k,11*k,ivory);
    box(-29*k,H-9*k,0,14*k,13*k,14*k,plate,1);
    box(-29*k,H+4*k,0,15*k,3*k,15*k,chalk,1);
    box(41*k,H-4*k,0,16*k,5*k,12*k,iron,1);
    box(41*k,H-20*k,0,14*k,3*k,9*k,gold,.6);
    box(41*k,H-26*k,0,15*k,6*k,8*k,glass2,.3);
    box(0,H-12*k,8*k,10*k,12*k,7*k,grey,1);
    box(0,H-9*k,8*k,10.3*k,4*k,7.3*k,glass,1);
  });
}

function terminal(g) {
  pontoon(g,160,86);
  crane(g,-34,-15,1.34);
  crane(g,15,19,.89);
  containers(g,-33,20,7,5);
  containers(g,39,-14,6,6);
  mast(g,69,DECK,-26,38,.9);
}

function refinery(g,scale) {
  pontoon(g,108,72);
  for(const x of [-33,0,33]) {
    const h=(x===-33?57:x===0?45:33)*scale;
    const y=DECK+h;
    g.drum(x,DECK,-6,15,h,zinc,15,16);
    g.drum(x,DECK+6,-6,15.1,h-10,chalk,15.1,16);
    g.drum(x,y-11,-6,15.23,3.1,hazard,15.23,16);
    g.drum(x,y,-6,15.1,4,zinc,10,16);
    g.drum(x,y+4,-6,10,2,iron);
    g.drum(x,y+6,-6,9,.8,ice);
    for (let i=0;i<6;i++) {
      const a=TAU*i/6;
      g.box(x+15*sin(a),DECK,-6+15*cos(a),1.6,h,1.6,plate);
    }
  }
  for (let i=0;i<3;i++) {
    const z=16+i*3.6;
    g.box(1,DECK+6,z,90,2.3,2.7,i===1?iron:grey,.43);
    for(const x of [-44,44]) g.box(x,DECK,z,2.3,8.3,2.7,plate,.45);
  }
  mast(g,-43,DECK,25,71*scale,.98);
}

function beacon(g,h,id) {
  pontoon(g,57,50);
  g.box(0,DECK,0,23,h,22,iron,3,15,14);
  for(const s of [-1,1]) {
    g.beam(s*14,DECK,0,s*8,h+DECK,0,7,16,chalk);
    g.beam(s*14,DECK,8.2,s*8,h+DECK,8.2,1.3,.6,hazard);
  }
  g.box(0,DECK+h*.56,0,23,22,17.4,grey,2.3);
  stencil(g,id,0,DECK+h*.56+4,8.85,13,iron);
  bridge(g,0,DECK+h-2,0,34,24);
  mast(g,0,DECK+h+14,0,32,.93);
  g.box(0,DECK+h+18,0,12,2,9,hazard,.7);
}

const AXIS = 55;
function relay(g) {
  const {place,box,arc,beam,panel}=g;
  pontoon(g,173,65);
  // The bearing is cradled by four paired buttresses. Leave open air underneath.
  for (const s of [-1,1]) {
    box(s*54,DECK,0,44,9,48,plate,4,39,45);
    box(s*54,DECK+9,0,41,2,47,ivory,3);
    box(s*54,DECK+11,0,37,2,44,hazard,3);
    box(s*54,DECK+13,0,36,5,42,iron,3);
    for(const j of [-1,1]) {
      const z=j*15;
      beam(s*69,-10,z,s*61,23,z,8,8,grey);
      beam(s*43,-10,z,s*61,23,z,10,9,chalk);
      beam(s*46,-9,z+j*4.6,s*60,17,z+j*4.6,1.65,.6,plate);
      beam(s*46,-9,z+j*4.98,s*59,15,z+j*4.98,.66,.24,aqua);
      beam(s*36,-11,z,s*48,6,z,4,5,iron);
      beam(s*67,-6,z+j*4.09,s*63,11,z+j*4.09,2,.51,hazard);
    }
    box(s*60,13,0,15,12,39,iron,2);
    box(s*60,16,0,16,5,40,grey,2);
    box(s*60,17,0,16.2,1,40.4,amber,2);
    box(s*77,DECK,0,7,15,34,grey,1.5);
    mast(g,s*77,-11,-11,s===1?41:29,.94);
    for(let i=0;i<5;i++) panel(s*54+(i-2)*5,-23,24.2,3.2,2.3,shadow);
  }
  bridge(g,0,DECK,17,54,17);
  for (const s of [-1,1]) box(s*23,-19,7,8,13,17,iron,1.5);
  place(0,AXIS,0,0,()=>{
    // Recessed steel barrel, internal busbars, armoured front and back rims.
    arc(57,69.8,0,16,0,TAU,96,iron);
    arc(69.7,71.4,0,5,0,TAU,96,plate);
    arc(56.1,57.2,0,2.25,0,TAU,96,aqua);
    for (const j of [-1,1]) {
      arc(57.8,59.2,j*8.25,1.1,0,TAU,96,aqua);
      arc(60.3,61.8,j*8.27,1.2,0,TAU,96,zinc);
      arc(69.8,72.1,j*6.65,3.4,0,TAU,96,grey);
      arc(70.5,71.6,j*4.25,1.6,0,TAU,96,aqua);
    }
    for(let i=0;i<24;i++) {
      const a=i*TAU/24, b=(i+1)*TAU/24;
      const clamp=i%6===2;
      const shell=clamp?hazard:i%3===0?grey:chalk;
      arc(61.6,71.02,0,18.4,a+.009,b-.009,4,shell);
      arc(66.6,71.6,0,19.8,a+.018,b-.018,4,clamp?hazard:ivory);
      arc(62.2,63.45,0,20,a+.023,b-.022,4,clamp?gold:zinc);
      arc(64,65.9,0,19.3,a+.035,a+.054,1,plate);
      arc(67.1,70.9,0,20.2,b-.045,b-.033,1,iron);
      if(i%3===0) {
        for(let m=0;m<4;m++) {
          const t=a+.073+m*.032;
          arc(67.6,70.5,0,20.2,t,t+.014,1,plate);
        }
      } else {
        arc(68.2,69.8,0,20.3,a+.067,b-.078,3,clamp?amber:iron);
        arc(68.64,69.38,0,20.55,a+.079,b-.09,3,clamp?ivory:ice);
      }
      // Radial ribs are split down the middle to reveal the outer light rail.
      for(const side of [-1,1]) {
        arc(70.2,72.9,side*7.5,8.3,a-.02,a+.02,1,plate);
        arc(59.5,61.1,side*9.15,1.66,a+.046,b-.046,4,iron);
      }
      if(clamp) {
        arc(59.8,74.1,0,23.5,a-.044,a+.044,2,iron);
        arc(62.1,74.8,0,24.45,a-.031,a+.031,2,hazard);
        arc(67.8,72.6,0,25.2,a-.018,a+.018,1,amber);
      }
    }
    // Twin auxiliary heat exchangers on the outside of the ring.
    for(const s of [-1,1]) {
      const x=s*71;
      box(x,-9,0,10,18,24,plate,1.9);
      box(x,-6.3,0,11,13,25,chalk,2);
      box(x,-3.5,0,11.6,7,25.6,hazard,2);
      for(let i=0;i<3;i++) panel(x+(i-1)*2,-2,12.9,1,4,iron);
    }
  });
}

function induction(g) {
  const {arc}=g;
  arc(51.1,53.9,0,5.5,0,TAU,96,plate);
  arc(50.4,51.4,0,3.3,0,TAU,96,aqua);
  for(let i=0;i<12;i++) {
    const a=i*TAU/12, b=(i+1)*TAU/12;
    arc(51.5,55.15,0,9,a+.022,b-.057,7,i%3===0?hazard:grey);
    arc(51.9,54.3,0,9.3,a+.051,b-.18,5,iron);
    arc(52.3,53.95,0,9.5,a+.071,b-.2,5,i%3===0?amber:ice);
    arc(48.6,52,0,7.8,b-.165,b-.059,2,iron);
    arc(46.7,49,0,4,b-.286,b-.049,4,i%3===0?ivory:zinc);
    arc(46.3,47.3,0,4.6,b-.268,b-.07,4,aqua);
  }
}

function orbit(g) {
  for(let i=0;i<3;i++) {
    const a=TAU*i/3;
    g.arc(43.1,44.1,0,1.55,a,a+1.89,25,aqua);
    g.arc(43.7,45.6,0,3.4,a,a+.92,13,iron);
    g.arc(42.6,45.7,0,4.7,a,a+.17,3,hazard);
    g.arc(43.2,45.1,0,5,a+.043,a+.129,2,amber);
  }
}

// Each site is bounded by a horizontal disk, including booms, antennas and
// swept parts. Check the entire loop, including any nearby return leg.
export function createPort(scene,trackLength,sample) {
  const surface = new THREE.MeshStandardMaterial({
    vertexColors:true, roughness:.64, metalness:.21
  });
  const light = new THREE.MeshBasicMaterial({vertexColors:true});
  const port=new THREE.Group();
  port.name='Riftline · Offshore works';
  scene.add(port);
  const road=[], islands=[], moving=[];
  const n=Math.ceil(trackLength/6);
  for(let i=0;i<n;i++) {
    const p=sample(i*trackLength/n).pos;
    road.push([p.x,p.z]);
  }
  function room(x,z,r) {
    const safe=(r+37)**2;
    for(const [a,b] of road) if((x-a)**2+(z-b)**2<safe) return false;
    for(const [a,b,R] of islands) if((x-a)**2+(z-b)**2<(r+R+23)**2) return false;
    return true;
  }
  function mount(name,x,z,yaw,r,draw) {
    islands.push([x,z,r]);
    const group=new THREE.Group();
    group.name=name;
    group.position.set(x,0,z);
    group.rotation.y=yaw;
    build(group,surface,light,draw);
    port.add(group);
    return group;
  }
  function front(name,x,z,yaw,r,draw) {
    for(let j=0;j<14;j++) {
      const X=x+Math.sign(x)*j*9;
      if(room(X,z,r)) return mount(name,X,z,yaw,r,draw);
    }
  }
  const station=front('Induction relay',136,-225,-.69,94,relay);
  if(station) {
    for(const [name,draw,speed,z] of [['Inner bearing',induction,.21,0],['Collector',orbit,-.33,-3]]) {
      const rotor=new THREE.Group();
      rotor.position.set(0,AXIS,z);
      rotor.name=name;
      build(rotor,surface,light,draw);
      station.add(rotor);
      moving.push([rotor,speed]);
    }
  }
  front('Control 07',-135,-249,.56,85,g=>controlIsland(g,'07',146));
  function site(name,u,side,distance,r,draw) {
    for(const extra of [0,28,65,121]) for(const step of [0,-42,58,-93]) {
      const {pos,right,dir}=sample(trackLength*u+step);
      const v=hypot(right.x,right.z);
      if(v<.001) continue;
      const x=pos.x+side*(distance+extra)*right.x/v;
      const z=pos.z+side*(distance+extra)*right.z/v;
      if(!room(x,z,r)) continue;
      const yaw=Math.atan2(-side*right.x/v-.73*dir.x,-side*right.z/v-.73*dir.z);
      mount(name,x,z,yaw,r,draw);
      return;
    }
  }
  site('South cargo',.101,-1,188,94,terminal);
  site('Platform 14',.154,1,139,39,g=>beacon(g,133,'14'));
  site('Offshore works',.209,-1,225,67,g=>refinery(g,1.5));
  site('Control 18',.276,1,177,85,g=>controlIsland(g,'18',184));
  site('Outer harbour',.328,-1,301,94,terminal);
  site('Platform 22',.398,-1,117,39,g=>beacon(g,96,'22'));
  site('Storage basin',.455,1,151,67,g=>refinery(g,.86));
  site('West cargo',.516,-1,158,94,terminal);
  site('Platform 30',.572,1,108,39,g=>beacon(g,74,'30'));
  site('Control 32',.643,-1,216,85,g=>controlIsland(g,'32',128));
  site('South basin',.703,1,154,67,g=>refinery(g,1.2));
  site('Platform 40',.756,-1,138,39,g=>beacon(g,126,'40'));
  site('East cargo',.824,1,177,94,terminal);
  site('Control 48',.896,-1,231,85,g=>controlIsland(g,'48',159));
  site('Platform 51',.958,1,122,39,g=>beacon(g,82,'51'));
  return function update(timeSeconds) {
    for(const [rotor,speed] of moving) rotor.rotation.z=timeSeconds*speed;
  };
}
