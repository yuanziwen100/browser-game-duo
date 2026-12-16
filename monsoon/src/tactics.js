import {plotPort} from './port-map.js'
import {clock,levels} from './game.js'
import {sites} from './harbor-layout.js'

const close='<button class="back" data-act="back"><svg><use href="#i-back"/></svg>返回</button>'
const next='<svg><use href="#i-arrow"/></svg>'

export function tactics(screen,settings,start){
 let side=0,scenario='practice'
 const button=(key,v,label,choice)=>'<button data-'+key+'="'+v+'" aria-pressed="'+(choice===v)+'">'+label+'</button>'
 function draw(result){
  const attack=side===0,practice=scenario==='practice'
  const info=practice?(attack?'携包进入 A 或 B 点，停下并按住 F 3 秒下包。演练对手不会主动交火。':'模拟对手会在 A 或 B 点下包。看地图找到爆破包，靠近后按住 F 4 秒拆包。'):'与两名模拟队友对阵三名模拟对手，按 G 请求集合。每次演练进行一个回合。'
  const winner=result&&result.winner===side
  screen.innerHTML='<div class="tacticWrap"><div class="tacticTop"><h2><i></i>爆破模式</h2><span>02　/　灰渡港</span>'+close+'</div>'+
  '<div class="tacticGrid"><div class="blueprint"><canvas id="portPreview" width="1080" height="1080" aria-label="灰渡港战术地图"></canvas><div class="siteKey"><strong>A　水塔广场</strong><strong>B　西岸货场</strong></div></div>'+
  '<div class="tacticActions">'+(result?
   '<div class="overline">回合结束　/　'+(attack?'进攻方':'防守方')+'</div><h3 id="drillResult">'+(winner?'演练获胜':'演练失利')+'</h3><p id="endReason"></p><dl class="trainStats"><div><dt>用时</dt><dd>'+clock(result.time)+'</dd></div><div><dt>目标区</dt><dd>'+(sites[result.site]?.code||'—')+'</dd></div><div><dt>击败</dt><dd>'+result.score.kills+'</dd></div></dl><button class="primary" id="retryDrill">再来一局'+next+'</button><button class="tacticOther" id="changeDrill">重新选择演练</button>':
   '<div class="overline">本机演练　/　'+(practice?'熟悉地图':levels[settings.level].name+'难度')+'</div><h3>选择演练</h3><div class="choose">'+button('scenario','practice','下包与拆包',scenario)+button('scenario','match','3 对 3 对抗',scenario)+'</div>'+
   '<div class="choose side">'+button('side',0,'进攻方',side)+button('side',1,'防守方',side)+'</div>'+
   '<p id="drillHelp">'+info+'</p><button id="startDrill" class="primary">开始演练'+next+'</button>')+
  '<div class="tileRule"></div><button class="tacticOther" data-act="bombOnline"><b>联机爆破</b><small>创建或加入房间　·　2 – 10 人</small>'+next+'</button>'+
  '<div class="tacticFoot">M　战术地图　 /　 I　背包　 /　 F　互动</div></div></div></div>'
  if(result)screen.querySelector('#endReason').textContent=result.reason
  const canvas=screen.querySelector('canvas')
  plotPort(canvas.getContext('2d'),null,0,0,canvas.width)
 }
 screen.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||b.dataset.act)return
  if(b.id==='startDrill'||b.id==='retryDrill')return start(side,scenario)
  if(b.dataset.side!==undefined)side=Number(b.dataset.side)
  if(b.dataset.scenario)scenario=b.dataset.scenario
  draw()
 })
 return {show:draw}
}
