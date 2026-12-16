const releasePage='https://github.com/yuanziwen100/browser-game-duo/releases/latest'
const megabytes=n=>n<1048576?(n/1024).toFixed(0)+' KB':(n/1048576).toFixed(1)+' MB'

// All download and file access stays in the desktop process. The web page
// receives labelled results and byte counts, never a local path or an URL.
export function updatePanel(show,back,notify){
 const api=window.monsoonUpdates,$=s=>document.querySelector(s)
 const action=$('#updateAction'),meter=$('#updateProgress'),button=$('#checkUpdate')
 const version=$('meta[name="monsoon-version"]').content
 let task='',installed='',offer=null
 function report(title,detail,label='',fn=null,loading=false){
  $('#updateTitle').textContent=title;$('#updateText').textContent=detail
  meter.hidden=!loading;meter.removeAttribute('value')
  action.hidden=!label;action.textContent=label;action.onclick=fn
 }
 function progress({done,total}){
  if(task!=='apply'||!total)return
  meter.max=total;meter.value=done
  $('#updateText').textContent=megabytes(done)+' / '+megabytes(total)+'　·　'+Math.floor(done*100/total)+'%'
 }
 api?.listen(progress)
 function current(){
  report('更新已就绪','资源 '+installed+' 已通过校验。完全退出游戏后再打开即可生效。','知道了',back)
 }
 async function run(key){
  if(task)return
  task=key
  const checking=key==='check'
  button.querySelector('span').textContent=checking?'检查中…':'下载中…'
  report(checking?'正在检查更新':'正在下载 '+offer.version,checking?'当前资源 '+version+'　·　正在连接更新服务器':'只下载有变化的资源，返回菜单后会继续下载。','',null,true)
  let r
  try{r=await api[key]()}catch{r={status:'error'}}
  task='';button.querySelector('span').textContent='检查更新'
  if(r?.status==='latest')report('已是最新版本','资源版本 '+r.version+'　·　无需下载。','返回菜单',back)
  else if(r?.status==='available'){
   offer=r
   report('发现新资源 '+r.version,'需要下载 '+megabytes(r.bytes)+'，完整资源共 '+megabytes(r.total)+'。下载失败时保留当前版本。','下载更新',()=>run('apply'))
  }else if(r?.status==='installed'){
   installed=r.version;current();button.querySelector('span').textContent='更新就绪'
  }else if(r?.status==='installer'){
   report('需要新版客户端','资源 '+r.version+' 需要新版客户端。请从发布页下载与你的系统匹配的安装包。','复制发布页地址',copy)
  }else report('暂时无法更新',r?.message||'请稍后重试。当前资源仍然可用。','重新检查',()=>run('check'))
  if($('#updates').hidden&&r?.status==='installed')notify('新资源已下载，下次打开时生效')
 }
 async function copy(){
  try{await navigator.clipboard.writeText(releasePage);notify('已复制发布页地址')}catch{
   const input=document.createElement('input');input.readOnly=true;input.value=releasePage
   $('#updateText').replaceChildren(input);input.focus();input.select()
  }
 }
 return ()=>{
  show()
  if(!api){
   if(location.protocol==='https:'){
    report('网页版 '+version,'重新加载会获取网站上的最新版本。桌面客户端可直接从更新服务器下载变化的资源。','重新加载',()=>location.reload())
   }else report('离线网页版 '+version,'此文件可离线游玩。下载桌面客户端后，可在游戏内检查并下载资源。','复制发布页地址',copy)
  }else if(installed)current()
  else if(!task)run('check')
 }
}
