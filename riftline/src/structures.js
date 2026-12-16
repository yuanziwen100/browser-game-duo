import * as THREE from 'three';

// Track furniture for RIFTLINE. Local axes are right, road normal, and rear.
const {cos,sin,abs,PI,min,max}=Math;
const C=x=>new THREE.Color(x);
const lamp=(r,g,b)=>Object.assign(new THREE.Color(r,g,b),{lit:true});
const coal=C(0x0a1721),dark=C(0x182b37),steel=C(0x405261),zinc=C(0x75858e),
  pale=C(0xbac2c2),white=C(0xe7e2d8),orange=C(0xed570d),gold=C(0xff9220);
const cyan=lamp(.036,2.42,3.42), ice=lamp(.65,2.35,2.69), warm=lamp(3.55,.635,.017),
  yellow=lamp(4.76,1.49,.033),blue=lamp(.07,.48,.72),peach=lamp(2.11,.96,.283);
const mix=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);

function frameMatrix(f){
  return new THREE.Matrix4().makeBasis(f.right,f.up,f.dir.clone().negate()).setPosition(f.pos);
}
function point(f,x,y,z=0){
  return [f.pos.x+f.right.x*x+f.up.x*y-f.dir.x*z,
    f.pos.y+f.right.y*x+f.up.y*y-f.dir.y*z,f.pos.z+f.right.z*x+f.up.z*y-f.dir.z*z];
}

// Shared dynamic-free geometry builder. Each independently culled group has
// one material for painted metal and one for the light strips.
function batch(){
  const bucket=()=>({p:[],i:[],c:[]});
  const hull=bucket(),lights=bucket();
  function face(points,color,k=1){
    const a=color.lit?lights:hull,base=a.p.length/3;
    for(const p of points) {
      a.p.push(p[0],p[1],p[2]);a.c.push(color.r*k,color.g*k,color.b*k);
    }
    for(let j=2;j<points.length;j++)a.i.push(base,base+j-1,base+j);
  }
  function bridge(a,b,c,cap=true) {
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      face([a[i],a[j],b[j],b[i]],c,i%2?1:.82);
    }
    if(cap){face(a,c,.88);face(b,c)}
  }
  function plate(x,y,z,w,h,c) {
    face([[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]],c);
  }
  function box(x,y,z,w,h,d,color,lean=0){
    const corners=(x,y)=>[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]];
    bridge(corners(x-lean/2,y-h/2),corners(x+lean/2,y+h/2),color);
  }
  function beam(x,y,x2,y2,z,width,depth,c) {
    const dx=x2-x,dy=y2-y,k=width/(2*Math.hypot(dx,dy));
    const cap=(a,b)=>[[a-dy*k,b+dx*k,z-depth/2],[a+dy*k,b-dx*k,z-depth/2],
      [a+dy*k,b-dx*k,z+depth/2],[a-dy*k,b+dx*k,z+depth/2]];
    bridge(cap(x,y),cap(x2,y2),c);
  }
  // A ring is a true annular volume. The front, back and two cylindrical
  // walls are separate faces, so it also reads in silhouette from the side.
  function arc(y,rx,ry,thickness,z,depth,start,end,segments,color,closed=true){
    function cross(t) {
      const x=cos(t),h=sin(t);
      return [[x*rx,y+h*ry,z+depth/2],[x*(rx+thickness),y+h*(ry+thickness),z+depth/2],
        [x*(rx+thickness),y+h*(ry+thickness),z-depth/2],[x*rx,y+h*ry,z-depth/2]];
    }
    let a=cross(start);
    if(closed)face(a,color,.62);
    for(let i=1;i<=segments;i++){
      const b=cross(start+(end-start)*i/segments);
      for(let j=0;j<4;j++){
        const k=(j+1)%4;
        face([a[j],a[k],b[k],b[j]],color,j===3?.66:1);
      }
      a=b;
    }
    if(closed)face(a,color,.62);
  }
  function add(target,materials,name,instances,limit=Infinity){
    if(instances&&!instances.length)return;
    [hull,lights].forEach((data,i)=>{
      if(!data.i.length)return;
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(data.p,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(data.c,3));
      g.setIndex(data.i);
      if(i===0)g.computeVertexNormals();
      g.computeBoundingSphere();
      const total=instances?instances.length:1;
      for(let a=0;a<total;a+=limit){
        const count=min(limit,total-a);
        const mesh=instances?new THREE.InstancedMesh(g,materials[i],count):new THREE.Mesh(g,materials[i]);
        if(instances){
          for(let j=0;j<count;j++)mesh.setMatrixAt(j,instances[j+a]);
          mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
        }
        mesh.name=name+(i?' / light':' / alloy');target.add(mesh);
      }
    });
  }
  return {face,bridge,box,beam,arc,plate,add};
}

// Three race displays share one atlas. The alternating square fields are
// part of the luminous matrix, not painted on the road.
function displayAtlas(){
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=1024;
  const ctx=canvas.getContext('2d');
  for(let gate=0;gate<3;gate++){
    ctx.save();ctx.translate(0,gate*340);
    ctx.fillStyle='#07151d';ctx.fillRect(0,0,2048,340);
    const label=gate===0?'RIFTLINE':'0'+gate;
    ctx.save();
    ctx.translate(1024,248);
    ctx.transform(1,0,-.19,1,0,0);
    ctx.fillStyle='#effbff';ctx.textAlign='center';
    ctx.font='900 244px "Arial Black",Arial,sans-serif';
    const width=ctx.measureText(label).width;
    ctx.scale((gate?470:1235)/width,1);
    ctx.fillText(label,-24,0);
    ctx.restore();
    const size=46;
    for(let side of [-1,1]){
      const edge=side<0?54:1994;
      if(gate===0){
        for(let i=0;i<6;i++)for(let j=0;j<6;j++){
          if((i+j)%2!==0)continue;
          ctx.fillStyle=(i===5)?'#6bdbf4':'#e6edf0';
          ctx.fillRect(edge-side*i*size,32+j*size,-side*size,size);
        }
      } else {
        for(let i=0;i<5;i++){
          const x=edge-side*(106+i*104);
          ctx.fillStyle=i===4?'#f5fbff':'#50ecff';
          ctx.beginPath();ctx.moveTo(x,63);ctx.lineTo(x+side*62,63);
          ctx.lineTo(x-side*38,273);ctx.lineTo(x-side*100,273);ctx.closePath();ctx.fill();
        }
      }
    }
    ctx.fillStyle='#03132345';
    for(let j=0;j<340;j+=5)ctx.fillRect(0,j,2048,1);
    ctx.restore();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  return map;
}

export function createStructures(scene,length,sample,curve) {
  const root=new THREE.Group();
  root.name='RIFTLINE / course structures';scene.add(root);
  const metal=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.52,roughness:.418,
    side:THREE.DoubleSide,envMapIntensity:.94});
  const lit=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  const mats=[metal,lit];
  const led=typeof document==='undefined'?null:new THREE.MeshBasicMaterial({map:displayAtlas(),toneMapped:false});
  const beacons=batch(),beaconInstances=[];
  const beaconLight=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  beacons.box(0,0,0,.255,.413,.255,warm);
  const gateDistances=[0,length*.34,length*.74];
  function gate(s,idx){
    const gate=new THREE.Group(),f=sample(s),m=frameMatrix(f);
    gate.matrix.copy(m);gate.matrixAutoUpdate=false;
    gate.name=idx?'Timing ring 0'+idx:'Start / finish';root.add(gate);
    const {box,arc,beam,plate,add}=batch();
    const main=idx===0, y=main?7.8:5.58, r=main?16:15.15, h=main?15.7:11.6;
    const a=main?-.58:-.52,b=PI-a,n=main?30:24;
    const band=(d,w,z,depth,start,end,count,c)=>arc(y,r+d,h+d,w,z,depth,start,end,count,c);
    band(.1,2.54,0,2.46,a,b,n*2,dark);
    band(.59,1.94,.35,2.82,a,b,n*2,steel);
    band(.05,.43,.076,3.26,a,b,n*2,coal);
    band(2.49,.25,0,2.92,a,b,n*2,zinc);
    band(.62,.185,1.817,.12,a,b,n*2,blue);
    for(let i=0;i<n;i++){
      const start=a+(b-a)*i/n,end=a+(b-a)*(i+1)/n;
      const intense=i%6===2;
      band(.913,1.493,1.826,.38,start+.009,end-.009,3,intense?orange:i%3===1?zinc:pale);
      band(1.645,.082,2.031,.08,start+.016,end-.016,3,steel);
      band(.529,.378,1.828,.254,start+.011,end-.011,3,intense?warm:cyan);
      band(-.003,.132,.905,.643,start+.012,end-.012,3,intense?warm:ice);
      if(i%3===1) {
        band(1.069,1.144,2.069,.21,start+.019,end-.032,3,coal);
        for(let j=0;j<4;j++){
          const u=start+.023+(end-start-.06)*j/4;
          band(1.247,.753,2.193,.065,u,u+.008,1,warm);
        }
      }
      if(main) {
        band(2.179,.082,2.064,.128,start+.02,end-.02,3,white);
        band(.119,2.57,2.052,.47,start-.005,start+.005,1,steel);
        band(2.677,.172,-.404,.243,start+.011,end-.011,3,orange);
        band(2.681,.321,.6,.43,start+.009,start+.032,1,coal);
      }
    }
    const py=main?16.41:12.96,w=main?19.94:15.08,hh=w/6.025;
    box(0,py,1.46,w+.82,hh+.76,1.26,coal);
    box(0,py+hh/2+.413,1.358,w+1.207,.278,1.412,zinc);
    box(0,py-hh/2-.372,1.56,w+.64,.307,1.266,steel);
    box(0,py-hh/2-.552,1.72,w+.71,.157,.913,cyan);
    if(led){
      const g=new THREE.PlaneGeometry(w,hh);
      const uv=g.getAttribute('uv');
      for(let i=0;i<uv.count;i++)uv.setY(i,1-(340*idx+2+(1-uv.getY(i))*336)/1024);
      const display=new THREE.Mesh(g,led);
      display.name='Race display 0'+idx;display.position.set(0,py,2.114);gate.add(display);
    }else {
      plate(0,py,2.114,w,hh,coal);
    }
    for(const sign of [-1,1]){
      const x=r+2.091;
      const post=(p,cy,z,bw,bh,bd,c,lean=0)=>box(sign*p,cy,z,bw,bh,bd,c,sign*lean);
      const tie=(x1,y1,x2,y2,z,bw,bd,c)=>beam(x1*sign,y1,x2*sign,y2,z,bw,bd,c);
      // Gantry truss, attached to the arch well above the driving envelope.
      const anchor=Math.sqrt(1-((py-y)/h)**2)*r+.64;
      post((w/2+anchor)*.5,py,.53,anchor-w/2+.71,1.626,1.827,dark);
      post((w/2+anchor)*.5,py-.63,1.576,anchor-w/2+.83,.182,.315,cyan);
      tie(w/2,py+1.45,anchor+.2,py-.526,1.73,.432,.45,zinc);
      tie(w/2,py-1.05,anchor+.5,py+1.32,1.503,.317,.454,steel);
      post(w/2+.269,py,2.089,.39,hh+.48,.34,orange);
      for(let i=0;i<2;i++){
        const u=(.16+i*.155)*w,v=y+h*Math.sqrt(1-(u/r)**2);
        post(u,(v+py+hh*.5)/2,.658,.192,v-py-hh*.5+.44,.272,steel);
      }
      // Split vertical piers with service platforms and illuminated ducts.
      const top=main?21.8:15.47;
      post(x,top*.5-2.1,0,3.027,top+4.2,5.18,dark);
      post(x*.5,-2.871,0,x+4.308,1.659,5.741,steel);
      post(x*.5,-3.897,0,x+4.509,.459,6.063,dark);
      tie(9.68,-2.008,x-.682,-5.613,.106,1.414,3.201,zinc);
      post(x-.701,-4.754,.063,1.907,2.14,3.614,dark);
      post(x+.457,top*.5+.317,1.29,2.309,top+1.02,3.089,steel);
      post(x+1.773,top*.5-.904,.18,.632,top+1.629,4.049,zinc);
      post(x+.788,top*.5,2.93,.421,top,.51,coal);
      tie(x-3.726,-2.922,x-.583,6.709,2.238,1.539,2.281,pale);
      tie(x-3.77,-2.922,x-.627,6.709,3.394,.204,.18,orange);
      post(x-1.776,1.659,1.479,2.809,8.319,3.911,dark);
      post(x-.983,5.421,2.346,1.745,3.097,2.128,pale,-.672);
      post(x-1.15,2.689,3.751,1.082,1.923,.387,steel);
      for(let j=0;j<(main?5:4);j++){
        const v=2.66+j*3.87;
        post(x+1.56,v,2.471,.9,3.088,.885,j===1?orange:pale);
        post(x+.788,v,3.196,.127,2.955,.11,j%2?warm:ice);
        post(x-.423,v,2.963,.56,3.187,.481,coal);
        post(x-.397,v,3.219,.124,2.496,.106,warm);
        post(x+1.08,v+1.839,1.346,2.449,.191,3.616,steel);
        if(main)for(let k=0;k<4;k++)post(x+1.552,v-.971+k*.628,2.942,.563,.139,.086,dark);
      }
      for(const v of [top*.462,top-.445]){
        post(x+.798,v,0,4.177,.432,6.82,steel);
        post(x+.954,v+.759,3.286,4.414,.093,.118,zinc);
        for(let k=0;k<5;k++)post(x-1.08+k*1.029,v+.437,3.286,.074,.733,.085,zinc);
        post(x+1.174,v-.239,3.338,1.819,.15,.142,ice);
      }
      post(x,top+.73,0,2.406,1.47,2.874,zinc);
      post(x-.547,top+2.114,0,.172,3.742,.218,steel);
      post(x+1.384,top+1.198,-.538,.128,2.757,.154,steel);
      beaconInstances.push(m.clone().multiply(new THREE.Matrix4().makeTranslation(sign*(x-.547),top+4.138,0)));
    }
    add(gate,mats,'Portal');
  }
  gateDistances.forEach(gate);
  beacons.add(root,[metal,beaconLight],'Signal beacons',beaconInstances);

  // Repeated steel ribs are instanced; the roof and horizontal runners are
  // continuous indexed strips swept along the actual banked centreline.
  function gallery(a,b,open){
    const start=length*a,end=length*b;
    const count=max(4,Math.round((end-start)/(open?18:15))),stride=(end-start)/count;
    const {arc,box,beam,add}=batch(),ribs=[];
    const ink=open?warm:cyan;
    const crown=(delta,t,z,d,u,v,n,c)=>arc(5.1,14.22+delta,7.137+delta,t,z,d,u,v,n,c);
    crown(0,.926,0,1.052,0,PI,24,dark);
    crown(.21,.688,.521,.271,0,PI,24,steel);
    crown(.024,.16,.597,.213,0,PI,24,blue);
    for(let i=0;i<12;i++){
      const u=i*PI/12+.013,v=(i+1)*PI/12-.013;
      crown(.348,.492,.682,.089,u,v,3,i%6===1||i%6===4?orange:zinc);
      if(i%6!==2&&i%6!==3) crown(-.063,.209,.697,.087,u+.012,v-.012,3,i%6===0||i%6===5?ink:ice);
    }
    for(const s of [-1,1]){
      box(s*14.598,1.861,0,1.137,7.133,1.25,dark);
      beam(s*10.031,-2.63,s*14.876,-1.298,0,.973,1.313,dark);
      box(s*14.607,2.973,.539,.906,4.472,.34,pale);
      box(s*14.08,3.791,.447,.16,2.713,.694,ink);
      box(s*14.604,4.763,.756,.852,.416,.154,orange);
      box(s*14.903,1.589,.119,2.277,.627,1.753,steel);
      beam(s*13.793,5.069,s*12.383,8.645,.048,.606,1.228,steel);
      beam(s*13.634,5.112,s*12.244,8.632,.68,.179,.152,ink);
      box(s*8.096,11.274,0,.784,1.369,1.079,steel);
      box(s*8.096,10.597,.342,.733,.164,.502,ice);
    }
    for(let j=0;j<=count;j++)ribs.push(frameMatrix(sample(start+stride*j)));
    add(root,mats,open?'West gallery ribs':'East gallery ribs',ribs,10);
    for(let k=0;k<count;k+=9){
      const B=batch(),last=min(k+9,count);
      for(let j=k;j<last;j++){
        const pos=start+stride*j;
        const f1=sample(pos),f2=sample(pos+stride*.5),f3=sample(pos+stride);
        for(const [left,right] of [[f1,f2],[f2,f3]]){
          for(const s of [-1,1]){
            const strip=(x,y,x1,y1,c,d0=0,d1=1)=>{
              const p=point(left,x*s,y),q=point(right,x*s,y),u=point(left,x1*s,y1),v=point(right,x1*s,y1);
              B.face([mix(p,q,d0),mix(p,q,d1),mix(u,v,d1),mix(u,v,d0)],c);
            };
            // Side windows admit the sky and hills between the cross-braces.
            strip(14.556,1.214,14.556,2.392,steel);
            strip(14.488,2.094,14.488,2.21,ink);
            strip(14.522,4.592,14.467,6.019,dark);
            strip(14.366,4.863,14.36,5.166,zinc);
            strip(14.29,5.237,14.29,5.346,ice,.065,.876);
            strip(14.467,6.016,12.255,9.596,steel,.028,open?.273:.947);
            strip(12.249,9.574,9.179,11.219,open?steel:dark,.021,open?.313:.968);
            strip(13.438,7.564,13.082,7.937,dark);
            strip(13.364,7.56,13.23,7.681,ink,.106,.879);
            strip(9.178,11.217,6.587,12.403,steel,.032,open?.321:.951);
            strip(8.643,10.683,7.704,10.79,coal);
            strip(8.394,10.628,7.986,10.641,ice,.093,.888);
            if(!open){
              strip(6.587,12.403,1.272,12.94,j%3?dark:steel,.033,.968);
              strip(1.266,12.891,1.26,12.246,coal);
              strip(1.236,12.233,1.456,12.238,blue);
              strip(15.184,2.353,15.178,4.798,zinc,.094,.146);
            } else {
              strip(6.654,12.427,.019,13.012,dark,.031,.271);
              strip(4.597,12.013,4.116,12.103,steel);
              strip(4.486,11.986,4.353,12.012,warm,.119,.78);
            }
          }
        }
        // Diagonal cut-outs are intentionally open to sunlight.
        for(const s of [-1,1]){
          const q=(f,y)=>point(f,s*14.744,y);
          const lo=j%2?4.343:2.208,hi=j%2?2.208:4.343;
          B.face([q(f1,lo),q(f2,hi),q(f2,hi+.328),q(f1,lo+.328)],zinc);
          B.face([q(f2,hi),q(f3,lo),q(f3,lo+.328),q(f2,hi+.328)],zinc);
        }
      }
      B.add(root,mats,'Gallery span '+k);
    }
  }
  gallery(.40,.48,false);
  gallery(.81,.86,true);

  // Locate the strongest sustained bends, then apply a spatial exclusion
  // radius. Each chevron points to the apex, from the outside of the turn.
  const diff=(a,b)=>min(abs(a-b),length-abs(a-b));
  const candidates=[];
  for(let s=10;s<length;s+=12){
    const t=s/length;
    if((t>.397&&t<.485)||(t>.807&&t<.865)||gateDistances.some(d=>diff(d,s)<48))continue;
    const k=(curve(s-18)+curve(s)*2+curve(s+18))*.25;
    if(abs(k)>.00223)candidates.push({s,k});
  }
  candidates.sort((a,b)=>abs(b.k)-abs(a.k));
  const boards=[];
  for(const {s,k} of candidates){
    if(boards.some(o=>diff(o.s,s)<(o.k*k>0?139:96)))continue;
    boards.push({s,k});
    if(boards.length>=max(12,Math.round(length/209)))break;
  }
  for(const turn of [-1,1]){
    const B=batch(),instances=[];
    const {box,plate,face,beam}=B;
    for(const {s,k} of boards){
      if(Math.sign(k)!==turn)continue;
      const base=frameMatrix(sample(s));
      base.multiply(new THREE.Matrix4().makeTranslation(-turn*17.89,3.674,0));
      base.multiply(new THREE.Matrix4().makeRotationY(turn*.581));
      instances.push(base);
    }
    box(0,0,0,10.394,3.103,.464,steel);
    box(turn*3.81,-5.158,0,15.97,.577,.967,dark);
    beam(-turn*3.54,-5.09,turn*5.93,-6.475,.09,.409,.794,steel);
    box(turn*7.89,-6.274,0,4.511,.639,1.164,dark);
    box(0,0,.22,10.18,2.943,.261,coal);
    for(const s of [-1,1]) {
      box(s*3.42,-2.899,-.109,.449,4.299,.67,dark);
      box(s*3.42,-1.892,.1,.623,.913,.828,zinc);
      box(s*3.42,-1.91,.534,.388,.412,.069,warm);
      box(0,s*1.471,.376,10.212,.111,.112,zinc);
      plate(0,s*1.328,.371,9.995,.05,warm);
      box(s*5.063,0,.23,.191,2.702,.319,orange);
      beam(s*.003,-1.448,s*3.45,-3.443,-.125,.274,.366,steel);
      for(let j=0;j<4;j++)plate(s*4.75,-.939+j*.624,.365,.218,.297,warm);
    }
    for(let i=0;i<4;i++){
      const x=(i-1.5)*2.206;
      const p=(u,y,z=.394)=>[x+turn*u,y,z];
      for(const f of [-1,1]){
        face([p(-1.008,f*1.121),p(.026,f*1.121),p(1.045,0),p(-.019,0)],yellow);
        face([p(-.169,f*1.12,.406),p(.026,f*1.12,.406),p(1.045,0,.406),p(.841,0,.406)],peach);
      }
    }
    B.add(root,mats,turn>0?'Right turn':'Left turn',instances);
  }
  return function update(timeSeconds=0){
    const flash=Math.pow(.5+.5*Math.cos(timeSeconds*4.7),10);
    beaconLight.color.setScalar(.43+flash*1.61);
  };
}
