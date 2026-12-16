'use strict';
const path = require('node:path');

// A portable viewer checkout can have its own dependencies or share the game's.
const roots = [
  __dirname,
  path.resolve(__dirname, '..', 'monsoon'),
  path.resolve(__dirname, '..', '..', 'monsoon'),
  process.cwd(),
  path.resolve(process.cwd(), 'monsoon')
];

function locate(name) {
  try { return require.resolve(name, { paths: roots }); }
  catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    throw Error('找不到 ' + name + '，请在 viewer 目录执行 npm install');
  }
}
module.exports = locate;
