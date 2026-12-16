import {length,curve,pads} from './track.js';
import {createRace} from './race.js';
import assert from 'node:assert/strict';
const types=['straight','hold','tap16','tap23','tap28','tap35','perfect','wall','zigzag'];
const dt=1/120;
const all = pads;
function run(difficulty,kind,detailed){
 const counts={hit:0,pass:0,pad:0,boost:0,lap:0};
 const race=createRace(length,curve,pads,difficulty,(name,x)=>{
   assert(name in counts);counts[name]++;if(detailed) console.log(race.time.toFixed(2),name,(x??0).toFixed(2),Math.round(race.cars[0].s));
 });
 const p=race.cars[0],u={gas:true,boost:false,steer:0,brake:false};
 let peak=0,cruise=0,cs=0,meter=0,vCount=0,near=0;
 const prev=Array(6).fill(0);
 const aim=Number(kind.slice(3));
 const controlStep=kind==='tap16'?31:kind==='tap23'?25:kind==='tap28'?21:16;
 let n=0;
 for(;n<25000&&!race.finished;n++){
   const pad=all[p.padIndex];if(!kind.startsWith('tap')) u.boost=!['straight','wall'].includes(kind);
   if(kind==='perfect'){
     let want=pad && pad.s-p.s<215 ? pad.x:0;
     u.steer=Math.min(1,Math.max(-1,(want-p.x)*.26-p.vx*.03+curve(p.s)*p.v*p.v*.072/20));
     u.boost=(p.firing || (p.energy>.45 && (!pad || pad.s-p.s>120)) || p.s>length-370);
   } else if (kind.startsWith('tap') && !(n%controlStep)){
     let want=0;
     if(pad && pad.s-p.s<165 && pad.s-p.s>-8 && (p.padIndex*31)%38 < aim) want=pad.x;
     const delta=want-p.x-p.vx*.16;
     u.steer=Math.abs(delta)>1.9? Math.sign(delta):0;
     u.boost=kind==='tap16'||kind==='tap23' ? (Math.sin(race.time*.6)>.1) : true;
   } else if(kind==='wall') u.steer=1;
   else if(kind==='zigzag') u.steer=Math.sin(race.time*3)>0?-1:1;
   race.step(dt,u);
   for(const c of race.cars){
      assert(Number.isFinite(c.v+c.x+c.s+c.steer+c.vx+c.boost+c.energy));
      assert(c.s>=prev[c.id]);prev[c.id]=c.s;
      assert(c.energy>=0&&c.energy<=1&&c.boost>=0&&c.boost<=1&&Math.abs(c.steer)<=1&&Math.abs(c.x)<=10.0001&&c.v>=0&&c.v<=147.00001);
      if(c.id===0 && c.v>peak) peak=c.v;
      if(c.id===0 && c.boost<.05 && race.time>5) {cruise+=c.v;cs++;}
      if(c.id!==0 && Math.abs(c.s-p.s)<165)near++;
      if(c.id===0&&c.v>135)vCount++;
   }
 }
 assert(race.finished && race.rank>=1 && race.rank<=6);
 assert.equal(race.time,p.finishTime);
 assert.equal(p.laps.length,1);assert(Math.abs(p.laps[0]-p.finishTime)<1e-8);
 assert.equal(counts.lap,0); assert(counts.pad<=19);assert.equal(p.s,length);
 const snapshot=JSON.stringify(race);
 race.step(dt,u);assert.equal(JSON.stringify(race),snapshot);
 return [difficulty,kind,race.rank,race.time.toFixed(2),p.laps[0].toFixed(1),counts.pad,counts.boost,counts.hit,counts.pass,Math.round(peak*3.6),Math.round(cruise/cs*3.6),Math.round(near/n*100)+'%',...race.cars.slice(1).map(c=>c.finishTime?c.finishTime.toFixed(1):'+'+Math.round(length-c.s)+'m')].join('\t');
}
console.log('tier\tdriver\trank\tsec\tlap1\tpads\tboost\thit\tpass\tvmax\tvmean\tnear\tr1\tr2\tr3\tr4\tr5')
for(const d of (process.argv[2]?[process.argv[2]]:['easy','normal','hard'])){
 for(const k of process.argv[3]?[process.argv[3]]:types)console.log(run(d,k,!!process.argv[4]));
}
