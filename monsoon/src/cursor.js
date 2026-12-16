// The arrow, hover state and drag grip use real OS cursor hotspots. They have
// no interpolation or frame delay and never replace the in-game camera.
const arrow='<path d="M2.4 2.1 24 14l-9 1.9 4.1 8.4-4.7 2.2-4.1-8.7-6 6.4Z" fill="TINT" stroke="#091317" stroke-width="2.5" stroke-linejoin="round"/><path d="m5.5 7 10.3 5.7-5.7.9L6.3 18Z" fill="#223031"/><path d="M17 3h8v8" stroke="TINT" stroke-width="2.2" fill="none" stroke-linecap="square"/>'
const drag='<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M2 14h24M7 9l-5 5 5 5m14-10 5 5-5 5" stroke="#0c1419" stroke-width="5"/><path d="M2 14h24M7 9l-5 5 5 5m14-10 5 5-5 5" stroke="TINT" stroke-width="2.3"/><circle cx="14" cy="14" r="3" fill="TINT" stroke="#0c1419" stroke-width="2"/></g>'
function image(s,color,shape=arrow){
 return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+s+'" height="'+s+'" viewBox="0 0 28 28">'+shape.replaceAll('TINT',color)+'</svg>')
}
export function pointers(choice){
 const root=document.documentElement,large=choice===1,os=choice===2,size=large?38:28
 for(let [name,color,flat,defaultCursor] of [['point','#f3f6ec',false,'default'],['hover','#cdff39',false,'pointer'],['hold','#ffe58b',false,'pointer'],['drag','#f3f6ec',true,'grab'],['grip','#cdff39',true,'grabbing']]){
  const h=flat?size/2:large?3:2
  root.style.setProperty('--mouse-'+name,(os?'':'url("'+image(size,color,flat?drag:arrow)+'") '+h+' '+h+', ')+defaultCursor)
 }
}
export function pointerIcons(choice){
 return choice===2?'':'<img class="pointerPreview" alt="" src="'+image(choice===1?30:22,'#d5ff52')+'">'
}
