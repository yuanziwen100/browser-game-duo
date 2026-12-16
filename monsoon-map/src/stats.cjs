const b=require('fs').readFileSync(process.argv[2]||'build/cs_monsoon.bsp')
const names='entities planes tex vert vis nodes texinfo face lights clipnodes leaves marks edges surf models'.split(' ')
const sizes=[1,20,1,12,1,24,40,20,1,8,28,2,4,4,64]
const offs=i=>b.readInt32LE(4+8*i),counts=i=>b.readInt32LE(8+8*i)/sizes[i]
console.log(names.map((name,i)=>name+' '+counts(i)).join(' / '))
if(counts(14))console.log('faces per model',Array.from({length:counts(14)},(_,i)=>b.readInt32LE(offs(14)+64*i+60)).join(' '))
