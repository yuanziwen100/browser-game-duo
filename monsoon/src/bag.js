import {names,countIn,POCKETS,PATCH,PULSE,CLUB} from './inventory.js'
import {models} from './layout.js'

const shapes=[
 '<path d="M21 32h22M32 21v22" opacity=".5"/>',
 '<g transform="rotate(-18 32 32)"><circle cx="32" cy="32" r="23" fill="#0c1d24"/><path d="M9 30a23 23 0 0 1 46 0" stroke-width="5" stroke="#b7cad1"/><circle cx="32" cy="32" r="15" stroke-width="5" stroke="#52656c"/><circle cx="32" cy="32" r="12" stroke-width="2.6"/><path d="M17 14l4 6m26-6-4 6M9 30l7 1m32 0 7-1M21 53l3-7m19 7-3-7" stroke-width="4" stroke="#879398"/><path d="m32 25 6 11H26Z" stroke-width="1.5"/><path d="m25 55 14-.3" stroke-width="3.2"/></g>',
 '<g transform="rotate(42 32 32)"><rect x="27" y="3" width="10" height="40" rx="4" fill="#44616c"/><path d="M30 7v26" stroke-width="2" stroke="#b5e8e3"/><path d="M25 35h14m-14 3h14" stroke-width="3"/><rect x="28" y="40" width="8" height="20" fill="#122125"/><path d="m28 44 8-2m-8 7 8-2m-8 7 8-2m-10 8h12" stroke="#89aaa7" stroke-width="3"/></g>',
 '<g transform="rotate(-12 32 32)"><path d="M24 15V9h16v6" stroke-width="4" stroke="#9ab3a1"/><rect x="8" y="15" width="48" height="37" fill="#354641" rx="7" stroke-width="3" stroke="#a9bdac"/><path d="M13 24h38M13 44h38" stroke="#142924" stroke-width="4"/><rect x="19" y="20" width="26" height="27" rx="3" fill="#10201a" stroke-width="1.4"/><path d="M32 25v17m-8-8h16" stroke-width="6.3"/></g>'
]
const art=i=>'<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round">'+shapes[i]+'</svg>'
const info=['选择物品后点击空格即可移入。','投出一枚脉冲圆盘，短暂延迟后在落点释放蓝色光波。','随身携带，不占背包格子。点击使用，按 1、2 或 3 切回主装备。','用时 1.2 秒，恢复最多 55 点生命。受击会中断，完成后才消耗。']
const actionButton=(id,label,enabled=true,primary=false)=>'<button data-bag="'+id+'" '+(enabled?'':'disabled')+' class="'+(primary?'primary':'')+'">'+label+'</button>'
export function backpack(screen,game,resume,notify,audio){
 let active=0,moving=false,signature='',drag=null,swallow=false
 function open(){
  const g=game()
  moving=false;active=g.p.tool===CLUB?POCKETS:Math.max(0,g.bag.findIndex(Boolean))
  drag=null;swallow=false;signature='';render()
 }
 function render(){
  const g=game(),p=g.p,b=g.net?.core,core=b&&b.state==='carry'&&b.carrier===g.net.self
  const sig=[g.bag.join(''),active,moving,core,p.tool,p.action,Math.ceil(p.hp),g.kind,g.net?.stage].join('-')
  if(sig===signature)return
  signature=sig
  const id=active===POCKETS?CLUB:g.bag[active],n=g.bag.filter(Boolean).length
  const can=p.hp>0&&!p.climb&&!p.action&&(!g.net||g.net.stage==='active')
  const hint=!can?'当前无法使用物品':moving?'选择目标格子，已有物品会交换位置。':info[id]
  screen.innerHTML='<div class="bagWrap"><div class="tacticTop"><h2><i></i>行动背包</h2><span>'+n+' / '+POCKETS+'　已用</span><button data-act="back" class="back"><svg><use href="#i-back"/></svg>返回</button></div>'+
  '<div class="bagGrid"><div class="bagLeft"><div class="bagTitle"><b>随身物品</b><span>'+(moving?'选择放入位置':'点击选择　·　拖动整理')+'</span></div>'+
  '<div class="pockets">'+g.bag.map((item,i)=>'<button data-pocket="'+i+'" aria-pressed="'+(active===i)+'" data-item="'+item+'" aria-label="第 '+(i+1)+' 格 '+(names[item]||'空')+'"><em>0'+(i+1)+'</em>'+art(item)+(item?'<span>'+names[item]+'</span>':'')+'</button>').join('')+'</div>'+
  '<div class="equipped"><button data-bag="primary"><svg><use href="#i-item"/></svg><span><small>主装备　'+(g.kind+1)+'</small>'+models[g.kind].name+'</span></button>'+
  '<button data-pocket="6" data-item="2" aria-pressed="'+(active===POCKETS)+'">'+art(CLUB)+'<span><small>近战　5</small>'+names[2]+'</span></button></div>'+
  (core?'<div class="passRow"><b>◆　爆破包</b>'+actionButton('pass','放下交给队友',can)+'</div>':'')+'</div>'+
  '<div class="bagInfo" data-item="'+id+'"><div class="bagVital"><span>生命　'+Math.ceil(p.hp)+'</span><div><i style="width:'+Math.max(0,p.hp)+'%"></i></div></div>'+
  '<div class="bagFocus">'+art(id)+'</div><h3>'+(names[id]||'空格')+(id&&id!==2?'<small>× '+countIn(g.bag,id)+'</small>':'')+'</h3><p>'+hint+'</p>'+
  (id?actionButton('use',id===PATCH?(p.hp>=100?'生命已满':'使用恢复包'):p.tool===id?'收起':'装备',can&&(id!==PATCH||p.hp<100),true):'')+
  (id&&id!==CLUB?'<div class="bagTools">'+actionButton('move',moving?'取消移动':'移动',can)+actionButton('drop','放下',can)+'</div>':'')+
  '<div class="bagFooter">'+(g.net&&!g.training?'联机对局仍在进行':'行动已暂停')+'　/　I 返回</div></div></div></div>'
 }
 function use(index){
  const g=game(),id=index===POCKETS?CLUB:g.bag[index]
  if(!id)return
  const ok=id===PATCH?g.manage('heal',index):g.manage('tool',g.p.tool===id?0:id)
  if(ok)resume();else notify('现在还不能使用')
 }
 function move(i,j){
  if(i!==j&&i<POCKETS&&j<POCKETS&&game().manage('move',i,j)){
   active=j;audio.cue('pickup')
  }
  moving=false;render()
 }
 function choose(j){
  if(moving&&j!==active&&j<POCKETS)return move(active,j)
  active=j;moving=false;audio.cue('ui');render()
 }
 screen.addEventListener('click',e=>{
  const button=e.target.closest('button')
  if(!button||button.disabled||button.dataset.act)return
  if(swallow){swallow=false;return}
  const g=game(),cmd=button.dataset.bag
  if(button.dataset.pocket!==undefined)return choose(+button.dataset.pocket)
  if(cmd==='use')return use(active)
  if(cmd==='primary'){if(g.p.tool)g.manage('tool',0);return resume()}
  if(cmd==='move')moving=!moving
  if(cmd==='pass'||cmd==='drop'){
   if(!g.manage(cmd,active,g.bag[active]))notify('当前无法放下')
   moving=false
  }
  render()
 })
 screen.addEventListener('pointerdown',e=>{
  swallow=false
  const target=e.target.closest('[data-pocket]')
  if(!target||e.button!==0)return
  const i=Number(target.dataset.pocket)
  if(i>=POCKETS||!game().bag[i])return
  target.setPointerCapture(e.pointerId)
  drag={i,target,id:e.pointerId,x:e.clientX,y:e.clientY}
 })
 screen.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return
  drag.moved=true;drag.target.classList.add('dragging')
  const dest=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-pocket]')
  if(drag.dest!==dest){drag.dest?.classList.remove('landing');drag.dest=dest;dest?.classList.add('landing')}
 })
 const end=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const {i,target,dest,moved}=drag;drag=null
  target.classList.remove('dragging');dest?.classList.remove('landing')
  if(moved&&dest&&e.type==='pointerup'){
   swallow=true;move(i,+dest.dataset.pocket)
  }
 }
 screen.addEventListener('pointerup',end);screen.addEventListener('pointercancel',end)
 function key(k){
  const n=active<POCKETS?active:0
  if(k==='Enter'||k==='Space')use(active)
  else if(k==='ArrowRight'||k==='ArrowLeft')choose((n+(k==='ArrowRight'?1:5))%POCKETS)
  else if(k==='ArrowDown'||k==='ArrowUp')choose((n+3)%POCKETS)
  else if(k==='Digit5')use(POCKETS)
  else if(k==='Digit4'||k==='Digit6'){
   const i=game().bag.indexOf(k==='Digit4'?PULSE:PATCH)
   if(i>=0)use(i)
  }
 }
 return {open,render,key}
}
