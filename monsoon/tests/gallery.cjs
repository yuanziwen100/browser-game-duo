const {chromium}=require('playwright'),fs=require('fs'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 const urls=[],errors=[];
 const arg=process.argv[2]||'dist/dev.html';
 const file=pathToFileURL(arg).href;
 for(let [id,width,height,hasTouch] of [['room',1440,900,false],['pocket',393,852,true],['wide',844,390,true]]){
  const p=await b.newPage({viewport:{width,height},hasTouch,offline:true});p.setDefaultTimeout(14000);
  p.on('pageerror',e=>{errors.push(e.message);console.log('err',e.stack.slice(0,450))});
  p.on('console',m=>{if(m.type()==='error'){if(!errors.length)console.error(m.text().slice(-1200));errors.push(m.text().slice(0,233))}});
  p.on('request',r=>{if(/^https?:/.test(r.url()))urls.push(r.url())});
  const press=k=>p.keyboard.press(k),click=s=>hasTouch?p.tap(s):p.click(s);
  const mode=name=>p.waitForSelector('body[data-mode="'+name+'"]');
  const shot=async s=>{await p.waitForTimeout(310);let file='tests/'+id+'-'+s+'.jpg';await p.screenshot({path:file,quality:96});assert(!errors.length,errors.join('|').slice(-540));console.log(file)};
  await p.goto(file);
  await mode('menu');await shot('menu');
  await click('#menu [data-act=gallery]');await mode('gallery');await shot('enter');
  await click('#gallery [data-rangeid="0"]');await click('#gallery [data-freeze]');await shot('face');
  const drag=async(n)=>{
   const x=Math.round(width*.51),y=Math.round(height*.42);
   if(hasTouch){
    const c=await p.context().newCDPSession(p);
    const tp=(type,points)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))});
    await tp('touchStart',[[x,y]]);await tp('touchMove',[[x+n,y-36]]);await tp('touchEnd',[]);
    await tp('touchStart',[[x-66,y],[x+66,y]]);await tp('touchMove',[[x-36,y],[x+36,y]]);await tp('touchEnd',[]);await c.detach();
   }else{
    await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+n,y-26,{steps:9});await p.mouse.up()
   }
  };
  await drag(width*.301);await shot('side');
  await click('#gallery [data-look="1"]');await shot('clay');
  await click('#gallery [data-rangeid="2"]');await shot('full');
  await click('#gallery [data-center]');await click('#gallery [data-look="0"]');
  for(let k of (id==='room'?[1,2,3]:[3])){
   await click('#gallery [data-unit="'+k+'"]');await shot('unit'+k)
  }
  if(!hasTouch){
   await press('ArrowRight');assert.equal(await p.getAttribute('[data-unit="0"]','aria-pressed'),'true');
   await press('g');await press('r');await press('Space');await shot('neutral');
   await p.mouse.move(width*.6,height*.6);await p.mouse.wheel(0,-150);await p.mouse.wheel(0,-150);await shot('clayclose');
   await press('Escape');await mode('menu');await press('i');await mode('gallery');await press('i')
  }else await click('#gallery .back');
  await mode('menu');await click('#start');await mode('play');await p.close()
 }
 assert.deepEqual(errors,[]);assert.deepEqual(urls,[]);console.log('PASS gallery, keyboard, touch, offline');
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,1050));process.exitCode=1})
