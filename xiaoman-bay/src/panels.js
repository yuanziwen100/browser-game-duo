import {CROPS,ITEMS,kinds,goods,maxEnergy,tide,tides,isRain,order,forecast,goals,currentGoal,decodeSave,newFarm,timeStr,value,upgrade,buy,sell,sellAll,eat,END} from './farm.js';
const $=id=>document.getElementById(id);
const img=(k)=>'<img alt="" src="'+ART[k]+'">';
const button=(call,text,style='',disabled=false)=>'<button class="act '+style+'" data-call="'+call+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
const line=(key,label,note,actions='')=>'<div class="line">'+(key?img(key):'')+'<div class="info"><b>'+label+'</b>'+(note?'<div class="desc">'+note+'</div>':'')+'</div>'+actions+'</div>';
const row=(k,title,val)=>'<div class="statusline">'+img(k)+title+'<strong>'+val+'</strong></div>';
const text=(s,c='')=>'<p class="'+c+'">'+s+'</p>';
const box=html=>'<div class="box">'+html+'</div>';
const coin=s=>img('coin')+s.coins;
const tideLabel=s=>{const h=tide(s);return h.low?'退潮中 · '+timeStr(h.until)+' 涨潮':h.next?'涨潮中 · '+timeStr(h.next)+' 退潮':'明天 '+timeStr(tides(s.day+1)[0][0])+' 退潮'};
const weather=d=>isRain(d)?'雨天':'晴天';
const shopTabs=[['buy','买种子'],['sell','卖收成'],['order','今日订单'],['upgrade','添置']];
const helpTabs=[['goals','农场手记'],['help','怎么玩'],['prefs','设置']];
const tabList=(list,active)=>list.map(([key,label])=>'<button class="'+(key===active?'on':'')+'" data-call="tab:'+key+'">'+label+'</button>').join('');
export function createPanels(api){
 let page='',tab='',noticeTimer;
 const veil=$('veil'),body=$('sheet'),foot=$('foot'),nav=$('tabs');
 function dialog(icon,title,right,content,actions='',tabs=''){
  $('emblem').src=ART[icon];$('windowTitle').textContent=title;$('headRight').innerHTML=right;
  body.innerHTML=content;foot.innerHTML=actions;foot.hidden=!actions;
  nav.innerHTML=tabs;nav.hidden=!tabs;
 }
 function render(){
  const s=api.state(),rain=isRain(s.day),m=s.minute;
  if(page==='stall'){
   const o=order(s);
   let content='',actions='';
   if(tab==='buy'){
    content=text('阿禾说「睡前浇好水，明早就能看见苗儿长高。」','intro')+kinds.map(k=>{
     const c=CROPS[k];
     return line(c.seed,c.name+'种子 · '+c.cost+' 金','需 '+c.days+' 晚　售价 '+c.price+' 金　持有 '+s.seeds[k],button('buy:'+k+':1','买 1','',s.coins<c.cost)+button('buy:'+k+':5','买 5','main',s.coins<c.cost*5));
    }).join('')+text('向日葵开花后再留一晚，每天早上还能得到一罐花蜜。','desc');
    actions='<span>当前种子　'+CROPS[s.seed].name+'</span>'+button('choose:'+s.seed,'去播种','main');
   }else if(tab==='sell'){
    const inv=goods.filter(k=>s.inv[k]>0);
    content=(inv.length?
     inv.map(k=>line(k,ITEMS[k].name+' × '+s.inv[k],'每件 '+ITEMS[k].price+' 金',button('sell:'+k+':1','卖 1')+button('sell:'+k+':all','全卖 · '+ITEMS[k].price*s.inv[k]+' 金','main'))).join(''):
     line('basket','篮子还是空的','收点成熟蔬菜，或趁退潮去沙滩拾取彩贝吧。'));
    if(o.met&&!s.today.delivered)content=box(text('今日订单能多赚 '+(o.total-ITEMS[o.k].price*o.n)+' 金。全部卖出也会卖掉订单需要的物品。','good'))+content;
    actions=button('tab:order','看订单')+button('sellAll','全部卖出 · '+value(s)+' 金','main',value(s)===0);
   }else if(tab==='order'){
    content=text('每天一张小订单，阿禾会比平常多付一些。第二天更新，错过了也没关系。','intro')+box(line(o.k,'灯塔补给船　·　'+ITEMS[o.k].name+' × '+o.n,'背包里有 '+s.inv[o.k]+' 件。比平常多赚 '+(o.total-ITEMS[o.k].price*o.n)+' 金。','<b>'+o.total+' 金</b>'))+
    text(s.today.delivered?'今天的补给船已经出发，明天再来。':o.met?'东西齐了，可以交货啦。':'带齐物品再来。'+(kinds.includes(o.k)?'小摊有相应的种子。':'退潮时到右下角的沙滩上找找。'),'intro');
    actions=button('deliver',s.today.delivered?'今日已交货':'交货 · 收下 '+o.total+' 金','main',!o.met||s.today.delivered);
   }else{
    content=text('买一次，就能一直用。','intro')+
    line('hand','帆布手套','体力上限从 36 提升至 52，立刻补充 16 点体力。',button('upgrade:gloves',s.upgrades.gloves?'已装备':'125 金','main',s.upgrades.gloves||s.coins<125))+
    line('water','晨雾喷头','从明早起，每天自动浇透上面两排翻过的田。',button('upgrade:sprinkler',s.upgrades.sprinkler?'已安装':'265 金','main',s.upgrades.sprinkler||s.coins<265));
   }
   dialog('basket','阿禾的小摊',coin(s),content,actions,tabList(shopTabs,tab));
  }
  if(page==='seeds'){
   const seedContent='<div class="listing">'+kinds.map(k=>{
    const c=CROPS[k];return '<button class="choice '+(s.seed===k?'selected':'')+'" data-call="choose:'+k+'">'+img(c.seed)+'<b>'+c.name+' × '+s.seeds[k]+'</b><small>浇水 '+c.days+' 晚</small></button>';
   }).join('')+'</div>'+text('选好种子后点击翻过的田地。种下后记得浇水，雨天除外。','intro');
   dialog(CROPS[s.seed].seed,'选种子',coin(s),seedContent,button('go:shop','去小摊补货'));
  }
  if(page==='bag'){
   let list=goods.filter(k=>s.inv[k]>0);
   let content='<h2>种子</h2><div class="listing" style="margin:.52em 0 .95em">'+kinds.map(k=>'<button class="choice '+(s.seed===k?'selected':'')+'" data-call="choose:'+k+'">'+img(CROPS[k].seed)+CROPS[k].name+' × '+s.seeds[k]+'</button>').join('')+'</div><h2>收获和收藏</h2>';
   content+=list.length?list.map(k=>{
    const bonus={apple:8,honey:15,radish:4,cabbage:6}[k];
    return line(k,ITEMS[k].name+' × '+s.inv[k],'售价 '+ITEMS[k].price+' 金 / 件',bonus?button('eat:'+k,'吃一个　+'+bonus+' 体力','',s.energy>=maxEnergy(s)):'');
   }).join(''):text('背包里还没有收成。点田里的萝卜，或到沙滩上拾取彩贝。','intro');
   dialog('bag','背包',img('bolt')+s.energy+' / '+maxEnergy(s),content,'<span>可卖 '+value(s)+' 金</span>'+button('go:sell','到小摊卖货','main'));
  }
  if(page==='clock'||page==='house'){
   const h=tide(s),times=tides(s.day),report=forecast(s),home=page==='house';
   const clockRows=row(rain?'rainy':m>=1140?'moon':'sun','春 '+s.day+' 日　'+timeStr(m),weather(s.day))+row('bolt','体力',s.energy+' / '+maxEnergy(s))+row('shell','海滩',tideLabel(s));
   let content=clockRows;
   if(home){
    content+=box(row(isRain(s.day+1)?'rainy':'sun','明日天气',weather(s.day+1))+text('今晚有 '+report.grow+' 棵作物会生长，明早新成熟 '+report.ripe+' 棵。'+(report.honey?'蜜蜂还会送来一罐花蜜。':'')));
    if(report.thirst)content+=text('有 '+report.thirst+' 棵幼苗还没浇水，今夜会暂停生长。','warn intro');
    content+=text('睡到明早会恢复全部体力。成熟的作物可以留在田里。','desc');
   }else{
    content+=box(text('今天的退潮时段')+text(times.map(([a,b])=>timeStr(a)+' – '+timeStr(b)).join('　/　'),'good')+text('每次退潮会露出三件海货。点右下角的海滩捡取，可带到小摊出售。','desc'))+
    text('明天是'+weather(s.day+1)+'。'+(isRain(s.day+1)?'下雨时不用浇水。':'早上记得去看看田。')+'点左边的蓝门可睡到明早。','intro');
   }
   const wait=h.next??(m<1110?1110:null);
   const next=wait!=null?button('wait:'+wait,h.next?'等到下次退潮':'等到傍晚'):'';
   const evening=m<1170&&wait!==1170&&!home?button('wait:1170','等到夜晚'):'';
   const actions=next+evening+(home?button('sleep','睡到明早','main'):button('go:house','回屋休息','main'));
   dialog(home?'moon':'sun',home?'蓝门小屋':'海湾日历',coin(s),content,actions);
  }
  if(page==='journal'){
   let content='',actions='';
   const gs=goals(s),goal=currentGoal(s);
   if(tab==='goals'){
    if(goal)content=box('<h2>'+goal[0]+'</h2>'+text(goal[4]));
    else content=box('<h2>灯塔花会</h2>'+text('你的农场点亮了海湾。每次夜幕降临，点右上方远处的灯塔，都能再看烟花。'));
    content+=gs.map((g,i)=>{
     const ok=g[2]>=g[3];return '<div class="guide '+(ok?'complete':g[0]===goal?.[0]?'next':'')+'"><b>'+(ok?'✓':i+1)+'</b><span class="info">'+g[1]+'</span><small>'+Math.min(g[2],g[3])+' / '+g[3]+'</small></div>';
    }).join('');
    content+=text('已种成　'+(kinds.filter(k=>s.stats.raised[k]).map(k=>CROPS[k].name).join('、')||'还没有')+'　·　完成全部小事，解锁海湾烟花。','desc');
    actions=goal?button('guide:'+goal[5],({hoe:'去翻土',seed:'选种子',water:'去浇水',house:'回屋休息',sickle:'去收获',shop:'去卖货',beach:'查看潮汐'})[goal[5]],'main'):button('fire','欣赏烟花','main');
   }else if(tab==='help'){
    content=line('hoe','翻土 → 播种 → 浇水 → 睡觉 → 收割','点田格会自动走近并选择工具。连续点多个格子，或按住拖过同类田格，可以一口气干完。')+
    line('seedR','更换种子','再次点击已选中的种子袋，或从背包里选。播种后每晚有水就长一阶段。成熟后不再消耗水。')+
    line('basket','小摊和小屋','点条纹棚子买种子、卖收成和交订单。点蓝门过夜。点苹果树能摘苹果，点橘猫能恢复一点体力。')+
    line('shell','潮汐和时间','点左上角的时钟查看潮汐并快进。开菜单时会暂停时间，22:00 后不再变晚，不会强制过夜。')+
    line('hand','键盘和鼠标','方向键或 WASD 移动，空格或 E 行动。1–5 选工具，6 或 B 打开背包，H 看帮助，Esc 取消队列或关闭窗口。右键自动操作。')+
    text('单张地图试玩版。可一直过春天，雨天自动浇水。关掉游戏后时间会停住。','desc');
    actions=button('close','回到农场','main');
   }else{
    const pref=(k,name,desc)=>line('',name,desc,button('pref:'+k,s.prefs[k]?'已开启':'已关闭',s.prefs[k]?'main':''));
    content=pref('smart','自动选工具','关闭后按手选工具做事。巧手仍会自动选择。')+pref('slow','悠闲时钟','开启后只在劳动或主动等待时推进时间。')+
    pref('audio','游戏声音','环境声和动作音效。')+pref('music','背景音乐','海湾的轻音乐。')+pref('calm','减少动态效果','减少飘落的花瓣、烟雾与闪光。')+
    line('bag','本地存档',api.stored()?'每次操作后自动保存到本浏览器。移动游戏文件前，建议先导出进度。':'浏览器未能保存进度。离开前请导出，再次打开后可导入。',button('export','导出')+button('import','导入'))+
    text('《小满湾》 · 海边的像素农场　试玩版','desc');
    actions=button('reset','重新开局','danger')+(document.fullscreenEnabled?button('full',document.fullscreenElement?'退出全屏':'全屏'):'')+button('close','完成','main');
   }
   dialog('daisy','小满湾',coin(s),content,actions,tabList(helpTabs,tab));
  }
  if(page==='reset')dialog('moon','重新开局','',text('会清除本浏览器里当前农场的进度，再从春 1 日开始。想保留这座农场，可以先导出存档。'),button('export','先导出')+button('prefs','取消')+button('confirm-reset','清除并重新开始','danger'));
  if(page==='confirm-import')dialog('bag','导入存档','',text('要用春 '+incoming.day+' 日、'+incoming.coins+' 金的农场替换当前进度吗？也可以先导出当前存档。'),button('export','先导出')+button('prefs','取消')+button('confirm','替换进度','main'));
  if(page==='win')dialog('sunflower','花开小满湾',img('heart')+' 8 / 8',text('从第一锄到第一朵向日葵，你在海边种出了属于自己的春天。今晚，阿禾想请你去看海上的烟花。','intro')+box(row('basket','累计收获',s.stats.harvested+' 棵')+row('shell','赶海拾得',s.stats.gathered+' 件')+row('coin','卖货收入',s.stats.earned+' 金'))+text('花会结束后可以继续经营。随时点灯塔，都能再看一次。','intro'),button('close','等会儿再看')+button('fire','去看烟花','main'));
 }
 let incoming;
 function open(key,sub=''){
  api.cancel();
  page=key;tab=sub||({journal:'goals',stall:'buy'})[key]||'';
  veil.hidden=false;render();body.scrollTop=0;$('close').focus({preventScroll:true});
 }
 function close(){
  page='';veil.hidden=true;$('notice').hidden=true;api.idle();$('world').focus({preventScroll:true});
 }
 function pop(message){clearTimeout(noticeTimer);$('notice').hidden=false;$('notice').textContent=message;noticeTimer=setTimeout(()=>$('notice').hidden=true,1550)}
 function refresh(){const y=body.scrollTop;render();body.scrollTop=y}
 function exportSave(){
  const s=api.state(),url=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='小满湾-春'+s.day+'日-存档.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),8000);
 }
 $('restore').addEventListener('change',async()=>{
  const file=$('restore').files[0];if(!file)return;
  try{if(file.size>150000)throw Error();incoming=decodeSave(await file.text());open('confirm-import')}
  catch{pop('未能读取存档，原进度已保留')}
  $('restore').value='';
 });
 function handle(cmd){
  const [what,k,n]=cmd.split(':'),s=api.state();let sound='click',toast='';
  if(what==='close'){close();return}
  if(what==='tab'){tab=k;render();body.scrollTop=0;api.play('click');return}
  if(what==='go'||what==='guide'){close();api.guide(k);return}
  if(what==='sleep'){close();api.sleep();return}
  if(what==='wait'){close();api.wait(Number(k));return}
  if(what==='fire'){close();api.fire();return}
  if(what==='choose'){close();api.select('seed',k);return}
  if(what==='buy'&&buy(s,k,+n)){sound='sell';toast=CROPS[k].name+'种子 +'+n}
  if(what==='sell'){
   const v=sell(s,k,n==='all'?s.inv[k]:1);if(v){sound='sell';toast='收入 '+v+' 金'}
  }
  if(what==='sellAll'){const v=sellAll(s);if(v){sound='sell';toast='收入 '+v+' 金'}}
  if(what==='deliver'){const o=order(s),v=sell(s,o.k,o.n,true);if(v){sound='sell';toast='订单完成 · 收入 '+v+' 金'}}
  if(what==='upgrade'&&upgrade(s,k)){sound='goal';toast='已购入'+(k==='gloves'?'帆布手套':'晨雾喷头')}
  if(what==='eat'){const v=eat(s,k);if(v){sound='eat';toast='恢复 '+v+' 点体力'}}
  if(what==='pref'){s.prefs[k]=!s.prefs[k];api.prefs()}
  if(what==='export'){exportSave();return}
  if(what==='import'){$('restore').click();return}
  if(what==='full'){
   const action=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
   action.then(()=>refresh()).catch(()=>pop('当前浏览器不允许全屏'));return;
  }
  if(what==='reset'){open('reset');return}
  if(what==='prefs'){open('journal','prefs');return}
  if(what==='confirm-reset'||what==='confirm'){
   const next=what==='confirm'?incoming:newFarm();
   if(what==='confirm-reset')next.prefs={...s.prefs};
   close();api.replace(next);return;
  }
  api.play(sound);api.save();if(toast)pop(toast);refresh();
 }
 veil.addEventListener('click',e=>{const t=e.target.closest('[data-call]');if(t&&!t.disabled)handle(t.dataset.call);else if(e.target===veil||e.target===$('close'))close()});
 veil.addEventListener('keydown',e=>{
  if(e.key!=='Tab')return;
  const list=Array.from(veil.querySelectorAll('button:not([disabled])')).filter(n=>n.getClientRects().length>0);
  if((document.activeElement===list[0]&&e.shiftKey)||(document.activeElement===list.at(-1)&&!e.shiftKey)){
    e.preventDefault();list[e.shiftKey?list.length-1:0].focus();
  }
 });
 return {open,close,active:()=>!!page,current:()=>page,pop};
}
