/* Build the map's own panorama and a seamless original rain ambience.
   Usage: node src/atmosphere.cjs [optional-path-to-pano.webp] */
const fs = require('node:fs')
const path = require('node:path')
const sharp = require('sharp')
const destination = path.resolve(__dirname, '../package/cstrike')
const pano = process.argv[2] || path.resolve(__dirname, '../../monsoon/art/pano.webp')
const {sin,cos,atan2,round,floor,min,max,abs,exp,hypot,PI} = Math
const tau = 2 * PI
const fade = v => { v = min(1,max(0,v)); return v*v*(3-2*v) }
const mix = (a,b,t) => a+(b-a)*t

// FWGS xash3d-fwgs 6a864b9, engine/client/dll_int/ref_common.c,
// ref/common/ref_skybox.c (r_skyTexOrder) and ref/gl/gl_warp.c (st_to_vec).
// s runs left to right. TGA has a lower-left origin, so t increases upward.
const faces = {
  rt:(s,t)=>[1,-s,t], lf:(s,t)=>[-1,s,t],
  bk:(s,t)=>[s,1,t], ft:(s,t)=>[-s,-1,t],
  up:(s,t)=>[-t,-s,1], dn:(s,t)=>[t,-s,-1]
}

async function skybox() {
  const file = path.join(destination,'gfx/env')
  fs.mkdirSync(file,{recursive:true})
  const {data,info:{width:w,height:h,channels}} =
    await sharp(pano).removeAlpha().raw().toBuffer({resolveWithObject:true})
  if (w!==2*h || channels!==3) throw new Error('Expected an RGB 2:1 panorama')
  const size=512, overlap=.045, horizon=.55, compression=3.2
  const bearing=-22*PI/180 // north by west, engine yaw 112 degrees
  const gleam=(.58068-overlap/2)/(1-overlap)
  const pole=[0,0,0,0,0,0]
  for (let x=0;x<w;x++) for (let c=0;c<3;c++) {
    pole[c]+=data[x*3+c]/w
    pole[c+3]+=data[(w*(h-1)+x)*3+c]/w
  }
  const sample = (u, v, c) => {
    const x=u*(w-1), y=v*(h-1)
    const x0=min(w-2,floor(x)), y0=min(h-2,floor(y))
    const a=(y0*w+x0)*3+c, b=a+w*3
    return mix(mix(data[a],data[a+3],x-x0),mix(data[b],data[b+3],x-x0),y-y0)
  }
  for(const [suffix,vector] of Object.entries(faces)) {
    const tga=Buffer.alloc(18+size*size*3)
    tga[2]=2 // uncompressed true-color BGR
    tga.writeUInt16LE(size,12)
    tga.writeUInt16LE(size,14)
    tga[16]=24
    let p=18
    for(let row=0;row<size;row++) for(let col=0;col<size;col++) {
      // Include both endpoints to make the twelve shared edges identical.
      const [x,y,z]=vector(2*col/(size-1)-1,2*row/(size-1)-1)
      const distance=hypot(x,y)
      const turn=gleam+(atan2(x,y)-bearing)/tau
      let u=(turn-floor(turn))*(1-overlap)+overlap/2
      const span=z>=0?horizon:1-horizon
      const v=horizon-2*span/PI*atan2(z*compression*horizon/span,distance)
      const poleMix=fade((atan2(abs(z),distance)*180/PI-64)/26)
      // Use overlapping longitudes across the join of the source panorama.
      if (u>1-overlap) u-=1-overlap
      const join=fade(u/overlap)
      for (let c=2;c>=0;c--) {
        const color=sample(u,v,c)
        const around=u<overlap?mix(sample(u+1-overlap,v,c),color,join):color
        tga[p++]=round(mix(around,pole[c+(z<0?3:0)],poleMix))
      }
    }
    fs.writeFileSync(path.join(file,'mlstorm'+suffix+'.tga'),tga)
  }
  console.log('mlstorm: 6 x 512x512, uncompressed BGR24')
}

function rain() {
  const rate=22050, seconds=22, frames=rate*seconds
  const wave=new Float64Array(frames)
  let seed=0x32be9b5a
  const next=()=>{
    seed^=seed<<13; seed^=seed>>>17; seed^=seed<<5
    return (seed>>>0)/4294967296
  }
  // Run each circular stream twice so the filters retain their tails across
  // the loop boundary. All slow amplitude curves use whole cycles per loop.
  function band(lo,hi) {
    const a=1-exp(-tau*lo/rate), b=1-exp(-tau*hi/rate)
    const r=new Float64Array(frames)
    let lp=0,m1=0,m2=0,m3=0,sum=0,begin=seed
    for(let pass=0;pass<2;pass++) {
      seed=begin
      for(let i=0;i<frames;i++) {
        const input=next()+next()+next()-1.5
        m1+=b*(input-m1)
        m2+=b*(m1-m2)
        m3+=b*(m2-m3)
        lp+=a*(m3-lp)
        r[i]=m3-lp
        if(pass) sum+=r[i]*r[i]
      }
    }
    const gain=Math.sqrt(frames/sum)
    for(let i=0;i<frames;i++) r[i]*=gain
    return r
  }
  const wind=band(87,520), river=band(260,1610), leaves=band(1150,4950)
  const air=band(4200,9300), rumble=band(29,142), roll=band(69,289)
  const pulse=(t,at,width)=>exp(-((t-at)*(t-at))/(width*width))
  for(let i=0;i<frames;i++) {
    const a=tau*i/frames, t=i/rate
    const gust=1+.115*sin(a*3+1.6)+.066*sin(a*7)+.035*cos(a*17)
    wave[i]=wind[i]*(.25+.055*sin(a*2)) + river[i]*(.27+.023*cos(a*4))
      +gust*(.32*leaves[i]+.215*air[i])
    // A distant roll across the water with several soft, overlapping returns.
    const thunder=.92*pulse(t,8.65,.6)+.64*pulse(t,9.58,1.1)+.38*pulse(t,11.6,1.67)
    wave[i]+=rumble[i]*thunder*(.83+.12*sin(a*34)+.08*cos(a*51))
      +roll[i]*(.29*pulse(t,8.44,.23)+.23*pulse(t,9.11,.46)+.09*pulse(t,10.8,1.38))
  }
  function drop(at, gain, body, decay, liquid) {
    let tail=0
    for(let j=0;j<decay*6*rate;j++) {
      const time=j/rate, env=exp(-time/decay)*fade(j/8)
      const noise=next()+next()-1
      tail+=.52*(noise-tail)
      const splash=liquid ? sin(tau*(body*time+.12*body*time*time/decay)) : 0
      wave[(at+j)%frames]+=gain*env*(1.8*tail+.45*noise+.52*splash)
    }
  }
  for(let k=0;k<seconds*126;k++) {
    const at=floor(next()*frames)
    const close=next()<.095
    const gain=(.18+.68*next()**2)*(close?2.5:1)
    drop(at,gain,680+1930*next(),.002+next()*.007,close&&next()<.54)
    if(close) drop(at+floor(rate*(.013+next()*.044)),gain*.42,780+next()*1420,.007,true)
  }
  // Sparse distant insects, rendered with soft, individually detuned pulses.
  for(const [start,pitch,count] of [[1.42,3840,5],[3.13,3910,3],[14.43,3280,5],[19.09,3690,4]]) {
    for(let i=0;i<count;i++) {
      const at=floor(rate*(start+i*.072+next()*.006)), len=floor(rate*(.033+next()*.013))
      const freq=pitch+next()*90, volume=.047+next()*.049
      let phase=0
      for(let j=0;j<len;j++) {
        const u=j/len
        phase+=tau*(freq+135*sin(PI*u)+62*(next()-.5))/rate
        wave[(at+j)%frames]+=volume*sin(phase)*sin(PI*u)**1.6
      }
    }
  }
  let energy=0, peak=0, mean=0
  for (const sample of wave) mean+=sample/frames
  for (const value of wave) { energy+=(value-mean)**2; peak=max(peak,abs(value-mean)) }
  const gain=min(.7/peak,.080/Math.sqrt(energy/frames))
  const pcm=Buffer.alloc(frames*2)
  for(let i=0;i<frames;i++) pcm.writeInt16LE(round((wave[i]-mean)*gain*32767),i*2)

  // GoldSrc / FWGS snd_wav.c expects cue.dwSampleOffset at chunk byte 32,
  // LIST.adtl.ltxt length at byte 24 and "mark" at byte 28.
  function number(n,bytes=4) { const v=Buffer.alloc(bytes); v.writeUIntLE(n,0,bytes); return v }
  const word=n=>number(n,2), id=v=>Buffer.from(v,'ascii')
  function chunk(name,...parts) {
    const content=Buffer.concat(parts)
    return Buffer.concat([id(name),number(content.length),content,Buffer.alloc(content.length%2)])
  }
  const wav=chunk('RIFF',id('WAVE'),
    chunk('fmt ',word(1),word(1),number(rate),number(rate*2),word(2),word(16)),
    chunk('cue ',number(1),number(1),number(0),id('data'),number(0),number(0),number(0)),
    chunk('LIST',id('adtl'),chunk('ltxt',number(1),number(frames),id('mark'),Buffer.alloc(8))),
    chunk('data',pcm))
  const directory=path.join(destination,'sound/monsoon')
  fs.mkdirSync(directory,{recursive:true})
  fs.writeFileSync(path.join(directory,'drizzle.wav'),wav)
  console.log('drizzle.wav: '+seconds+'s, 22050 Hz PCM16 mono, loop [0,'+frames+')')
}

skybox().then(rain).catch(e=>{console.error(e);process.exitCode=1})
