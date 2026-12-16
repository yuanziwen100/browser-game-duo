// Build from the real BSP. Adapt only the local copy of the shared, offline viewer.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process')
const {views,sites,streets}=require('../build/report.json')
const output='.stage/viewer',base='../monsoon-map/viewer'
fs.mkdirSync(output,{recursive:true})
const read=file=>fs.readFileSync(base+'/'+file,'utf8')
const write=(file,source)=>fs.writeFileSync(output+'/'+file,source)
const change=(text,from,to)=>{
 const result=text.replace(from,()=>to)
 if(result===text)throw Error('Shared viewer changed. Check this marker: '+from)
 return result
}
for(const name of ['build.cjs','bsp.cjs','resolve.cjs','weather.js'])write(name,read(name))
let shell=read('shell.html').replaceAll('湄岚河口','灰渡港')
shell=change(shell,'码头、木屋、北仓与空中','中门、水塔广场、西岸货场和货廊之间')
shell=change(shell,'三维地图预览</div>','爆破地图漫游</div>')
shell=change(shell,'<h1>灰渡港</h1>','<h1>灰渡港</h1><button id="openMap" title="查看港区路线（M）" aria-haspopup="dialog"><i></i><span id="sector">中门</span><kbd>M</kbd></button>')
shell=change(shell,/<nav aria-label="选择视角">[\s\S]*?<\/nav>/,'<nav aria-label="选择视角">'+views.map(({label},i)=>'<button data-view="'+i+'"><small>0'+(i+1)+'</small>'+label+'</button>').join('')+'</nav>')
const chart='data:image/png;base64,'+fs.readFileSync('build/overview.png').toString('base64')
shell=change(shell,'</main>','<dialog id="chart" aria-label="灰渡港路线图"><div><img src="'+chart+'" alt="北岸和南岸之间的中门、A 长街、A 短道、B 货廊、B 侧巷与两个目标区"><span id="here"></span></div><button id="dismiss" aria-label="关闭路线图">×</button></dialog></main>')
write('shell.html',shell)
write('style.css',read('style.css')+'\n'+fs.readFileSync('src/tour.css','utf8'))
let app=change(read('app.js'),/const views=\[[\s\S]*?\n\];/,'const views='+JSON.stringify(views.map(({pos,look,fov})=>[pos,look,fov]))+';')
const chartData={places:[...sites.map(p=>({...p,name:p.code+' · '+p.name})),...streets],...require('../build/chart.json')}
app=change(app,'const bearing=compass();','const bearing=compass();\n  const harbor='+JSON.stringify(chartData)+';\n'+fs.readFileSync('src/locations.js','utf8'))
app=change(app,'bearing(camera.rotation.y);','bearing(camera.rotation.y);updateSector();')
app=change(app,'if(e.altKey||e.ctrlKey||e.metaKey)return;',`if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.code==='KeyM'&&!e.repeat){toggleMap();return}
    if(chart.open)return;`)
write('app.js',app)
let render=change(read('render.js'),'const kind=m.mask?1:',"const kind=/^(?:\\{gw_site|gw_flag)/.test(m.name)?5:m.mask?1:")
render=change(render,"m.name==='mn_mud'?6:","(m.name==='mn_mud'||m.name==='mn_slab')?6:")
write('render.js',render)
execFileSync(process.execPath,[output+'/build.cjs','--bsp','build/de_monsoon.bsp','--assets','package/cstrike','--out','build/monsoon-harbor.html'],{
 env:{...process.env,NODE_PATH:path.resolve('../monsoon-map/node_modules')},stdio:'inherit'
})
