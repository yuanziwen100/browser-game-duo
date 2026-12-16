// Weathered quay signs, circling deck paint, and the game's original surface library.
const fs=require('node:fs'),path=require('node:path')
const {wad}=require('../../monsoon-map/src/wad.cjs')
const entries=[]
function graphic(name,w,h,body) {
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+body+'</svg>'
 entries.push([name,Buffer.from(svg),w,h])
}
for(const [name,c] of Object.entries({sky:'#93cfdc',CLIP:'#9d00f7',AAATRIGGER:'#fc5783',NULL:'#dfc038',
 mn_amber:'#ffbe56',mn_lamp:'#fff0ab',mn_cool:'#b0f8f5',mn_black:'#232b2b',mn_gold:'#edab41',
 mn_cable:'#242625',gw_sea:'#147d80',gw_wax:'#ffc562',gw_cyan:'#61e7eb',gw_dim:'#284144'})){
 graphic(name,16,16,'<rect width="16" height="16" fill="'+c+'"/>')
}
for(const [name,file,w=256,h=w,tint,lift=0] of [
 ['mn_mud','mud',256,256,[.99,1.04,1.03],7],['mn_bark','board',128,256,[.78,.86,.75]],
 ['mn_wood','board',256,256,[1.17,1.07,.87],5],['mn_pier','board',256,256,[.93,.97,.94],9],
 ['mn_pine','board',128,128,[1.09,.92,.76]],['mn_door','door',128,256],['mn_slab','stone',256,256,[.98,.99,1],7],
 ['mn_tin','tin',256,256,[.9,.95,.92]],['mn_shutter','shutters',128,128],['mn_shed','shed',256,256,[.94,1.11,1.03]],
 ['mn_rust','tin',256,256,[1.24,.72,.5],8],['mn_tarp','canvas',256,256,[.86,.93,.95],12],
 ['mn_metal','alloy',128,128,[1.13,1.25,1.31],7],['mn_case','case',128,128],['mn_box','cargo',176,176],
 ['mn_canvas','khaki',128,128],['mn_olive','fatigue',128,128],['mn_night','stone',128,128,[.33,.39,.38]],
 ['!mnriver','alloy',128,128,[.75,1.33,1.36],13],['mn_bed','rock',128,128,[.26,.38,.35]],
 ['mn_rocks','rock',256,256,[.81,1.04,.94]],['gw_salt','stone',256,256,[1.26,1.14,.92],21],
 ['gw_ochre','stone',256,256,[1.39,.77,.43],12],['gw_steel','shed',256,256,[.65,1.09,1.21],8],
 ['gw_cargo','shed',256,256,[1.4,.76,.38],13],['gw_tide','alloy',128,128,[.65,1.1,1.13],5],
 ['{mnpalm','palm',96,176,[.73,.86,.85]],['{mnbush','bush',160,160,[.64,.78,.74]],['{mnfern','fern',128,128],
 ['{mnoak','oak',256,256,[.65,.78,.73]],['{mntree','rubber',256,256,[.72,.78,.72]],['{mngrass','grass',256,128],
 ['{mnlitter','litter',128,128],['{mnhdg','hedge',128,128,[.74,.95,.71]]]){
 entries.push([name,path.resolve(__dirname,'../../monsoon/art/'+file+'.webp'),w,h,{tint,lift}])
}
let seed=1737903
const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
function chips(w,h,n){
 let s=''
 for(let i=0;i<n;i++)s+='<rect fill="'+(i%3?'#141f19':'#f1e4cb')+'" fill-opacity="'+(.06+rand()*.21)+'" x="'+rand()*w+'" y="'+rand()*h+'" width="'+(.5+rand()**5*17)+'" height="'+(.42+rand()**4*3)+'"/>'
 return s
}
const font='font-family="Arial, Helvetica, sans-serif" font-weight="900"'
const inland='#183437',brass='#ffcf70',ice='#64eef0',linen='#f4efd2'
function label(name,code,title,sub,face,accent,size=22){
 let s='<rect width="256" height="96" fill="'+face+'"/><rect x="4" y="4" width="248" height="88" fill="none" stroke="'+accent+'" stroke-width="2"/>'
 s+='<rect x="10" y="10" width="72" height="76" fill="'+accent+'"/><g '+font+'><text text-anchor="middle" fill="'+face+'" x="46" y="72" font-size="68">'+code+'</text>'
 s+='<g fill="'+accent+'"><text x="92" y="46" font-size="'+size+'">'+title+'</text><path d="M92 53H242V55H92Z"/><text x="93" y="77" font-size="14" letter-spacing="1">'+sub+'</text></g></g>'
 for(const x of [7,249])for(const y of [7,89])s+='<circle cx="'+x+'" cy="'+y+'" r="2.4" fill="#817062"/>'
 graphic(name,256,96,s+chips(256,96,390))
}
label('mn_signeda','A','WATER TWR','EAST  /  01','#8d3d17',brass,22)
label('mn_signedb','B','FREIGHT','WEST  /  02','#0b414b',ice,25)
label('mn_signedm','M','CUSTOMS','MID  /  03',inland,linen,24)
label('mn_signedp','G','GREYWATER','PORT  /  08',inland,linen,21)
label('mn_signedc','C','CHANNEL','NORTH  /  04',inland,ice,23)
label('mn_signeds','S','FERRY','SOUTH  /  07','#774633',linen,26)
for(const [id,letter,color,caption,dir] of [
 ['al','A',brass,'SHORT',-1],['ar','A',brass,'LONG',1],['bl','B',ice,'FREIGHT',-1],['br','B',ice,'YARD',1],
 ['at','A',brass,'TOWER',-1],['af','A',brass,'TOWER',0],['bf','B',ice,'GALLERY',0],['mf','M',linen,'CUSTOMS',0]
]){
 const arrow=dir===0?'M210 14L238 44H220V79H200V44H182Z':
   dir>0?'M183 38H213V21L243 48L213 75V58H183Z':'M241 38H211V21L181 48L211 75V58H241Z'
 const s='<rect width="256" height="96" fill="'+inland+'"/><rect x="4" y="4" width="248" height="88" fill="none" stroke="'+color+'" stroke-width="2"/><g fill="'+color+'" '+font+'><text x="14" y="74" font-size="72">'+letter+'</text><text x="72" y="55" font-size="20">'+caption+'</text><path d="'+arrow+'"/></g>'
 graphic('mn_arrow'+id,256,96,s+chips(256,96,400))
}
for(const [letter,color] of [['A',brass],['B',ice]]){
 const s='<circle cx="128" cy="128" r="123.5" fill="none" stroke="'+color+'" stroke-width="8" stroke-dasharray="53 9"/><circle cx="128" cy="128" r="110" fill="none" stroke="'+color+'" stroke-width="1.5"/><g '+font+' text-anchor="middle" fill="'+color+'"><text x="128" y="167" font-size="151">'+letter+'</text><text x="129" y="194" font-size="14" letter-spacing="3">GREYWATER</text></g>'
 graphic('{gw_site'+letter.toLowerCase(),256,256,s)
 const tab='<rect width="128" height="256" fill="'+(letter==='A'?'#a54d20':'#0f5664')+'"/><g fill="'+color+'" '+font+' text-anchor="middle"><text x="64" y="138" font-size="119">'+letter+'</text><text x="64" y="174" font-size="19" letter-spacing="2">PORT</text><path d="M11 8H117V14H11ZM11 21H117V24H11ZM11 231H117V234H11ZM11 240H117V247H11ZM34 185L64 203L94 185V197L64 215L34 197Z"/></g>'
 graphic('gw_flag'+letter.toLowerCase(),128,256,tab+chips(128,256,540))
}
graphic('mn_mark',128,32,'<rect width="128" height="32" fill="#25332f"/>'+Array.from({length:5},(_,i)=>'<path d="M'+(i*32-16)+' 0h16l16 32h-16z" fill="#fcbd40"/>').join('')+chips(128,32,150))
graphic('mn_warm',128,128,'<rect width="128" height="128" fill="#503120"/>'+Array.from({length:12},(_,i)=>'<rect x="'+(4+(i%4)*31)+'" y="'+(4+Math.floor(i/4)*42)+'" width="27" height="36" fill="'+['#d89850','#ffc577','#edaa5b','#b16e34'][i%4]+'"/>').join('')+chips(128,128,176))
graphic('gw_glass',128,128,'<rect width="128" height="128" fill="#253c42"/>'+Array.from({length:9},(_,i)=>'<rect x="'+(4+(i%3)*42)+'" y="'+(4+Math.floor(i/3)*42)+'" width="36" height="36" fill="'+['#6b9395','#487373','#87a6a3','#4d7a7a'][i%4]+'"/>').join('')+chips(128,128,190))
graphic('gw_roll',128,128,'<rect width="128" height="128" fill="#576b67"/>'+Array.from({length:16},(_,i)=>'<path d="M0 '+(8*i)+'h128v3H0Z" fill="#33403c"/><path d="M0 '+(8*i+3)+'h128v2H0Z" fill="#9aaba1"/>').join('')+chips(128,128,430))
graphic('gw_gutter',128,128,'<rect width="128" height="128" fill="#4c554d"/>'+Array.from({length:8},(_,i)=>'<rect x="4" y="'+(i*16+2)+'" width="120" height="9" rx="3" fill="#202f2d"/>').join('')+chips(128,128,140))
graphic('{gw_wire',128,128,'<g stroke="#5b6b63" stroke-width="3">'+Array.from({length:13},(_,i)=>'<path d="M'+i*24+' 0l-128 128M'+(i*24-128)+' 0l128 128"/>').join('')+'</g>')
wad(entries,'build/greywater.wad').then(sizes=>{
 fs.writeFileSync('build/sizes.json',JSON.stringify(sizes))
 console.log('Greywater',entries.length,'WAD3 textures')
})
