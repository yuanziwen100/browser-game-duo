import assert from 'node:assert/strict';
import {Mission} from '../src/game.js';
import {models,houses,roofs,solidAt,supportAt,surfaceAt,worldRay} from '../src/layout.js';
import {library} from '../src/foley.js';

assert.equal(models.length,3);
for(const level of [0,1,2]){
 const g=new Mission(level,()=>{},2);
 assert.equal(g.stat.zoom,4);
 g.advance(.4,{aim:true});
 assert.equal(g.p.aim,1);g.advance(.3,{aim:true,fire:true});
 assert.equal(g.score.casts,1);assert.equal(g.p.charge,5);
 g.owned.fill(true);g.install(0,0);assert.equal(g.stat.zoom,6);
 assert(g.cycle(1));g.advance(.5);assert.equal(g.kind,0);
 assert(g.cycle(-1));g.advance(.5);assert.equal(g.kind,2);assert.equal(g.p.charge,5);
 assert(g.reload());g.advance(g.stat.refill+.02);assert.equal(g.p.charge,6);
 for(let i of [0,2])Object.assign(g.ammo[i],{count:0,reserve:0});
 g.sync();g.advance(.56);assert.equal(g.kind,1);
}
const events=[],g=new Mission(1,e=>events.push(e)),p=g.p;g.foes=[];
function reset(x,y,z,yaw=0){
 g.resetPlayer();Object.assign(p,{x,y,z,eye:y+1.633,yaw});events.length=0
}
assert.equal(houses.length,21);
for(const h of houses){
 const roof=h.sheet;
 for(let side of [-1,1]){
  const x=h.direction?(side<0?roof.l+.14:roof.r-.14):h.x;
  const z=h.direction?h.z:(side<0?roof.n+.14:roof.f-.14);
  const y=Math.max(...roofs.filter(s=>s.covers(x,z)).map(s=>s.height(x,z)));
  assert.equal(supportAt(x,y,z),y);
  assert.equal(surfaceAt({x,y,z}),'metal');
  const hit={};const drop=worldRay(x,y+.33,z,0,-1,0,.4,'',hit);
  assert(Math.abs(drop-.33)<.001,'sheet '+h.idx+' '+side+' '+drop);
  assert.equal(hit.surface,'metal')
 }
}
// Two perpendicular slopes and the overhanging metal lip can be traversed without
// needing frame-perfect jumps. Walk the ridge, then leave the roof deliberately.
for(const [x,z,yaw] of [[-16.4,11.84,0],[-2.04,-4.7,Math.PI/2]])for(const fps of [24,60,144]){
 reset(x,0,z,yaw);
 for(const type of ['awning','roof']){
  const hint=g.climbHint();assert.equal(hint?.material,type);
  g.jump();assert(p.climb);
  for(let i=0;i<2*fps;i++){g.advance(1/fps);assert(!solidAt(p.x,p.y,p.z,.319))}
  assert(p.grounded);assert.equal(p.y,hint.to.y);
  g.advance(2);assert.equal(p.y,hint.to.y);
  assert.equal(surfaceAt(p),'metal')
 }
 let high=p.y;
 for(let i=0;i<fps*1.1;i++){
  g.advance(1/fps,{mz:1});
  assert(p.grounded,'lost contact on slope at '+fps);high=Math.max(high,p.y)
 }
 assert(high>p.y+.18);assert(events.some(e=>e.type==='step'&&e.ground==='metal'));
 g.jump();g.advance(.89);assert(p.grounded);assert(p.y>2.7);
 g.advance(.9,{mz:1});g.advance(1);assert(p.y<2.6);
}
reset(-16.4,0,10.27);g.jump();g.advance(1);assert.equal(p.y,0);
reset(0,0,27.5);g.advance(1.2,{mz:1});const strides=events.filter(e=>e.type==='step');
assert(strides.length>=3&&strides.every(e=>e.ground==='mud'));
reset(0,0,31);g.advance(.8,{mz:1});assert(events.some(e=>e.type==='step'&&e.ground==='wood'));
reset(0,0,24);g.jump();g.advance(.38,{mz:1});assert(!events.some(e=>e.type==='step'));
reset(3.51,0,23.55);g.advance(.7,{mz:1});events.length=0;g.advance(2,{mz:1});
assert(!events.some(e=>e.type==='step'));
const bank=library({sampleRate:24000,createBuffer:(n,N)=>{
 const data=Array.from({length:n},()=>new Float32Array(N));return {getChannelData:i=>data[i]}
}});
assert.equal(bank.burst.length,3);
for(const ground of ['mud','wood','metal','stone','cloth']){
 const tracks=bank.steps[ground];assert.equal(tracks.length,5);
 for(const track of tracks)for(const ch of [0,1]){
  const a=track.getChannelData(ch);assert(a.every(Number.isFinite));
  const power=a.reduce((s,v)=>s+v*v,0)/a.length;
  assert(power>.00025&&power<.12)
 }
}
console.log('PASS L3, roof edges, slopes and traversal at 24/60/144 fps, footsteps and stereo sound banks');
