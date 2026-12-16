const {chromium}=require('playwright'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({viewport:{width:1536,height:864},deviceScaleFactor:1.75,offline:true});
  p.on('pageerror',e=>console.log(e.stack?.slice(0,500)));
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,300))});
  let b0=Date.now();
  await p.goto(pathToFileURL('dist/dev.html').href);
  await p.waitForFunction(()=>!!window.lab);console.log('startup seconds',(Date.now()-b0)/1000);
  for(let quality of [1,2,0]){
   let result=await p.evaluate(async q=>{
    lab.settings.quality=q;lab.stage.resize(q);lab.act('again');
    const g=lab.g,ctrl=lab.control;
    let a=[],prev=performance.now(),start=prev;
    ctrl.fire=true;
    for(let i=0;i<308;i++){
     let time=await new Promise(requestAnimationFrame),dt=time-prev;
     prev=time;
     if(i>15)a.push(dt);
     g.p.yaw=.51*Math.sin((time-start)*.00218);g.p.pitch=.041*Math.sin((time-start)*.0037)-.043;
     ctrl.aim=i>79&&i<163;ctrl.mz=i>72&&i<118?.78:0;
     if(g.state!=='live')break;
    }
    let fps=1000*a.length/a.reduce((t,u)=>t+Math.max(.1,u),0);
    a.sort((x,y)=>x-y);
    lab.act('menu');
    const pct=N=>a[Math.floor(a.length*N)].toFixed(2);
    const {r}=lab.stage.env;
    return {requested:q,used:lab.stage.quality,width:r.domElement.width,height:r.domElement.height,fps:fps.toFixed(2),median:pct(.5),slow95:pct(.95),slow99:pct(.99),length:a.length,kills:g.score.kills,n:r.info.memory}
   },quality);
   console.log(result)
  }
 }finally{await b.close()}
})();
