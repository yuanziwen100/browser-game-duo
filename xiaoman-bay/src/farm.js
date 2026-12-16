// The simulation knows nothing about rendering, audio or browser storage.
export const CROPS = {
 radish: {name:'萝卜',days:1,seed:'seedR',cost:6,price:15},
 cabbage:{name:'包菜',days:2,seed:'seedC',cost:12,price:36},
 sunflower:{name:'向日葵',days:3,seed:'seedS',cost:18,price:59}
};
export const ITEMS = {...CROPS,shell:{name:'彩贝',price:9},star:{name:'海星',price:14},crab:{name:'蓝蟹',price:18},apple:{name:'苹果',price:8},honey:{name:'花蜜',price:32}};
export const kinds=Object.keys(CROPS), goods=Object.keys(ITEMS);
export const sea=['shell','star','crab'];
export const TOOLS=['hoe','water','seed','sickle','hand'];
export const LABEL={hoe:'锄头',water:'水壶',seed:'种子',sickle:'镰刀',hand:'巧手',bag:'背包'};
export const TOOLTIP={hoe:'点击田地翻土',water:'给幼苗浇水',seed:'点击松土播种',sickle:'收割成熟的作物',hand:'点一下，自动选工具'};
export const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
export const SAVE_ID='xiaoman-bay.v1.local';
export const END=22*60;
export const pad=x=>('0'+x).slice(-2);
export const timeStr=m=>pad(Math.floor(m/60))+':'+pad(Math.floor(m%60));
export const isRain=day=>[3,6].includes(day%7);
export const maxEnergy=s=>s.upgrades.gloves?52:36;
export const cropReady=p=>!!p.crop && p.age>=CROPS[p.crop].days;
export const seedStock=s=>kinds.reduce((sum,k)=>sum+s.seeds[k],0);
export const nextAction=p=>!p.tilled?'hoe':!p.crop?'seed':cropReady(p)?'sickle':!p.wet?'water':'rest';
export const value=s=>goods.reduce((a,k)=>a+s.inv[k]*ITEMS[k].price,0);
export const zero=keys=>Object.fromEntries(keys.map(k=>[k,0]));
const freshDay=()=>({picked:[false,false,false,false,false,false],pet:false,apple:false,delivered:false,bonus:0,earned:0,spent:0,harvested:0});
function startField(){
 const field=[];
 // Little plants are already growing when the player arrives at the farm.
 const layout=['RRcctR','CCrrcc','ssttCC','uuRctu'].join('');
 for(const c of layout){
  let crop=({R:'radish',r:'radish',c:'cabbage',C:'cabbage',s:'sunflower'})[c]||null;
  field.push({tilled:c!=='u',crop,age:c==='C'?2:c==='R'?1:c==='s'?1:0,wet:false});
 }
 return field;
}
export function newFarm(){
 return {version:1,day:1,minute:480,started:false,energy:36,coins:80,seed:'radish',tool:'hoe',
  seeds:{radish:10,cabbage:4,sunflower:2},inv:zero(goods),field:startField(),today:freshDay(),
  stats:{planted:0,hoed:0,watered:0,harvested:0,sold:0,gathered:0,days:0,orders:0,earned:0,raised:zero(kinds)},
  upgrades:{gloves:false,sprinkler:false},hero:{x:545,y:684,dir:'right'},celebrated:false,
  prefs:{audio:true,music:true,smart:true,slow:false,calm:false},changed:0};
}
// A save is copied into a fresh schema. Never use imported strings to produce markup.
export function decodeSave(input){
 const raw=typeof input==='string'?JSON.parse(input):input;
 const bad=()=>{throw Error('找不到有效的《小满湾》存档')};
 if(!raw||raw.version!==1||!Array.isArray(raw.field)||raw.field.length!==24)bad();
 const s=newFarm(),num=(v,a=0,b=1e9,integer=true)=>{
  if(!Number.isFinite(v)||v<a||v>b||integer&&!Number.isInteger(v))bad();
  return v;
 },flag=v=>{if(typeof v!=='boolean')bad();return v},key=(v,keys)=>{if(!keys.includes(v))bad();return v};
 s.day=num(raw.day,1,1e6);s.minute=num(raw.minute,480,END,false);s.started=flag(raw.started);
 for(const k of Object.keys(s.upgrades)) s.upgrades[k]=flag(raw.upgrades[k]);
 s.coins=num(raw.coins);s.energy=num(raw.energy,0,maxEnergy(s));s.seed=key(raw.seed,kinds);s.tool=key(raw.tool,TOOLS);
 for(const k of goods)s.inv[k]=num(raw.inv[k]);
 for(const k of kinds){s.seeds[k]=num(raw.seeds[k]);s.stats.raised[k]=num(raw.stats.raised[k])}
 for(const k of Object.keys(s.stats))if(k!=='raised')s.stats[k]=num(raw.stats[k]);
 for(const k of Object.keys(s.prefs))s.prefs[k]=flag(raw.prefs[k]);
 for(const k of Object.keys(s.today)){
  if(k==='picked'){if(raw.today.picked.length!==6)bad();s.today.picked=raw.today.picked.map(flag)}
  else s.today[k]=typeof s.today[k]==='number'?num(raw.today[k]):flag(raw.today[k]);
 }
 s.celebrated=flag(raw.celebrated);s.hero={x:num(raw.hero.x,0,1672,false),y:num(raw.hero.y,0,941,false),dir:key(raw.hero.dir,['up','left','down','right'])};
 s.field=raw.field.map(p=>{
  const crop=p.crop===null?null:key(p.crop,kinds),tilled=flag(p.tilled),wet=flag(p.wet);
  if(crop&&!tilled)bad();return {tilled,wet,crop,age:num(p.age,0,crop?CROPS[crop].days:0),...(p.homegrown===true&&crop?{homegrown:true}:{})};
 });
 s.changed=num(raw.changed||0,0,1e16,false);
 return s;
}
export function advance(s,minutes){
 if(minutes>0){s.started=true;s.minute=clamp(s.minute+minutes,480,END)}
}
export function tides(day){
 const shift=[0,40,80,120,80,40][(day-1)%6];
 return [[480+shift,720+shift],[990+shift/2,1230+shift/2]];
}
export function tide(s){
 const ts=tides(s.day),index=ts.findIndex(([a,b])=>s.minute>=a&&s.minute<b);
 const next=ts.find(([a])=>a>s.minute);
 return {low:index!==-1,index,next:next?next[0]:null,until:ts[index]?.[1]||null};
}
export function beach(s){
 const {index}=tide(s);
 if(index<0)return [];
 const slots=[[1306,777],[1232,819],[1388,734]];
 return slots.map(([x,y],j)=>{
  const id=index*3+j,k=sea[(id+s.day-1+index)%3];
  return {id,x,y,k};
 }).filter(v=>!s.today.picked[v.id]);
}
export function order(s){
 const cycle=[['radish',3],['cabbage',2],['shell',1],['sunflower',2],['crab',1],['radish',5],['star',1]];
 const [k,n]=cycle[(s.day-1)%cycle.length];
 return {k,n,total:ITEMS[k].price*n+12+Math.ceil(n*2.5),met:s.inv[k]>=n};
}
export function buy(s,k,n=1){
 if(!kinds.includes(k)||!Number.isInteger(n)||n<=0||n>1000)return false;
 const amount=CROPS[k].cost*n;
 if(amount>s.coins)return false;
 s.coins-=amount;s.today.spent+=amount;s.seeds[k]+=n;s.seed=k;s.tool='seed';return true;
}
export function upgrade(s,key){
 const price={gloves:125,sprinkler:265}[key];
 if(!price||s.upgrades[key]||s.coins<price)return false;
 s.upgrades[key]=true;s.coins-=price;s.today.spent+=price;
 if(key==='gloves')s.energy+=16;
 return true;
}
export function sell(s,k,n=1,deliver=false){
 if(!goods.includes(k)||!Number.isInteger(n)||n<1||s.inv[k]<n)return 0;
 let v=ITEMS[k].price*n;
 if(deliver){
  const o=order(s);if(s.today.delivered||k!==o.k||n!==o.n)return 0;
  v=o.total;s.today.delivered=true;s.stats.orders++;
 }
 s.inv[k]-=n;s.coins+=v;s.today.earned+=v;s.stats.earned+=v;s.stats.sold+=n;return v;
}
export function sellAll(s){let total=0;for(const k of goods)total+=sell(s,k,s.inv[k]);return total}
export function pick(s,id){
 const obj=beach(s).find(p=>p.id===id);
 if(!obj)return;
 s.today.picked[id]=true;s.inv[obj.k]++;s.stats.gathered++;advance(s,4);return obj.k;
}
export function apple(s){
 if(s.today.apple)return false;
 s.inv.apple++;s.today.apple=true;advance(s,3);return true;
}
export function pet(s){
 if(s.today.pet)return 0;
 s.today.pet=true;let change=Math.min(4,maxEnergy(s)-s.energy);s.energy+=change;return change;
}
export function eat(s,k){
 const gain={apple:8,honey:15,radish:4,cabbage:6}[k];
 if(!gain||!s.inv[k]||s.energy>=maxEnergy(s))return 0;
 const actual=Math.min(maxEnergy(s)-s.energy,gain);s.inv[k]--;s.energy+=actual;return actual;
}
export function actionFor(s,i,requested=s.tool,smart=s.prefs.smart){
 const p=s.field[i],recommended=nextAction(p);
 if(requested==='hand'||smart)return recommended;
 return requested;
}
export function inspect(s,i){
 const p=s.field[i],k=p.crop;
 if(!p.tilled)return '用锄头翻土';
 if(!k)return '播种 · '+CROPS[s.seed].name;
 if(cropReady(p))return '收获'+CROPS[k].name;
 if(!p.wet)return CROPS[k].name+' · 需要浇水';
 const n=CROPS[k].days-p.age;
 return n===1?CROPS[k].name+' · 明早成熟':CROPS[k].name+' · 已浇水，还需 '+n+' 晚';
}
export function work(s,i,act,seed=s.seed){
 const p=s.field[i];if(!p)return {err:'请选择一块田'};
 const target=nextAction(p);
 if(act==='rest'||target!==act)return {err:inspect(s,i)};
 if(act==='seed'&&(!kinds.includes(seed)||s.seeds[seed]<=0))return {err:'没有这种种子了，去小摊看看',empty:true};
 if(!s.energy&&act!=='sickle')return {err:'体力不足，吃点东西或回屋休息',tired:true};
 const result={act,icon:act,label:'',i};
 if(act==='hoe'){
  p.tilled=true;p.wet=isRain(s.day);s.stats.hoed++;result.label='松好土了';
 }else if(act==='seed'){
  p.crop=seed;p.homegrown=true;p.age=0;s.seeds[seed]--;s.stats.planted++;
  result.icon=CROPS[seed].seed;result.label='种下'+CROPS[seed].name;
 }else if(act==='water'){
  p.wet=true;s.stats.watered++;result.icon='drop';result.label='浇好水了';
 }else if(act==='sickle'){
  const k=p.crop;s.inv[k]++;s.today.harvested++;s.stats.harvested++;
  result.icon=k;result.label=ITEMS[k].name+' +1';
  p.crop=null;delete p.homegrown;p.age=0;p.tilled=true;p.wet=isRain(s.day);
 }else return {err:'换件工具试试'};
 if(act!=='sickle')s.energy--;
 advance(s,5);return result;
}
export function forecast(s){
 let grow=0,ripe=0,thirst=0,flowers=0;
 for(const p of s.field){
  if(!p.crop)continue;
  if(p.crop==='sunflower'&&cropReady(p))flowers++;
  if(cropReady(p))continue;
  if(!p.wet){thirst++;continue}
  grow++;
  if(p.age+1>=CROPS[p.crop].days)ripe++;
 }
 return {grow,ripe,thirst,honey:flowers?1:0};
}
export function sleep(s){
 const report=forecast(s);s.day++;s.stats.days++;s.minute=480;s.energy=maxEnergy(s);
 s.started=false;s.today=freshDay();
 for(let j=0;j<s.field.length;j++){
  const p=s.field[j];
  if(p.crop&&!cropReady(p)&&p.wet){
   p.age++;
   if(cropReady(p)&&p.homegrown)s.stats.raised[p.crop]++;
  }
  p.wet=isRain(s.day)||(s.upgrades.sprinkler&&j<12&&p.tilled);
 }
 if(report.honey)s.inv.honey++;
 s.hero={x:377,y:617,dir:'down'};
 return report;
}
export function goals(s){
 const a=s.stats;
 return [
  ['松松土','用锄头翻 1 块地',a.hoed,1,'在田里点一块浅黄色的硬土。左下角就有一块。','hoe'],
  ['第一次播种','播下 3 颗种子',a.planted,3,'点深褐色的空田播种。再点一次种子袋可以换品种。','seed'],
  ['小苗喝水','浇透 3 格幼苗',a.watered,3,'点没浇水的幼苗。湿润的田会变深，雨天会自动浇透。','water'],
  ['明天见','回蓝门小屋睡一晚',a.days,1,'点左边的蓝门，选择睡到明早。农作物每浇一次水，过夜后长大一阶段。','house'],
  ['满满一篮','收获 3 棵作物',a.harvested,3,'点露出红萝卜、包菜或花朵的田格。成熟的作物不用浇水。','sickle'],
  ['第一笔收入','在小摊卖出 1 件',a.sold,1,'点右边的条纹小摊，切换到卖收成。完成当日订单还能多赚一些。','shop'],
  ['退潮礼物','赶海拾取 1 件',a.gathered,1,'退潮后点右下角的彩贝、海星或蓝蟹。涨潮时可以点左上角时钟等到退潮。','beach'],
  ['花开小满湾','亲手种成三种作物',kinds.filter(k=>a.raised[k]>0).length,3,'亲手播种萝卜、包菜和向日葵，等它们都长到成熟。开局已有的幼苗不计入。完成后去看海湾烟花。','seed']
 ];
}
export function currentGoal(s){return goals(s).find(g=>g[2]<g[3])}
