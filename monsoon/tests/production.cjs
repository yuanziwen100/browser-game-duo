const {chromium}=require('playwright'),fs=require('fs'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 const base=process.argv[2]||'dist/monsoon.html',file=pathToFileURL(base).href;
 assert(!fs.readFileSync(base,'utf8').includes('window.lab'));
 const p=await b.newPage({viewport:{width:1920,height:1080},offline:true}),errs=[],requests=[];
 p.on('pageerror',e=>errs.push(e.stack.slice(0,331)));p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url().slice(0,160))});
 p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,214))});p.setDefaultTimeout(17000);
 const press=key=>p.keyboard.press(key),click=s=>p.locator(s).first().click();
 const mode=async name=>{await p.waitForSelector('body[data-mode="'+name+'"]');await p.waitForTimeout(60)};
 const shot=async n=>{await p.waitForTimeout(142);await p.screenshot({quality:98,path:'dist/'+n+'.jpg'})};
 const sheet=async label=>{await mode('panel');assert.equal((await p.locator('#sheetTitle').innerText()).trim(),label)};
 await p.goto(file);
 await p.waitForSelector('#start');assert.equal(await p.evaluate(()=>typeof window.lab),'undefined');
 await p.waitForTimeout(182);await shot('menu');
 await click('#menu [data-act=settings]');await sheet('设置');await click('[data-option=quality][data-value="2"]');
 await click('[data-toggle=numbers]');await click('[data-toggle=numbers]');await click('#panel [data-act=back]');
 await mode('menu');await click('#start');assert.equal(await p.locator('#skip').count(),0);await mode('play');
 if(!await p.evaluate(()=>!!document.pointerLockElement))await p.mouse.click(938,544);
 await shot('raw');
 assert.equal(await p.evaluate(()=>document.querySelector('#world').width),1920);
 await press('f');await mode('bench');assert.equal((await p.innerText('#moduleName')).trim(),'翠环瞄具');
 await press('Tab');await mode('play');
 await shot('shot');
 await press('b');await mode('bench');await press('f');assert.match(await p.innerText('#equip'),/继续行动/);
 await press('f');await mode('play');await press('m');await sheet('行动地图');
 assert.equal(await p.isDisabled('[data-pin="0"]'),true);await click('[data-pin="4"]');assert.equal(await p.locator('[data-pin="4"]').getAttribute('class'),'pin');
 await shot('map');await press('m');await mode('play');
 await press('h');await sheet('操作指南');await press('h');await sheet('行动暂停');
 await click('[data-act=resume]');await mode('play');
 await p.mouse.down({button:'right'});await p.waitForTimeout(242);await p.mouse.down();
 await p.waitForTimeout(154);await p.mouse.up();await shot('aim');await p.mouse.up({button:'right'});
 await press('2');await p.waitForTimeout(510);await press('Tab');await mode('bench');assert.equal(await p.getAttribute('[data-kind="1"]','aria-pressed'),'true');
 await press('b');await mode('play');await press('p');await sheet('行动暂停');
 await click('[data-act=exit]');await sheet('结束本次行动？');await click('[data-act=menu]');await mode('menu');
 await p.reload();await mode('menu');
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('monsoon.demo.options')).quality),2);
 await press('Enter');await mode('play');await press('m');await sheet('行动地图');
 assert.equal(await p.isDisabled('[data-pin="0"]'),false);
 console.log({file:base,errors:errs,requests});assert.deepEqual(errs,[]);assert.deepEqual(requests,[]);
 console.log('OFFLINE PRODUCTION PASSED')
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,1320));process.exitCode=1})
