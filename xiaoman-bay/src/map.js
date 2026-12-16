import {beach,tide,clamp} from './farm.js';
export const WIDTH=1672, HEIGHT=941;
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
// A slight perspective taper matches the front-facing painted ground.
export function plot(i){
 const r=Math.floor(i/6),c=i%6,w=86+r*1.6,h=66+r*1.5;
 return {x:859+(c-2.5)*w,y:406+r*66+r*(r-1)*.75+h/2,w,h,i};
}
export const plots=Array.from({length:24},(_,i)=>plot(i));
export function tileAt(x,y){
 return plots.findIndex(p=>Math.abs(p.x-x)<=p.w/2&&Math.abs(p.y-y)<=p.h/2);
}
export const targets={
 house:{x:362,y:498,to:{x:379,y:608},name:'回家 · 休息过夜'},
 shop:{x:1430,y:431,to:{x:1382,y:552},name:'阿禾的小摊'},
 apple:{x:156,y:712,to:{x:270,y:687},name:'摘一颗苹果'},
 cat:{x:305,y:646,to:{x:378,y:655},name:'摸摸橘猫'},
 beach:{x:1370,y:804,to:{x:1188,y:778},name:'查看潮汐'},
 lighthouse:{x:1385,y:146,name:'灯塔手记'}
};
// The ground outline follows the steps, hedge, shop, low fence, sandy path and shore.
const mainLand=[[211,603],[335,606],[355,583],[418,585],[441,610],[492,599],[518,535],[508,477],[524,401],[591,387],[1166,387],[1225,395],[1245,510],[1304,541],[1512,542],[1540,568],[1462,578],[1344,590],[1255,625],[1217,680],[1167,735],[1208,775],[1170,820],[1086,810],[1050,768],[681,762],[544,747],[436,712],[357,711],[273,715],[210,691]];
const sand=[[1113,766],[1161,730],[1212,767],[1307,747],[1418,702],[1463,708],[1356,758],[1330,791],[1320,833],[1255,842],[1187,841],[1141,811]];
function inside(x,y,points){
 let result=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const [a,b]=points[i],[c,d]=points[j];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)result=!result;
 }
 return result;
}
export function legal(x,y,low=true){return inside(x,y,mainLand)||low&&inside(x,y,sand)}
export function nearest(x,y,low=true){
 if(legal(x,y,low))return {x,y};
 const list=low?[mainLand,sand]:[mainLand];
 let best=Infinity,res={x:545,y:684};
 for(const poly of list)for(let i=0;i<poly.length;i++){
  const [a,b]=poly[i],[c,d]=poly[(i+1)%poly.length];
  const k=clamp(((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2),0,1);
  const u=a+k*(c-a),v=b+k*(d-b);
  for(const dx of [0,3,-3])for(const dy of [0,3,-3]){
   const dist=(x-u-dx)**2+(y-v-dy)**2;
   if(dist<best&&legal(u+dx,v+dy,low)){res={x:u+dx,y:v+dy};best=dist}
  }
 }
 return res;
}
const gates=[{x:479,y:648},{x:555,y:624},{x:556,y:426},{x:1142,y:437},{x:1191,y:558},{x:1282,y:566},{x:1132,y:666},{x:1142,y:732},{x:1179,y:763},{x:1218,y:787},{x:1300,y:772},{x:1280,y:804},{x:308,y:654}];
function sight(a,b,low){
 const n=Math.ceil(dist(a,b)/6);
 for(let i=1;i<n;i++)if(!legal(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n,low))return false;
 return true;
}
export function path(a,b,low){
 const goal=nearest(b.x,b.y,low);
 if(sight(a,goal,low))return [goal];
 const points=[a,goal,...gates.filter(p=>legal(p.x,p.y,low))],ds=points.map(()=>Infinity),visited=new Set(),prev=[];
 ds[0]=0;
 while(visited.size<points.length){
  let u=-1,cost=Infinity;
  ds.forEach((d,i)=>{if(!visited.has(i)&&d<cost){cost=d;u=i}});
  if(u<0||u===1)break;
  visited.add(u);
  for(let v=0;v<points.length;v++){
   if(visited.has(v))continue;
   const score=cost+dist(points[u],points[v]);
   if(score<ds[v]&&sight(points[u],points[v],low)){prev[v]=u;ds[v]=score}
  }
 }
 if(!Number.isFinite(ds[1]))return [];
 const out=[];let i=1;
 while(i!==0){out.unshift(points[i]);i=prev[i]}
 return out;
}
export function approach(p,player){
 const side=player.x<=p.x?-1:1;
 return {x:p.x+side*64,y:p.y+20};
}
export function targetAt(s,x,y){
 const i=tileAt(x,y);
 if(i>=0)return {type:'plot',i,...plots[i]};
 if(x>=1325&&x<=1454&&y>78&&y<202)return {type:'lighthouse',...targets.lighthouse};
 if(x<500&&y>211&&y<606)return {type:'house',...targets.house};
 if(x>1252&&y>=265&&y<541)return {type:'shop',...targets.shop};
 if(x<245&&y>=610&&y<868)return {type:'apple',...targets.apple};
 if(Math.hypot(x-targets.cat.x,y-targets.cat.y)<53)return {type:'cat',...targets.cat};
 const loot=beach(s).find(o=>Math.hypot(o.x-x,o.y-y)<39);
 if(loot)return {type:'loot',...loot,to:{x:loot.x-38,y:loot.y+12}};
 if(x>1150&&y>704&&x+1.7*y>2450)return {type:'beach',...targets.beach};
 if(x>585&&x<1260&&y>158&&y<335)return {type:'sea',name:'今日潮汐'};
 if(legal(x,y,tide(s).low))return {type:'walk',x,y,to:{x,y}};
 return null;
}
export function nearTarget(s){
 const p=s.hero,d=({left:[-64,-15],right:[64,-15],up:[0,-51],down:[0,42]})[p.dir];
 const ahead=tileAt(p.x+d[0],p.y+d[1]);
 if(ahead!==-1)return {type:'plot',...plots[ahead]};
 const under=tileAt(p.x,p.y);if(under!==-1)return {type:'plot',...plots[under]};
 const options=Object.entries(targets).filter(([,v])=>v.to).map(([type,v])=>({type,...v}));
 for(const a of beach(s)) options.push({type:'loot',...a,to:{x:a.x-38,y:a.y+12}});
 const by=o=>dist(p,o.type==='cat'||o.type==='loot'?o:o.to);
 return options.filter(o=>by(o)<95).sort((a,b)=>by(a)-by(b))[0]||null;
}
