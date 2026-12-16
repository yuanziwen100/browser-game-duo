const fs=require('node:fs'),path=require('node:path'),{wad}=require('./wad.cjs')
const root=path.resolve(__dirname,'../..'),out=path.join(root,'monsoon-map/build'),img=n=>path.join(root,'monsoon/art/'+n+'.webp')
fs.mkdirSync(out,{recursive:true})
const list=[]
const svg=(w,h,content)=>Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+content+'</svg>')
function graphic(id,w,h,body){list.push([id,svg(w,h,body),w,h])}
const solid=(id,t)=>graphic(id,16,16,'<rect width="16" height="16" fill="'+t+'"/>')
const texture=(id,file,w=256,h=w,tint,lift=0)=>list.push([id,img(file),w,h,{tint,lift}])
for(let [id,color] of Object.entries({sky:'#6fbded',CLIP:'#aa00cc',AAATRIGGER:'#f45aa1',NULL:'#d5c562',ORIGIN:'#60972e',
 mn_amber:'#ffbd56',mn_lamp:'#fff4bb',mn_cool:'#c0f3ef',mn_black:'#232622',mn_clay:'#833f2c',mn_tar:'#18201f',mn_cable:'#241e1c',mn_moss:'#464931',mn_gold:'#dfa530',mn_fog:'#657f7a'}))solid(id,color)
for(let x of [
 ['mn_mud','mud',256,256,[.85,1,.99],2],['mn_bark','board',128,256,[.78,.86,.75]],['mn_wood','board',256,256,[1.17,1.07,.87],5],
 ['mn_pier','board',256,256,[.93,.97,.94],9],['mn_pine','board',128,128,[1.09,.92,.76]],['mn_door','door',128,256],
 ['mn_slab','stone',256,256,[.91,.92,.97]],['mn_tin','tin',256,256,[.9,.95,.92]],['mn_shutter','shutters',128,128],
 ['mn_shed','shed',256,256,[.94,1.11,1.03]],['mn_rust','tin',256,256,[.92,.63,.48]],['mn_tarp','canvas',256,256,[.86,.93,.95],12],
 ['mn_metal','alloy',128,128,[1.13,1.25,1.31],7],['mn_case','case',128,128],['mn_box','cargo',176,176],['mn_mat','bamboo',256,256,[.97,1,.93]],
 ['mn_rocks','rock',256,256,[.87,1.16,.99]],['mn_canvas','khaki',128,128],['mn_olive','fatigue',128,128],['mn_red','bandana',128,128,[1.34,.97,.91]],
 ['mn_night','stone',128,128,[.28,.32,.31]],['!mnriver','alloy',128,128,[.76,1.32,1.35],13],['mn_bed','rock',128,128,[.26,.38,.35]],
 ['{mnpalm','palm',96,176,[.73,.8,.81]],['{mnbush','bush',160,160,[.64,.76,.74]],
 ['{mnfern','fern',128,128,[.75,.78,.73]],['{mnoak','oak',256,256,[.65,.78,.73]],['{mnbanana','banana',128,256],
 ['{mntree','rubber',256,256,[.75,.81,.8]],['{mngrass','grass',256,128,[.8,.83,.73]],['{mnlogo','logo',256,96],
 ['{mnlitter','litter',128,128],['{mnhedge','hedge',128,128,[.74,.95,.71]],
])texture(...x)
function noise(seed){return ()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)}
const rand=noise(47584)
function chips(n,w,h){
 let out=''
 for(let i=0;i<n;i++)out+='<rect fill="'+(i%3?'#111b16':'#e5e3b8')+'" fill-opacity="'+(.09+rand()*.29)+'" x="'+rand()*w+'" y="'+rand()*h+'" width="'+(.36+rand()**5*15)+'" height="'+(.5+rand()**4*2.8)+'"/>'
 return out
}
function label(n,t,sub,color,accent,mark,fs=24){
 let body='<rect fill="'+color+'" width="256" height="96"/><rect x="3" y="3" width="250" height="90" fill="none" stroke="'+accent+'" stroke-width="2"/>'
 body+='<rect x="9" y="9" width="75" height="78" fill="'+accent+'"/><g fill="'+color+'">'+mark+'</g>'
 body+='<g fill="'+accent+'" font-family="Arial, Helvetica, sans-serif" font-weight="900"><text x="94" y="46" font-size="'+fs+'">'+t+'</text><path d="M94 54H242" stroke="'+accent+'" stroke-width="2"/><text x="94" y="76" font-size="15" letter-spacing="1">'+sub+'</text></g>'
 for(let x of [6,250])for(let y of [6,90])body+='<circle fill="#443c2c" cx="'+x+'" cy="'+y+'" r="2.1"/>'
 graphic(n,256,96,body+chips(285,256,96))
}
const A='<path fill-rule="evenodd" d="M18 78L34 17H58L76 78H60L57 65H36L33 78ZM39 52H54L46 29Z"/>'
const B='<path fill-rule="evenodd" d="M23 18H53Q71 18 71 34Q71 44 62 47Q73 50 73 61Q73 78 54 78H23ZM39 30V42H51Q57 42 57 36T51 30ZM39 53V66H52Q59 66 59 59T52 53Z"/>'
const boat='<path d="M46 15L24 38H38V56H54V38H68ZM17 59H76L63 72H30Z"/><path d="M20 79H72" stroke="#123f3e" stroke-width="5"/>'
label('mn_signeda','RIVERSIDE','WEST   /   01','#ae4f28','#ffe7b1',A,23)
label('mn_signedb','STORAGE','NORTH   /   02','#15455a','#f2d78d',B,24)
label('mn_pierid','EVAC','SOUTH PIER','#104a43','#bfefc9',boat,31)
label('mn_ferry','MEI LAN','RIVER PORT','#643926','#f8d58b',boat,27)
for(let i=0;i<2;i++){
 graphic('mn_arrow'+i,128,64,'<rect width="128" height="64" fill="#353e34"/><g transform="'+(i?'translate(128 0) scale(-1 1)':'')+'"><path fill="#edcb77" d="M8 32L39 6H56L35 24H117V40H35L56 58H39Z"/></g>'+chips(150,128,64))
}
graphic('mn_mark',128,32,'<rect width="128" height="32" fill="#2f332a"/>'+Array.from({length:5},(_,i)=>'<path d="M'+(i*32-16)+' 0h16l16 32h-16z" fill="#f9bb45"/>').join('')+chips(120,128,32))
graphic('mn_warm',128,128,'<rect width="128" height="128" fill="#503120"/>'+Array.from({length:12},(_,i)=>'<rect x="'+(4+(i%4)*31)+'" y="'+(4+Math.floor(i/4)*42)+'" width="27" height="36" fill="'+['#d89850','#ffc577','#edaa5b','#b16e34'][i%4]+'"/>').join('')+chips(176,128,128))
graphic('{mngrill',128,128,'<g stroke="#615b45" stroke-width="3">'+Array.from({length:13},(_,i)=>'<path d="M'+i*24+' 0l-128 128M'+(i*24-128)+' 0l128 128"/>').join('')+'</g>')
graphic('{mnrung',64,128,'<g fill="#c48f37"><path d="M5 0H11V128H5ZM53 0H59V128H53Z"/>'+Array.from({length:8},(_,i)=>'<rect x="10" y="'+(i*16+6)+'" width="44" height="4"/>').join('')+'</g>')
graphic('mn_banner',128,256,'<rect width="128" height="256" fill="#8d281e"/><g fill="#ebbd63"><path d="M8 63L44 80L64 112L84 80L120 63L110 100L68 135H60L18 100Z M45 73L64 45L83 73L64 96Z"/><path d="M12 12H116V17H12ZM12 221H116V226H12ZM12 232H116V237H12Z"/><text font-family="Arial" font-weight="bold" font-size="24" x="34" y="184">M / 7</text></g>'+chips(420,128,256))
graphic('mn_wheel',128,128,'<rect width="128" height="128" fill="#1d211f"/><circle cx="64" cy="64" r="58" fill="#2e302d" stroke="#151816" stroke-width="5"/><circle cx="64" cy="64" r="29" fill="#615e49" stroke="#393b32" stroke-width="7"/><circle cx="64" cy="64" r="13" fill="#393a2f"/>'+chips(240,128,128))
wad(list,path.join(out,'monsoon.wad')).then(sizes=>{
 fs.writeFileSync(path.join(out,'sizes.json'),JSON.stringify(sizes))
 console.log('built WAD',list.length,fs.statSync(path.join(out,'monsoon.wad')).size)
})
