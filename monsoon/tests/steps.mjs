import assert from 'node:assert/strict';
import {Mission} from '../src/game.js';
import {library} from '../src/foley.js';
import {footPlayer} from '../src/steps.js';

const ground=['mud','wood','metal','stone','cloth'];
let allocated=0;
const bank=library({sampleRate:48000,createBuffer(channels,n,rate){
 allocated++;
 const data=Array.from({length:channels},()=>new Float32Array(n));
 return {duration:n/rate,getChannelData:i=>data[i]}
}});
const taps=[];
const feet=footPlayer(bank,(buffer,gain,pan,delay,rate)=>taps.push({buffer,gain,pan,delay,rate}));
function play(at,event={},type='step'){
 feet.play(type,{ground:'mud',speed:4.41,...event},at);
 return taps.splice(0)
}

assert.equal(allocated,0,'creating the library must not render every effect');
for(const e of [{speed:0},{speed:.1},{speed:NaN},{grounded:false},{climb:{}}])assert.equal(play(0,e).length,0);
const first=play(0);
assert.equal(first.length,2);assert.equal(allocated,2,'first footfall is synchronous and lazy');
assert.equal(play(.045).length,0);
assert(first[0].pan<0&&first[0].delay===0&&first[1].delay>.05);
const run=play(.28,{run:1,speed:6.65}),quiet=play(.6,{quiet:true,speed:2.03});
assert(run[0].pan>0&&quiet[0].pan<0);
assert(run[1].delay<first[1].delay);
assert(run[0].gain>first[0].gain&&quiet[1].gain<first[0].gain*.55);
assert(bank.scuffs.mud.includes(quiet[0].buffer)&&bank.steps.mud.includes(quiet[1].buffer));
const soft=play(1,{speed:0},'land');
assert.equal(soft.length,3);assert.notEqual(soft[0].buffer,soft[1].buffer);
assert(soft[0].pan*soft[1].pan<0&&soft[1].delay>.02);
assert.equal(play(1.07,{impact:6},'land').length,0,'predicted landing was already heard');
assert.equal(play(1.08).length,0,'no extra step on landing');
const hard=play(1.6,{impact:9},'land');
assert(hard[0].gain>soft[0].gain);
feet.reset();assert.equal(play(1.61).length,2);

let time=2;
const fingerprints=new Set();
for(const mat of ground){
 for(const layer of [bank.steps[mat],bank.scuffs[mat]]){
  assert.equal(layer.length,5);
  for(const buffer of layer){
   const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
   assert(left.some((v,i)=>v!==right[i]));
   for(const ch of [left,right]){
    assert(ch.every(v=>Number.isFinite(v)&&Math.abs(v)<=.841));
    assert(ch[0]===0&&ch.at(-1)===0);
    const power=ch.reduce((sum,v)=>sum+v*v,0)/ch.length;
    assert(power>.002&&power<.025);
   }
   fingerprints.add(left.slice(19,43).join(','))
  }
 }
 const recent=[];
 for(let i=0;i<48;i++){
  const pair=play(time+=.293,{ground:mat});
  assert(bank.steps[mat].includes(pair[0].buffer)&&bank.scuffs[mat].includes(pair[1].buffer));
  for(const old of recent){
   assert.notEqual(pair[0].buffer,old[0].buffer);
   assert.notEqual(pair[1].buffer,old[1].buffer)
  }
  if(recent.length)assert(pair[0].pan*recent.at(-1)[0].pan<0);
  recent.push(pair);if(recent.length>2)recent.shift()
 }
}
assert.equal(fingerprints.size,50);
assert.equal(allocated,50,'repeated walking must reuse buffers');

// Exercise real game events, including wall contact and the jump arc.
for(const fps of [24,60,144]){
 let now=0;
 const heard=[];
 const g=new Mission(1,e=>{
  if(e.type==='step'||e.type==='land'){
   feet.play(e.type,e,now);
   heard.push([e.type,taps.splice(0).length])
  }
 });
 g.foes=[];
 const walk=(seconds,input={})=>{
  for(let i=0;i<Math.round(seconds*fps);i++){now+=1/fps;g.advance(1/fps,input)}
 };
 feet.reset();
 Object.assign(g.p,{x:3.51,z:23.55});
 walk(.8,{mz:1});heard.length=0;
 walk(1.2,{mz:1,run:true});
 assert.equal(heard.length,0);
 g.resetPlayer();Object.assign(g.p,{x:0,z:24});
 g.jump();walk(.39,{mz:1});assert.equal(heard.length,0);
 walk(.4);assert.deepEqual(heard,[['land',3]]);
 walk(1.1,{mz:1});assert(heard.length>=3&&heard.slice(1).every(([type,count])=>type==='step'&&count===2))
}
console.log('PASS lazy first sound, 50 unique stereo layers, gait, materials, walls and one landing at 24/60/144 fps');

// Optional browser check. Render to memory only, with device output disabled.
if(process.argv.includes('--browser')){
 const {chromium}=await import('playwright'),{buildSync}=await import('esbuild');
 const {readFileSync}=await import('node:fs'),{fileURLToPath}=await import('node:url');
 const root=new URL('../',import.meta.url);
 const art={};
 for(let n=3;n<=10;n++)art['call'+n]='data:audio/mpeg;base64,'+readFileSync(new URL('audio/call'+n+'.mp3',root)).toString('base64');
 const bundle=buildSync({entryPoints:[fileURLToPath(new URL('src/audio.js',root))],write:false,
  bundle:true,format:'iife',globalName:'audioModule',target:'es2020'}).outputFiles[0].text;
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{
  const page=await browser.newPage({offline:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addScriptTag({content:'const ART='+JSON.stringify(art)+';\n'+bundle});
  const result=await page.evaluate(async()=>{
   const rate=48000,names=['step','bagOpen','bagClose','pickup','putdown','heal','pulseThrow','swing','pulse','armed','beep','defused','detonate'];
   async function render(muted){
    const ctx=new OfflineAudioContext(2,rate*(muted?1:names.length*.6),rate);
    window.AudioContext=function(){return ctx};
    // Keep the rain in the mute test. Isolate the cues for level checks.
    const make=ctx.createBufferSource.bind(ctx);
    ctx.createBufferSource=()=>{
     const source=make(),start=source.start.bind(source);
     source.start=(...args)=>{if(muted||!source.loop)start(...args)};
     return source
    };
    const audio=audioModule.soundscape({music:false,radio:true,volume:.76,muted});
    audio.enable();audio.cue('step',{speed:4.41,ground:'mud'});
    if(muted)for(const name of names.slice(1))audio.cue(name);
    else for(let i=1;i<names.length;i++)ctx.suspend(i*.6).then(()=>{
     audio.cue(names[i]);return ctx.resume()
    });
    const out=await ctx.startRendering();
    for(let i=0;i<120&&audio.decoded.filter(Boolean).length<8;i++)await new Promise(resolve=>setTimeout(resolve,15));
    const data=out.getChannelData(0),peak=(at,len)=>data.subarray(at*rate,(at+len)*rate).reduce((p,x)=>Math.max(p,Math.abs(x)),0);
    return {voices:audio.decoded.filter(Boolean).length,peak:peak(0,out.duration),
     levels:names.map((name,i)=>[name,peak(i*.6,.16)])}
   }
   return [await render(true),await render(false)]
  });
  assert.deepEqual(errors,[]);assert.equal(result[0].peak,0);
  assert(result.every(r=>r.voices===8));assert(result[1].peak<1);
  for(const [name,peak] of result[1].levels)assert(peak>.01,name+' is too quiet');
  console.log('PASS offline Chrome, silence, first footfall, equipment, core cues and eight radio clips')
 }finally{await browser.close()}
}

// Nearby actors use independent cooldowns and the spatial pan must follow a
// turn by the local listener. A stationary or airborne actor is silent.
{
 const {contacts}=await import('../src/nearby-steps.js')
 const listen=(x,z,yaw=0,crouch=0,travel=.075,air=false)=>{
  const g=new Mission(1),effects=[]
  Object.assign(g.p,{x:152,z:-17,yaw})
  const a={id:4,x,y:0,z,player:true,phase:0,crouch,walk:.9}
  g.foes=[a]
  const tick=contacts(e=>effects.push(e))
  for(let i=0;i<68;i++){
   g.time+=1/60;a.z+=travel*(i<34?1:-1);a.phase+=.16
   if(air)a.y+=.11
   tick(g)
  }
  return effects
 }
 const close=listen(154,-18),other=listen(154,-18,Math.PI)
 assert(close.length>=2&&close.every(o=>o.pan>0));assert(other.every(o=>o.pan<0))
 assert(close[0].level>listen(154,-18,0,.9)[0].level)
 assert.equal(listen(154,-18,0,0,0).length,0)
 assert.equal(listen(154,-18,0,0,.09,true).length,0)
 assert.equal(listen(126,20).length,0)
 const sent=[]
 const local=footPlayer(bank,(b,gain,pan)=>sent.push({gain,pan}))
 local.nearby(close[0]);local.nearby(other[0]);assert(sent[0].pan>0&&sent.at(-1).pan<0)
 const n=sent.length;local.play('step',{speed:3,ground:'stone'},10)
 assert.equal(sent.length,n+2)
 console.log('PASS nearby footsteps, listener yaw, distance, crouch, idle, jump and local independence')
}
