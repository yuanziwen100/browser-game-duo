import {modes,teams,alias,validRow,bounded,header,version} from './rules.js'
import {validState,replica} from './replica.js'
import {createInternet} from '../internet.js'

const $=s=>document.querySelector(s)
const set=(s,text)=>{$(s).textContent=text}
const press=(s,yes)=>$(s).setAttribute('aria-pressed',String(yes))
const reveal=(s,show)=>{$(s).hidden=!show}
const lan=window.monsoonLan
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('')
function key(){
 try{
  const k='monsoon.session.identity'
  const v=sessionStorage.getItem(k)||token()
  sessionStorage.setItem(k,v)
  return v
 }catch{return token()}
}
function remember(value){
 try{if(value)localStorage.setItem('monsoon.player.name',value);return alias(localStorage.getItem('monsoon.player.name'))}catch{return ''}
}
function prepareMarkup(){
 $('#room').innerHTML='<div class="netBackdrop"></div>'+
 '<div class="roomWrap"><div class="netTop"><div><i></i><h2 id="roomTitle">联机行动</h2></div><button id="roomReturn" data-room="return"><svg><use href="#i-back"/></svg><span>返回</span></button></div>'+
 '<div id="roomSetup"><div class="netForm">'+
 '<label for="alias">行动代号</label><input id="alias" autocomplete="off" spellcheck="false" maxlength="10" placeholder="输入昵称，最多十个字">'+
 '<div id="connectChoice"><span>连接方式</span><div class="netSelect"><button data-room="lan">局域网</button><button data-room="internet">互联网</button></div></div>'+
 '<p id="netExplain"></p></div>'+
 '<div class="netOptions"><div class="newRoom"><h3>创建房间</h3><div class="netSelect">'+
 '<button data-room="bomb">爆破模式</button><button data-room="relay">夺讯对抗</button><button data-room="story">合作战役</button></div>'+
 '<p id="operation"></p><button id="openRoom" class="primary" data-room="host"><span>创建房间</span><svg><use href="#i-go"/></svg></button></div>'+
 '<div class="friendRoom"><h3>加入好友</h3><div><input id="invite" spellcheck="false" autocomplete="off" autocapitalize="off" maxlength="64" aria-label="好友邀请码">'+
 '<button data-room="join" id="joinRoom"><span>加入</span><svg><use href="#i-go"/></svg></button></div></div></div></div>'+
 '<div id="netWaiting" hidden><span class="connecting"></span><div><h3 id="netStatus"></h3><p>正在与房主建立连接</p></div><button data-room="cancel">取消</button></div>'+
 '<div id="teamBoard" hidden><div class="roomKey">'+
   '<div id="shareBox"><label for="roomCode">邀请码</label><input id="roomCode" readonly><div class="copyRow"><button id="copyRoom" data-room="copy">复制邀请码</button><button id="switchCode" data-room="change">切换地址</button></div><p id="shareHint"></p></div>'+
   '<strong id="activeRules"></strong><p id="lobbyRules"></p></div>'+
  '<div class="lineup"><div class="lineTitle"><h3 id="onlineCount"></h3><button id="sideButton" data-room="side">更换队伍</button></div>'+
  '<div id="members"></div><p id="netTip"></p><button id="beginRound" class="primary" data-room="begin">开始对局</button></div></div>'+
  '<p id="roomError" role="status" aria-live="polite"></p></div>'
 $('#alias').value=remember()||('灰鹭'+String(100+crypto.getRandomValues(new Uint16Array(1))[0]%900))
}
export function multiplayer({settings,enter,begin,respond,leave}){
 prepareMarkup()
 let transport=lan?'lan':'internet',mode='bomb',peer=null,worker=null,host=false
 let id=-1,active=false,form='setup',generation=0,period=0,bridge=null
 let values=[],index=0,rtt=0,stamp=0,warn=0,pulse=0,expires=0
 let lastBoard='',lastFailure=''
 const myself=key()
 function explain(){
  reveal('#connectChoice',!!lan)
  for(let n of ['lan','internet','bomb','relay','story'])press('[data-room="'+n+'"]',transport===n||mode===n)
  const local=transport==='lan'
  set('#netExplain',local?'两台电脑连同一局域网即可，房主退出后房间关闭。':'通过公共服务找到房间，再由玩家电脑直接传输游戏数据。房主需保持游戏在前台。'+(lan?'':'桌面版还支持局域网。'))
  $('#invite').placeholder=local?'粘贴房主发来的完整邀请码':'输入 10 位房间号'
  set('#operation',mode==='bomb'?'2 – 10 人　灰渡港 · 进攻方选择 A 或 B 下包，防守方阻止或拆包。先拿 5 分获胜。':mode==='relay'?'2 – 10 人　接通信标，守住 12 秒。先拿 5 分的队伍获胜。':'2 – 4 人　收集两份转运记录，完成任务后全队在码头会合。')
 }
 function screen(name,error=''){
  form=name
  reveal('#roomSetup',name==='setup');reveal('#netWaiting',name==='pending');reveal('#teamBoard',name==='room')
  set('#roomTitle',name==='room'?'行动大厅':'联机行动')
  set('#roomReturn span',name==='room'?host?'关闭房间':'离开房间':'返回')
  set('#roomError',error)
  if(name==='setup')explain()
 }
 function displayCode(){
  let v=values[index]||'',local=transport==='lan'
  $('#roomCode').value=v;$('#roomCode').classList.toggle('address',local)
  set('#copyRoom','复制邀请码')
  reveal('#switchCode',local&&values.length>1)
  set('#shareHint',v.startsWith('127.')?'此地址只能在本机加入。连接同一个无线网络后重建房间。':
     local?'将完整邀请码发给好友，保留大小写和标点。':'把房间号发给好友，请勿公开发布。')
 }
 function drawLobby(m){
  if(!Array.isArray(m.players)||m.players.length>10||!m.players.every(validRow)||!Object.hasOwn(modes,m.mode)||!['lobby','end'].includes(m.stage))return
  if(!Array.isArray(m.wins)||!m.wins.every(x=>bounded(x,0,1000)))return
  if(bridge||form!=='room'){
   enter();screen('room');bridge=null;period=0;lastBoard=''
  }
  const finished=m.stage==='end',relay=m.mode!=='story'
  const own=m.players.find(r=>r[0]===id)
  const count=m.players.filter(r=>r[3]).length
  set('#onlineCount','队员  '+count+' / '+modes[m.mode].limit)
  reveal('#shareBox',host);reveal('#sideButton',relay)
  const result=relay?(m.winner===-1?'双方战平':teams[m.winner]+'队胜利'):'撤离成功'
  set('#roomTitle',finished?result:modes[m.mode].name)
  set('#activeRules',finished&&relay?('灰鹭  '+m.wins[0]+'  ∶  '+m.wins[1]+'  红隼'):(transport==='lan'?'局域网':'互联网')+'　 /　'+modes[m.mode].name)
  set('#lobbyRules',m.mode==='bomb'?'灰渡港　/　进攻方在 A 或 B 点按住 F 3 秒下包，防守方按住 F 4 秒拆包。四回合后换边，先拿 5 分获胜。':relay?'按 F 接通信标，守住 12 秒或让对方全员出局。每回合 90 秒，四回合后换边，先拿 5 分获胜。':'先取回两份记录，最后一起回到南侧码头。队员出局 5 秒后会在最近的检查点重返。')
  let html=''
  for(let t=0;t<(relay?2:1);t++){
   const rows=m.players.filter(a=>a[2]===t)
   html+='<div class="squad s'+t+'"><header><b>'+teams[t]+'小队</b><small>'+(finished?'击败 / 出局':'连接延迟')+'</small></header>'
   for(let [u,name,,online,kills,deaths,,latency] of rows){
    html+='<div class="squadRow" data-player="'+u+'"><span>'+name+'</span>'+(u===0?'<em>房主</em>':'')+(u===id?'<em>你</em>':'')+
     '<small>'+(online?finished?kills+' / '+deaths:u===0?'本机':latency+' ms':'重连中')+'</small>'+
     (host&&u!==0?'<button class="kick" title="移出房间" aria-label="移出 '+name+'" data-room="kick" data-peer="'+u+'">×</button>':'')+'</div>'
   }
   if(!rows.length)html+='<p class="missing">等待队员</p>'
   html+='</div>'
  }
  if(html!==lastBoard){$('#members').innerHTML=html;lastBoard=html}
  $('#members').classList.toggle('together',!relay)
  if(m.say&&typeof m.say==='string')set('#roomError',m.say.slice(0,50))
  reveal('#beginRound',host);$('#beginRound').disabled=!m.can
  set('#beginRound',finished?'重新开局':'开始行动')
  set('#netTip',count<2?'等待好友加入…':!m.can?'两队都需要有玩家':host?'全员已连接，房主可以开局。':'已加入'+teams[own?.[2]||0]+'小队，等待房主开局。')
 }
 function end(){
  generation++;active=false;id=-1;lastBoard='';period=0;bridge=null
  clearInterval(pulse);clearTimeout(expires);clearTimeout(warn)
  worker?.terminate();worker=null
  if(peer===lan&&lan)lan.listen(null)
  if(peer)peer.close()
  peer=null;lastFailure=''
 }
 function fail(reason){
  const message=String(reason?.message||reason||'连接已中断').slice(0,110)
  end();enter();screen('setup',message)
 }
 function send(body){
  if(!peer)return
  if(host)worker?.postMessage({op:'message',link:0,body})
  else peer.send(JSON.stringify(body))
 }
 function accept(m){
  if(!header(m))return
  stamp=performance.now()
  if(m.t==='denied'){fail(typeof m.reason==='string'?m.reason:'房间未开放');return}
  if(m.t==='hello'&&m.v===version&&bounded(m.id,0,100000)){
   id=m.id;active=true;clearTimeout(expires)
   clearInterval(pulse)
   pulse=setInterval(()=>{
    if(performance.now()-stamp>18000){fail('超过 18 秒没有收到房主的数据，请重新加入');return}
    send({t:'ping',time:Math.round(performance.now()),rtt})
   },1700)
   return
  }
  if(!active)return
  if(m.t==='pong'&&Number.isFinite(m.time)){rtt=host?0:Math.max(1,Math.min(5000,Math.round(performance.now()-m.time)));return}
  if(m.t==='lobby'){drawLobby(m);return}
  if(m.t==='state'){
   if(!validState(m,id)){
    if(__DEBUG__)console.warn('Dropped malformed state',JSON.stringify(m).slice(-150))
    return
   }
   if(!bridge||period!==m.period){
    const g=begin(m,!bridge)
    bridge=replica(g,send,respond,()=>rtt);period=m.period
   }
   bridge.receive(m)
  }
 }
 function askLeave(){
  if(!peer||form!=='room'){end();leave();return}
  if(!lastFailure){
   lastFailure='confirm'
   set('#roomError',host?'再次点击「关闭房间」会让所有人退出。':'再次点击「离开房间」确认退出。')
   clearTimeout(warn);warn=setTimeout(()=>{lastFailure='';set('#roomError','')},3800)
  }else closeRoom()
 }
 function closeRoom(){
  if(!host)send({t:'leave'})
  end();leave()
 }
 async function connect(asHost){
  if(form!=='setup')return
  const name=alias($('#alias').value)
  const code=$('#invite').value.trim()
  if(!name){set('#roomError','请输入中文、字母或数字作为行动代号');$('#alias').focus();return}
  if(!asHost&&!code){set('#roomError','请先输入好友的邀请码');$('#invite').focus();return}
  if(!asHost)transport=lan&&code.includes('#')?'lan':'internet'
  remember(name);$('#alias').value=name
  host=asHost;const serial=++generation;rtt=0
  const hello={t:'hello',v:version,key:myself,name,kind:settings.kind}
  screen('pending');set('#netStatus',host?'正在创建房间':'正在加入房间')
  set('#netWaiting p',host?'房主的电脑将负责运行本局游戏。':'等待房主确认邀请…')
  const event=(kind,v,n)=>{
   if(serial!==generation)return
   if(kind==='close')return fail(v)
   if(host){
    if(!worker)return
    if(kind==='open')worker.postMessage({op:'add',link:n})
    if(kind==='leave')worker.postMessage({op:'remove',link:n})
    if(kind==='data')worker.postMessage({op:'message',link:n,body:v})
   }else if(kind==='open')send(hello)
   else if(kind==='data'){
    let msg;try{msg=JSON.parse(v)}catch{return}
    accept(msg)
   }
  }
  peer=transport==='lan'?lan:createInternet(event)
  if(peer===lan)lan.listen(event)
  try{
   if(host){
    const url=URL.createObjectURL(new Blob([ROOM_SCRIPT],{type:'text/javascript'}))
    try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
    worker.onerror=e=>{if(__DEBUG__)console.error(e.message);if(serial===generation)fail('房主进程未能启动，请重新建房')}
    worker.onmessage=({data})=>{
     if(serial!==generation)return
     if(data.drop)return peer.drop(data.drop)
     if(data.link===0)accept(data.message)
     else peer.send(data.message,data.link)
    }
    const info=await peer.host(modes[mode].limit-1)
    if(serial!==generation)return
    values=info.codes;index=0;displayCode()
    worker.postMessage({op:'start',settings:{mode,level:settings.level},hello})
   }else await peer.join(code)
   if(serial!==generation)return
   if(!active)expires=setTimeout(()=>{if(serial===generation)fail('房主没有响应，请确认双方游戏版本相同')},9400)
  }catch(err){if(serial===generation)fail(err)}
 }
 async function copy(){
  let box=$('#roomCode')
  try{await navigator.clipboard.writeText(box.value)}
  catch{
   box.focus();box.select()
   if(!document.execCommand('copy')){set('#roomError','请选中上方邀请码手动复制');return}
  }
  set('#copyRoom','已复制')
 }
 $('#room').addEventListener('click',e=>{
  const b=e.target.closest('button[data-room]');if(!b||b.disabled)return
  const k=b.dataset.room
  if(k==='return')return askLeave()
  if(k==='cancel'){end();screen('setup');return}
  if(k==='host'||k==='join')return connect(k==='host')
  if(k==='begin'||k==='side')return send({t:k})
  if(k==='kick')return send({t:'kick',id:Number(b.dataset.peer)})
  if(k==='copy')return copy()
  if(k==='change'){index=(index+1)%values.length;displayCode();return}
  if(k==='story'||k==='relay'||k==='bomb')mode=k;else if(k==='lan'||k==='internet')transport=k
  explain()
 })
 $('#roomCode').onclick=()=>$('#roomCode').select()
 $('#invite').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();connect(false)}})
 addEventListener('pagehide',end)
 return {
  enter(preferred){if(Object.hasOwn(modes,preferred))mode=preferred;enter();screen('setup')},back:askLeave,close:closeRoom,
  get playing(){return !!bridge},get owner(){return host},
  get connected(){return active},get period(){return period},
  update(dt,inputs){bridge?.advance(dt,inputs)},
  gather(){bridge?.command('ping')},
  stop(){if(host)send({t:'stop'});else closeRoom()}
 }
}
