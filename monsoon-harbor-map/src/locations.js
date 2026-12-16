// The pin uses the same north-up transformation as the native overview.
const chart=$('#chart'),pin=$('#here'),label=$('#sector')
function updateSector(){
 const x=camera.position.x,y=-camera.position.z
 const place=harbor.places.reduce((best,p)=>{
  const d=hypot(x-p.pos[0],y-p.pos[1])
  return d<best.d?{d,name:p.name}:best
 },{d:Infinity,name:''})
 const current=camera.position.y>800?'全港鸟瞰':place.d>660?'港外水域':place.name
 if(label.textContent!==current)label.textContent=current
 if(!chart.open)return
 const u=.5+(x-harbor.ox)*harbor.zoom/8192,v=.5-(y-harbor.oy)*harbor.zoom/6144
 pin.hidden=u<0||u>1||v<0||v>1
 pin.style.left=100*u+'%'
 pin.style.top=100*v+'%'
 pin.style.transform='translate(-50%,-50%) rotate('+(-camera.rotation.y)+'rad)'
}
function toggleMap(){
 if(chart.open){chart.close();return}
 clearMoves()
 chart.showModal()
 updateSector()
}
$('#openMap').onclick=toggleMap
$('#dismiss').onclick=()=>chart.close()
chart.onclick=e=>{if(e.target===chart)chart.close()}
chart.onclose=()=>canvas.focus()
