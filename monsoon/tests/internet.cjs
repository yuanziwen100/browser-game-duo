// Opt-in test. Makes real connections to PeerJS Cloud. No mock server or game input.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {buildSync} = require('esbuild');

const {text: bundle} = buildSync({
  entryPoints:[path.join(__dirname, '../src/internet.js')], bundle:true,
  format:'iife', globalName:'InternetTest', target:'es2020', minify:true,
  write:false, legalComments:'none'
}).outputFiles[0];
const url = pathToFileURL(path.join(__dirname, '../src/shell.html')).href;
const browsers = [], errors = [], sockets = [];
const wait = (p, condition, ms=12000) => p.waitForFunction(condition, null, {timeout:ms});
const create = async browser => {
  const p = await browser.newPage();
  p.on('pageerror', e => errors.push(e.message.slice(0,120)));
  p.on('websocket', ws => {
    const {protocol, hostname} = new URL(ws.url());
    const channel = {protocol, hostname, opened:false, closed:false};
    sockets.push(channel);
    ws.on('framereceived', f => {
      if (JSON.parse(f.payload).type === 'OPEN') channel.opened = true;
    });
    ws.on('close', () => {channel.closed = true;});
  });
  await p.goto(url);
  await p.addScriptTag({content:bundle});
  await p.evaluate(() => {
    window.events = [];
    window.link = InternetTest.createInternet((type, value, id) => events.push([type,value,id]));
    window.received = () => events.filter(([type]) => type === 'data').map(([,value]) => value);
  });
  return p;
};

async function pair(a,b) {
  const {codes:[room]} = await a.evaluate(() => link.host());
  assert.match(room,/^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/);
  await b.evaluate(code => link.join(code), room.toLowerCase().replace('-', ' '));
  for(const p of [a,b]) {
    await wait(p, () => events.some(([t]) => t === 'open'));
    assert.deepEqual(await p.evaluate(() => events.map(e=>e[0])), ['open']);
  }
  return room;
}

async function multi(a,b,c,d){
  await Promise.all([a,b,c,d].map(p=>p.evaluate(()=>{link.close();events.length=0;})));
  for(const max of [0,10,-1,2.5,'2',null]) {
    await assert.rejects(a.evaluate(limit=>link.host(limit),max),/来宾人数/);
  }
  for(const code of [[],null,{},'A'.repeat(100)]) {
    await assert.rejects(a.evaluate(value=>link.join(value),code),/房间号/);
  }
  assert.equal(await a.evaluate(async()=>{
    const req=link.host(9);
    link.close();
    return req.then(()=>false,e=>e.message.includes('已取消'));
  }),true);

  // Watch the real outgoing signaling connection, without inspecting room codes.
  await a.evaluate(()=>{
    window.openedSignals=0;
    window.WebSocket=class extends WebSocket {
      constructor(...args){
        super(...args);
        window.signal=this;
        this.addEventListener('message',e=>{
          if(JSON.parse(e.data).type==='OPEN') openedSignals++;
        });
      }
    };
  });
  const {codes:[room]}=await a.evaluate(()=>link.host(2));
  await Promise.all([b,c].map(p=>p.evaluate(code=>link.join(code),room)));
  await wait(a,()=>events.filter(([t])=>t==='open').length===2);
  for(const [p,mark] of [[b,'来宾甲'],[c,'来宾乙']]){
    assert.equal(await p.evaluate(text=>link.send(text),mark),true);
  }
  await wait(a,()=>received().length===2);
  const [first,second,opens]=await a.evaluate(()=>[
    events.find(([,d])=>d==='来宾甲')[2], events.find(([,d])=>d==='来宾乙')[2],
    events.filter(([t])=>t==='open').map(e=>e[2])
  ]);
  assert(opens[0]>0&&opens[1]>opens[0]);
  assert.deepEqual(new Set([first,second]),new Set(opens));
  for(const p of [b,c])assert(await p.evaluate(()=>events.length===1&&events[0][0]==='open'&&events[0][2]>0));
  assert(await a.evaluate(()=>{
    for(const id of [null,'1',0,-1,0.3,1e9]) if(link.send('invalid',id)||link.drop(id)) return false;
    return !link.drop() && !link.send({text:'non-string'});
  }));
  await assert.rejects(d.evaluate(code=>link.join(code),room),/房间已满|房间不存在/);
  assert.equal(await d.evaluate(()=>events.length),0);
  assert(await a.evaluate(id=>link.send('只给甲',id)&&link.send('全体集合'),first));
  await wait(b,()=>received().at(-1)==='全体集合');
  await wait(c,()=>received().at(-1)==='全体集合');
  assert.deepEqual(await b.evaluate(()=>received()),['只给甲','全体集合']);
  assert.deepEqual(await c.evaluate(()=>received()),['全体集合']);
  console.log('PASS 同时加入两名来宾、拒绝超额和无效输入、按连接编号定向发送及广播');

  assert(await a.evaluate(id=>link.drop(id)&&!link.drop(id)&&!link.send('old',id),first));
  await wait(b,()=>events.at(-1)?.[0]==='close');
  assert(await a.evaluate(id=>events.at(-1)[0]==='leave'&&events.at(-1)[2]===id,first));
  assert(await a.evaluate(id=>{
    signal.close();
    return link.send('信令中断，保留队伍',id);
  },second));
  await wait(c,()=>received().at(-1)==='信令中断，保留队伍');
  assert(await c.evaluate(()=>link.send('仍在线')));
  await wait(a,()=>received().includes('仍在线'));
  await wait(a,()=>openedSignals>=2,30000);
  assert(await b.evaluate(code=>link.join(code).then(()=>link.send('重新加入')),room));
  await wait(a,()=>received().includes('重新加入'));
  const fresh=await a.evaluate(()=>events.find(([,d])=>d==='重新加入')[2]);
  assert(fresh>opens[1]);
  assert(await a.evaluate(id=>link.send('欢迎回来',id),fresh));
  await wait(b,()=>received().at(-1)==='欢迎回来');
  assert.equal(await c.evaluate(()=>received().at(-1)),'信令中断，保留队伍');
  console.log('PASS 单独移除一名来宾，断开真实信令连接后仍能传数据，恢复后用原房间号重新加入');

  // Simulate one silent guest at the data-channel boundary, keeping the second
  // guest alive. Exercise the 18-second production watchdog without fake time.
  await b.evaluate(()=>{
    const original=RTCDataChannel.prototype.send;
    RTCDataChannel.prototype.send=function(packet){
      if(packet!=='ping') return original.call(this,packet);
    };
    window.restore=()=>{RTCDataChannel.prototype.send=original;};
  });
  await a.waitForFunction(id=>events.some(([type,text,peer])=>type==='leave'&&peer===id&&text.includes('长时间')),fresh,{timeout:27000});
  await b.evaluate(()=>restore());
  assert.equal(await a.evaluate(()=>events.filter(([t])=>t==='leave').length),2);
  assert(await a.evaluate(()=>link.send('其余来宾不受影响')));
  await wait(c,()=>received().at(-1)==='其余来宾不受影响');
  await c.evaluate(()=>link.close());
  await wait(a,()=>events.filter(([t])=>t==='leave').length===3);
  assert.equal(await a.evaluate(()=>events.some(([t])=>t==='close')||link.send('无人')),false);
  await d.evaluate(code=>link.join(code),room);
  await wait(a,()=>events.filter(([t])=>t==='open').length===4);
  assert(await a.evaluate(id=>events.at(-1)[2]>id,fresh));
  await a.evaluate(()=>link.close());
  await wait(d,()=>events.at(-1)?.[0]==='close');
  console.log('PASS 真实心跳超时只移除沉默来宾、全员离开后可再加入、房主退出关闭余下连接');
}

// Opt in with --full for an additional real ten-player room. Open nine new
// browser contexts gradually so ordinary smoke runs stay small.
async function fullRoom(){
  const a=await create(browsers[0]);
  const guests=[];
  const {codes:[room]}=await a.evaluate(()=>link.host(9));
  for(let k=0;k<9;k++){
    guests.push(await create(browsers[1]));
  }
  await Promise.all(guests.map(async(p,i)=>{
    await p.waitForTimeout(i*240);
    assert(await p.evaluate(({room,i})=>link.join(room).then(()=>link.send('player'+i)),{room,i}));
  }));
  await wait(a,()=>received().length===9);
  const accepted=await a.evaluate(()=>events.filter(([t])=>t==='data').map(([,msg,id])=>[msg,id]));
  assert.equal(new Set(accepted.map(([,id])=>id)).size,9);
  assert(await a.evaluate(list=>{
    for(const [msg,id] of list)if(!link.send('ack:'+msg,id))return false;
    return link.send('start');
  },accepted));
  await Promise.all(guests.map(async(p,i)=>{
    await wait(p,()=>received().at(-1)==='start');
    assert.deepEqual(await p.evaluate(()=>received()),['ack:player'+i,'start']);
  }));
  await a.evaluate(()=>link.close());
  await Promise.all(guests.map(p=>wait(p,()=>events.at(-1)?.[0]==='close')));
  console.log('PASS 1 名房主和 9 名来宾均已连接，9 路定向回复、全员广播和整房关闭');
}

async function run(){
  for(let k=0;k<2;k++) browsers.push(await chromium.launch({channel:'chrome',headless:true}));
  const [a,b,c] = await Promise.all([create(browsers[0]), create(browsers[1]), create(browsers[1])]);
  await assert.rejects(b.evaluate(() => link.join('00-INVALID')), /房间号/);
  assert.equal(await a.evaluate(() => link.send('first')), false);
  assert.equal(sockets.length,0, 'no connection before room creation');
  const room = await pair(a,b);
  assert.equal(sockets.filter(s => s.opened).length, 2);
  console.log('PASS 两个独立浏览器通过 PeerJS 公网服务建立连接');
  const frames = 160;
  const lateJoin = c.evaluate(code => link.join(code).then(()=>false,e => /房间不存在|房间已满|未能与队友/.test(e.message)), room);
  await Promise.all([a,b].map((p,k)=>p.evaluate(async ({k,frames})=>{
    if (link.send('a'.repeat(65537)) || link.send('雨'.repeat(22000))) throw Error('oversize accepted');
    for(const value of ['ping','\ufeff雨幕行动🌧','x'.repeat(65536)]) {
      if (!link.send(value)) throw Error('message not accepted');
    }
    for(let i=0;i<frames;i++) {
      if (!link.send(JSON.stringify({from:k, i, value:'水'.repeat(2700)}))) throw Error('frame rejected');
      await new Promise(r=>setTimeout(r,20));
    }
  },{k,frames})));
  for(const [k,p] of [a,b].entries()){
    await p.waitForFunction(n => received().length>=n, frames+3, {timeout:8000});
    assert.equal(await p.evaluate(({k,frames}) => {
      const [ping,text,large,...data] = received();
      return ping==='ping' && text==='\ufeff雨幕行动🌧' && large==='x'.repeat(65536) &&
        data.length===frames && data.every((str,i) => {
          const frame = JSON.parse(str);
          return frame.i===i && frame.from===1-k && frame.value==='水'.repeat(2700);
        });
    },{k,frames}),true);
  }
  console.log('PASS 双向各 160 条连续帧、中文、65536 字节边界、超长拒绝，顺序与内容相符');
  assert.equal(await lateJoin, true);
  assert.equal(await c.evaluate(() => events.length),0);
  assert(sockets.every(s=>s.closed),'signaling retired for both peers and the rejected guest');
  await a.waitForTimeout(5300);
  assert.equal(await a.evaluate(()=>link.send('after-idle')),true);
  await wait(b,()=>received().at(-1)==='after-idle');
  console.log('PASS 客满拒绝第三人、心跳期间无游戏流量、房间服务已断开');
  await b.evaluate(()=>link.close());
  await wait(a,()=>events.at(-1)?.[0]==='close');
  for(const [p,n] of [[a,1],[b,0]]) {
    assert.equal(await p.evaluate(()=>events.filter(e=>e[0]==='close').length),n);
    await p.evaluate(()=>events.length=0);
  }
  assert.notEqual(await pair(b,a),room);
  await b.evaluate(()=>link.send('second'));
  await wait(a,()=>received()[0]==='second');
  await a.evaluate(()=>link.close());
  await b.evaluate(()=>link.close());
  assert.equal(await c.evaluate(async()=>{
    const request = link.host();
    link.close();
    return request.then(()=>false,e=>e.message.includes('已取消'));
  }),true);
  assert.equal(sockets.every(s=>s.protocol==='wss:' && s.hostname==='0.peerjs.com'), true);
  assert.deepEqual(errors,[]);
  console.log('PASS 断线清理、互换房主重新连接、主动取消、零未捕获错误');
  await multi(a,b,c,await create(browsers[1]));
  if (process.argv.includes('--full')) await fullRoom();
  assert.equal(sockets.every(s=>s.protocol==='wss:' && s.hostname==='0.peerjs.com'),true);
  assert.deepEqual(errors,[]);
}
run().catch(e=>{console.error(e.stack.slice(0,640));process.exitCode=1;})
  .finally(()=>Promise.all(browsers.map(b=>b.close())));
