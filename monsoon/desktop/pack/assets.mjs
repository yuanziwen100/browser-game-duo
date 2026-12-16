import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { NtExecutable, NtExecutableResource, Data, Resource } from 'resedit';
import { flipFuses, getCurrentFuseWire, FuseV1Options, FuseVersion, FuseState } from '@electron/fuses';

const svg = fs.readFileSync(new URL('monsoon.svg', import.meta.url), 'utf8');

function tile(size, windows = false) {
  const art = windows ? svg.replace('0 0 1024 1024', '64 64 896 896') : svg;
  return new Resvg(art, { fitTo: { mode: 'width', value: size } }).render();
}

function macIcons(dir) {
  fs.mkdirSync(dir, { recursive: true });
  for (const px of [16, 32, 128, 256, 512]) {
    for (const scale of [1, 2]) {
      const name = 'icon_' + px + 'x' + px + (scale === 2 ? '@2x' : '') + '.png';
      fs.writeFileSync(path.join(dir, name), tile(px * scale).asPng());
    }
  }
}

function winIcons(file) {
  const sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];
  const head = Buffer.alloc(6 + sizes.length * 16);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(sizes.length, 4);
  const files = [head];
  let offset = head.length;
  for (const [i, size] of sizes.entries()) {
    const png = tile(size, true).asPng();
    const p = 6 + 16 * i;
    head[p] = head[p + 1] = size % 256;
    head.writeUInt16LE(1, p + 4);
    head.writeUInt16LE(32, p + 6);
    head.writeUInt32LE(png.length, p + 8);
    head.writeUInt32LE(offset, p + 12);
    files.push(png);
    offset += png.length;
  }
  fs.writeFileSync(file, Buffer.concat(files));
}

function readResources(file) {
  const exe = NtExecutable.from(fs.readFileSync(file));
  const assets = NtExecutableResource.from(exe);
  const groups = Resource.IconGroupEntry.fromEntries(assets.entries);
  const versions = Resource.VersionInfo.fromEntries(assets.entries);
  assert(groups.length && versions.length, 'Expected the Electron icon and version resources');
  return { exe, assets, groups, versions };
}

function winProduct(file, ico, version) {
  const { exe, assets, groups, versions } = readResources(file);
  const images = Data.IconFile.from(fs.readFileSync(ico)).icons.map(i => i.data);
  const label = '雨幕行动';
  for (const { id, lang } of groups) {
    Resource.IconGroupEntry.replaceIconsForResource(assets.entries, id, lang, images);
  }
  for (const vi of versions) {
    for (const lang of vi.getAllLanguagesForStringValues()) {
      vi.setFileVersion(version + '.0', lang.lang);
      vi.setProductVersion(version + '.0', lang.lang);
    }
    for (const lang of vi.getAllLanguagesForStringValues()) {
      vi.setStringValues(lang, {
        CompanyName: 'Tide Arcade', FileDescription: label, FileVersion: version,
        InternalName: 'Monsoon', ProductName: label, ProductVersion: version,
        OriginalFilename: 'Monsoon.exe', LegalCopyright: 'Tide Arcade · Electron contributors'
      });
    }
    vi.outputToResourceEntries(assets.entries);
  }
  assets.outputResource(exe);
  fs.writeFileSync(file, Buffer.from(exe.generate()));
  const check = readResources(file);
  for (const vi of check.versions) {
    for (const lang of vi.getAllLanguagesForStringValues()) {
      assert.equal(vi.getStringValues(lang).ProductName, label);
    }
  }
  for (const group of check.groups) assert.equal(group.icons.length, images.length);
}

// These desktop builds do not need the Node launcher, environment hooks or main-process inspector.
async function lockRuntime(file) {
  const flags = [
    FuseV1Options.RunAsNode,
    FuseV1Options.EnableNodeOptionsEnvironmentVariable,
    FuseV1Options.EnableNodeCliInspectArguments
  ];
  await flipFuses(file, {
    version: FuseVersion.V1,
    ...Object.fromEntries(flags.map(k => [k, false]))
  });
  const actual = await getCurrentFuseWire(file);
  for (const k of flags) assert.equal(actual[k], FuseState.DISABLE);
}

const [task, ...args] = process.argv.slice(2);
switch (task) {
  case 'mac-icons': macIcons(...args); break;
  case 'win-icons': winIcons(...args); break;
  case 'win-product': winProduct(...args); break;
  case 'runtime': await lockRuntime(...args); break;
  default: throw new Error('Unexpected packaging task');
}
