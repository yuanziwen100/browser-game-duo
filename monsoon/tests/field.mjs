import assert from 'node:assert/strict'
import {Mission} from '../src/game.js'
import {PULSE,CLUB,PATCH,POCKETS,MAX_PACKS,countIn,tickAction,tickOrbs,supplyPoints} from '../src/inventory.js'
import {inBounds,solidAt} from '../src/layout.js'
import {sites,portPoint,portPacks} from '../src/harbor-layout.js'
const {x,z}=sites[0]
function game(){
 const events=[],g=new Mission(1,e=>events.push(e))
 g.foes=[];g.packs=[]
 Object.assign(g.p,{x,z,yaw:0,pitch:0,safe:0})
 return {g,events,p:g.p}
}
for(let o of [...supplyPoints(),...portPacks()]){
 assert.ok(inBounds(o.x,o.z,.2)&&!solidAt(o.x,0,o.z,.2,.32),'supply '+JSON.stringify(o))
}
{
 const {g,p,events}=game()
 assert.equal(g.bag.length,POCKETS)
 assert.equal(countIn(g.bag,PULSE),2)
 assert(!g.manage('move',-1,6));assert(!g.manage('move',0,8))
 assert(!g.manage('drop',0,PATCH));assert(!g.manage('drop',3,PATCH))
 assert(g.manage('move',0,2))
 assert.deepEqual(g.bag,[PATCH,PULSE,PULSE,0,0,0])
 assert(g.manage('drop',0,PATCH));assert.equal(g.nearby().o.item,PATCH)
 assert(!g.manage('drop',0,PATCH));assert.equal(g.packs.length,1)
 const bag=g.bag.slice()
 g.bag.fill(PULSE);assert.equal(g.interact(),false);assert.equal(g.packs[0].active,true)
 g.bag=bag;assert(g.interact());assert.equal(g.bag[0],PATCH);assert(!g.packs[0].active);assert.equal(g.nearby(),null)
 assert.equal(events.filter(e=>e.type==='pickup').length,1)
 for(let i=0;i<MAX_PACKS+4;i++){assert(g.manage('drop',0,PATCH));assert(g.interact())}
 assert.equal(g.packs.length,1)
 assert(!g.manage('heal',0));p.hp=26;p.hurt=4
 assert(g.manage('heal',0));assert(!g.manage('move',0,3));assert(!g.manage('tool',CLUB))
 g.advance(.44);g.hurt(5,{x,z:z-1})
 assert.equal(g.bag[0],PATCH);assert.equal(p.action,0)
 assert(g.manage('heal',0));const old=p.hp
 g.advance(1.16);assert.equal(p.hp,old)
 g.advance(.06);assert.equal(p.hp,old+55);assert.equal(g.bag[0],0)
 assert.equal(events.filter(e=>e.type==='heal').length,1)
 assert(!g.manage('heal',0))
}
{
 const {g,p,events}=game()
 assert(g.manage('tool',PULSE))
 g.advance(.17,{fire:true})
 assert.equal(countIn(g.bag,PULSE),2);assert.equal(p.action,1)
 assert(!g.manage('drop',0,PULSE));assert(!g.select(2))
 g.advance(.17,{fire:true});assert.equal(g.orbs.length,1)
 assert.equal(countIn(g.bag,PULSE),1)
 g.advance(1.3,{fire:true});assert.equal(g.orbs.length,0)
 assert.equal(events.filter(e=>e.type==='pulse').length,1)
 assert.equal(events.filter(e=>e.type==='pulseThrow').length,1)
 assert.equal(p.tool,0);assert.equal(g.score.casts,0,'held input must not start a second item')
 g.advance(.05);assert(g.manage('tool',PULSE))
 assert(g.manage('drop',1,PULSE));assert.equal(p.tool,0);assert(!g.manage('tool',PULSE))
 assert(g.manage('tool',CLUB));g.fire();tickAction(g,.16)
 assert.equal(events.filter(e=>e.type==='swing').length,1)
 tickAction(g,.4);assert(g.cycle());assert.equal(p.tool,0)
}
{
 const {g,events}=game()
 g.spawn(x,z-1.36,0,0,0,0)
 const target=g.foes[0],hp=target.hp
 g.manage('tool',CLUB);g.fire();tickAction(g,.1)
 assert.equal(target.hp,hp)
 tickAction(g,.1);assert.equal(target.hp,hp-76)
 tickAction(g,.29);assert.equal(target.hp,hp-76)
 g.fire();tickAction(g,.5);assert(target.dead);assert.equal(g.score.kills,1)
 assert.equal(events.filter(e=>e.type==='hit').length,2)
}
{
 const {g,p,events}=game()
 // The thin wall at the east entrance separates the two sides of the test.
 Object.assign(p,portPoint(0,-1.61))
 g.spawn(p.x,-3.24,0,0,0,0)
 const target=g.foes[0],hp=target.hp
 assert(!solidAt(p.x,0,p.z,.31));assert(!solidAt(target.x,0,target.z,.31))
 g.manage('tool',CLUB);g.fire();tickAction(g,.46)
 assert.equal(target.hp,hp)
 g.manage('tool',PULSE);g.fire();tickAction(g,.62)
 tickOrbs(g,.8)
 const pulse=events.find(e=>e.type==='pulse')
 assert(pulse&&pulse.at.z>-2.05);assert.equal(target.hp,hp,'a wall must block both effects')
}
{
 const {g,p}=game()
 g.spawn(x,z-1,0,0,0,0);g.spawn(x+.5,z-.93,0,0,0,0)
 const [friend,foe]=g.foes
 friend.friendly=true;const hp=friend.hp
 g.manage('tool',CLUB);g.fire();tickAction(g,.52)
 assert.equal(friend.hp,hp);assert(foe.hp<hp)
 g.orbs=[{id:0,x,y:.1,z,origin:{x,y:.1,z},vector:{x:0,y:0,z:0},life:.01}]
 tickOrbs(g,.1);assert.equal(friend.hp,hp);assert.equal(foe.hp,0)
 assert.equal(p.hp,100)
}
console.log('PASS every supply location, swaps, capacity, drop and pickup, interruption, healing, release, held controls, cover and friendly rules')
