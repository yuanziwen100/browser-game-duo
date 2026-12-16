import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(file, 'utf8');
const dataURL = (file, type) =>
  'data:image/' + type + ';base64,' + fs.readFileSync(file).toString('base64');
const script = code => code.replace(/<\/script/gi, '<\\/script');

async function bundle(dir, entry, options = {}) {
  const result = await build({
    absWorkingDir: dir,
    entryPoints: [entry],
    bundle: true,
    write: false,
    minify: true,
    format: 'iife',
    target: 'es2020',
    legalComments: 'none',
    ...options
  });
  return result.outputFiles[0].text;
}

function publish(name, html) {
  const dir = path.join(root, name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  console.log(name, Buffer.byteLength(html), 'bytes');
}

async function racing() {
  const dir = path.join(root, 'riftline/src');
  const js = await bundle(dir, 'main.js', {
    loader: { '.jpg': 'dataurl' },
    legalComments: 'inline'
  });
  const cover = dataURL(path.join(dir, 'assets/cover.jpg'), 'jpeg');
  const license = read(path.join(dir, 'THREE-LICENSE.txt'));
  const html = read(path.join(dir, 'shell.html'))
    .replace('@COVER@', () => cover)
    .replace('@JS@', () => script(js) + '\n/*\n' + license + '*/');
  publish('riftline', html);
}

async function farming() {
  const dir = path.join(root, 'xiaoman-bay');
  const keys = JSON.parse(read(path.join(dir, 'art.json')));
  const art = Object.fromEntries(keys.map(key => [
    key, dataURL(path.join(dir, 'assets', key + '.webp'), 'webp')
  ]));
  const js = await bundle(dir, 'src/app.js');
  const html = read(path.join(dir, 'src/index.html'))
    .replace('/*STYLE*/', () => read(path.join(dir, 'src/style.css')))
    .replace('/*CODE*/', () => script('const ART=' + JSON.stringify(art) + ';\n' + js));
  publish('xiaoman-bay', html);
}

async function expedition(name) {
  const dir = path.join(root, name);
  const assets = path.join(dir, 'art');
  const art = Object.fromEntries(fs.readdirSync(assets)
    .filter(file => file.endsWith('.webp')).sort()
    .map(file => [path.basename(file, '.webp'), dataURL(path.join(assets, file), 'webp')]));
  if (name === 'monsoon') {
    const models = path.join(dir, 'blender/build/people.bin.gz');
    art.people = fs.readFileSync(models).toString('base64');
    const audio = path.join(dir, 'audio');
    for (const file of fs.readdirSync(audio).filter(k => /^call(?:[3-9]|10)\.mp3$/.test(k)).sort()) {
      art[path.basename(file, '.mp3')] = 'data:audio/mpeg;base64,' +
        fs.readFileSync(path.join(audio, file)).toString('base64');
    }
  }
  const js = await bundle(dir, 'src/app.js', { define: { __DEBUG__: 'false' } });
  const online = name === 'monsoon';
  const room = online ? await bundle(dir, 'src/net/room-worker.js') : '';
  const license = [read(path.join(dir, 'THREE-LICENSE.txt'))];
  if (online) for (const file of ['PEERJS-LICENSES.txt', 'REGAMEDLL-LICENSE.txt']) {
    license.push(read(path.join(dir, file)));
  }
  const html = read(path.join(dir, 'src/shell.html'))
    .replace('/*STYLE*/', () => read(path.join(dir, 'src/app.css')))
    .replace('/*CODE*/', () => 'const ART=' + JSON.stringify(art) + ';\n' +
      (online ? 'const ROOM_SCRIPT=' + script(JSON.stringify(room)) + ';\n' : '') +
      script(js) + '\n/*' + license.join('\n') + '*/');
  publish(name, html);
}

await Promise.all([racing(), farming(), expedition('umbra'), expedition('monsoon')]);
