#!/usr/bin/env node
'use strict';
// The default checks run with Node alone. --browser also exercises the UI offline.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { parseArgs } = require('node:util');
const { gunzipSync } = require('node:zlib');
const { readBsp } = require('./bsp.cjs');
const locate = require('./resolve.cjs');
const { values: args } = parseArgs({options:{
  bsp:{type:'string'}, html:{type:'string'}, browser:{type:'boolean'}, shots:{type:'string'}
}});

function checkData() {
  assert(args.html && args.bsp, 'Expected --bsp <cs_monsoon.bsp> --html <preview.html> [--browser] [--shots <folder>]');
  const input = fs.readFileSync(args.bsp);
  const map = readBsp(input);
  const html = fs.readFileSync(args.html, 'utf8');
  const tag = '<script>const MAP_DATA=';
  const start = html.indexOf(tag);
  assert(start >= 0 && html.includes('three.js authors'));
  const scene = JSON.parse(html.slice(start + tag.length, html.indexOf(';</script>', start)));
  const stats = scene.stats;
  assert.deepEqual(stats, map.stats, 'HTML was built from a different map');
  assert.equal(stats.mismatches, 0);
  assert.equal(stats.lit + stats.unlit, stats.visible);
  assert.equal(stats.skipped + stats.visible, stats.faces);
  assert(stats.lit > 0 && stats.masked > 0 && stats.usedModels > 1 && stats.skipped > 0);
  assert.equal(scene.environment.sky, 'mlstorm');
  assert.deepEqual(Object.keys(scene.sky).sort(), ['bk','dn','ft','lf','rt','up']);
  for (const uri of Object.values(scene.sky)) assert(/^data:image\/(webp|png);base64,/.test(uri));
  if (scene.audio) assert(scene.audio.startsWith('data:audio/wav;base64,UklGR'));
  const bytes = gunzipSync(Buffer.from(scene.binary,'base64'));
  const data = ([offset,count], Type=Uint8Array) => new Type(bytes.buffer,bytes.byteOffset+offset,count);
  const indices = data(scene.indices, Uint32Array);
  const vertices = data(scene.vertices, Float32Array);
  const light = data(scene.lights.pixels);
  assert.equal(indices.length, stats.triangles*3);
  assert.equal(vertices.length%8, 0);
  assert.equal(light.length, 4*scene.lights.w*scene.lights.h);
  assert.equal(data(scene.shelter.pixels).length, scene.shelter.width**2);
  assert.equal(scene.materials.length, map.textures.length);
  let nextIndex = 0, nextVertex = 0, samples = 0;
  for (const [n,material] of scene.materials.entries()) {
    const texture = map.textures[n];
    assert.equal(material.name, texture.name);
    assert.equal(material.start, nextIndex);
    assert(Buffer.from(data(material.pixels)).equals(texture.indices));
    assert(Buffer.from(data(material.rgb)).equals(texture.rgb));
    for (const face of texture.faces) {
      const first = nextVertex;
      for (const [x,y,z,u,v] of face.polygon) {
        const k = 8*nextVertex++;
        assert(vertices[k]===Math.fround(x) && vertices[k+1]===Math.fround(z) && vertices[k+2]===Math.fround(-y));
        assert(vertices[k+3]===Math.fround(u/texture.w) && vertices[k+4]===Math.fround(v/texture.h));
        if (face.offset===undefined) assert(vertices[k+5]===-1 && vertices[k+6]===-1);
      }
      for (let j=2;j<face.polygon.length;j++) {
        assert.equal(indices[nextIndex++], first);
        assert.equal(indices[nextIndex++], first+j-1);
        assert.equal(indices[nextIndex++], first+j);
      }
      if (face.offset===undefined) continue;
      // Recover atlas coordinates from the finished HTML. Compare every RGB
      // light sample with the compiled face's own byte range, including tails.
      const [, , , u, v] = face.polygon[0];
      const x = Math.round(vertices[8*first+5]*scene.lights.w-.5-u/16+face.du);
      const y = Math.round(vertices[8*first+6]*scene.lights.h-.5-v/16+face.dv);
      assert(x>0 && y>0 && x+face.w<scene.lights.w && y+face.h<scene.lights.h);
      for (let t=0;t<face.h;t++) for (let s=0;s<face.w;s++) {
        const a=4*((y+t)*scene.lights.w+x+s), b=face.offset+3*(t*face.w+s);
        assert(light[a]===map.lighting[b] && light[a+1]===map.lighting[b+1] &&
          light[a+2]===map.lighting[b+2] && light[a+3]===255);
        samples++;
      }
    }
    assert.equal(material.start+material.count, nextIndex);
  }
  assert.equal(nextIndex,indices.length);
  assert.equal(nextVertex*8,vertices.length);
  assert.throws(()=>readBsp(input.subarray(0,123)), /v30/);
  assert.throws(()=>readBsp(input.subarray(0,input.length>>1)), /Invalid BSP section/);
  console.log('PASS',stats.sha256,stats.triangles,'triangles',samples,'RGB light samples',scene.materials.length,'materials');
  return {sha:stats.sha256,triangles:stats.triangles,sound:!!scene.audio};
}

async function checkBrowser({sha,triangles,sound}) {
  const {chromium} = require(locate('playwright'));
  const base = pathToFileURL(path.resolve(args.html)).href;
  if (args.shots) fs.mkdirSync(args.shots,{recursive:true});
  const options = {headless:true};
  const browser = await chromium.launch({...options,channel:'chrome'}).catch(()=>chromium.launch(options));
  try {
    const cases = [
      ['desktop',1680,945,false], ['phone',390,844,true], ['landscape',844,390,true],
      ['small',320,568,true], ['narrow',568,320,true], ['compact',1030,740,false]
    ];
    for (const [name,width,height,touch] of cases) {
      const page = await browser.newPage({offline:true, viewport:{width,height},
        hasTouch:touch, isMobile:touch, deviceScaleFactor:1});
      const errors=[], requests=[];
      page.on('pageerror',err=>errors.push(String(err.stack).slice(0,400)));
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400));});
      page.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url().slice(0,100));});
      page.setDefaultTimeout(15000);
      const shot = async n => {
        if (!args.shots) return;
        await page.screenshot({path:path.join(args.shots,n+'.jpg'),quality:96,type:'jpeg',animations:'disabled'});
      };
      const state = () => page.evaluate(()=>window.__MONSOON_VIEWER__.state());
      const click = s => touch ? page.locator(s).tap() : page.locator(s).click();
      const load = async query => {
        await page.goto(base+query);
        await page.waitForFunction(()=>window.__MONSOON_VIEWER__?.ready||window.__MONSOON_VIEWER__?.error);
        const result = await page.evaluate(()=>[window.__MONSOON_VIEWER__.stats.sha256,window.__MONSOON_VIEWER__.error]);
        assert(!result[1],String(result[1]));
        assert.equal(result[0],sha);
        assert((await state()).triangles>=triangles);
      };
      await load('?view=0&clean=0');
      const dimensions = await page.evaluate(()=>[...document.querySelectorAll('button')].map(b=>{
        const r=b.getBoundingClientRect();
        return [r.x,r.right,r.bottom,r.width];
      }).filter(row=>row[3]>0));
      assert(dimensions.every(([x,r,b])=>x>=0&&r<=width+1&&b<=height+1),JSON.stringify(dimensions));
      await shot(name);
      for(let i=1;i<5;i++) {
        await click('[data-view="'+i+'"]');
        assert.equal((await state()).view,i);
        if(name==='phone'||name==='desktop')await shot(name+i);
      }
      await click('[data-view="0"]');
      const start=await state();
      if (!touch) {
        await page.keyboard.down('w');
        await page.waitForFunction(y=>window.__MONSOON_VIEWER__.state().pos[1]>y,start.pos[1]);
        await page.keyboard.up('w');
        const moved=await state();
        assert(moved.pos[1]>start.pos[1]);
        await page.mouse.move(width*.45,height*.56);
        await page.mouse.down();
        await page.mouse.move(width*.6,height*.56,{steps:8});
        await page.mouse.up();
        assert(Math.abs((await state()).heading-moved.heading)>4);
        await page.keyboard.press('h');
        assert(!await page.locator('#hud').isVisible());
        await page.keyboard.press('h');
        assert(await page.locator('#hud').isVisible());
        await page.keyboard.press('2');
        assert.equal((await state()).view,1);
      } else {
        const device=await page.context().newCDPSession(page);
        const send=(type,pts)=>device.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y}))});
        const stick=await page.locator('#stick').boundingBox();
        await send('touchStart',[[stick.x+stick.width/2,stick.y+11]]);
        await page.waitForFunction(y=>window.__MONSOON_VIEWER__.state().pos[1]>y,start.pos[1]);
        await send('touchEnd',[]);
        const moved=await state();
        const lift=await page.locator('[data-axis="1"]').boundingBox();
        await send('touchStart',[[lift.x+lift.width/2,lift.y+lift.height/2]]);
        await page.waitForFunction(z=>window.__MONSOON_VIEWER__.state().pos[2]>z,moved.pos[2]);
        await send('touchEnd',[]);
        const raised=await state();
        await send('touchStart',[[width*.4,height*.45]]);
        await send('touchMove',[[width*.57,height*.45]]);
        await send('touchEnd',[]);
        assert(Math.abs((await state()).heading-raised.heading)>3);
      }
      await click('#collapse');
      assert(!await page.locator('#hud').isVisible());
      await click('#reveal');
      assert(await page.locator('#hud').isVisible());
      assert.equal(await page.locator('#sound').isVisible(),sound);
      if (sound) for(const on of ['true','false']) {
        await click('#sound');
        await page.waitForFunction(s=>document.querySelector('#sound').getAttribute('aria-pressed')===s,on);
      }
      if (name==='desktop') {
        await load('?view=4&clean=1&time=2');
        assert.equal((await state()).view,4);
        assert(!await page.locator('#hud').isVisible() && !await page.locator('#reveal').isVisible());
        for (let k=0;k<5;k++) {
          await page.evaluate(i=>window.__MONSOON_VIEWER__.view(i),k);
          await shot('p'+k);
        }
        await load('?raw=1&clean=1&time=2&fog=0&pos=-376,-1319,76&look=-289,-624,160&fov=60');
        const raw=await state();
        assert.deepEqual(raw.pos,[-376,-1319,76]);
        assert.equal(raw.fov,60);
        await shot('raw');
      }
      assert.deepEqual(errors,[]);
      assert.deepEqual(requests,[]);
      console.log('PASS',name,width+'x'+height,'offline');
      await page.close();
    }
  } finally { await browser.close(); }
}
async function main() {
  const spec=checkData();
  if (args.browser || args.shots) await checkBrowser(spec);
}
main().catch(error=>{console.error(error.stack?.slice(0,1000));process.exitCode=1;});
