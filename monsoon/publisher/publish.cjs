'use strict'
const fs=require('node:fs'),path=require('node:path')
const {hash,parts,verified,product,publicKey,validVersion}=require('../desktop/updates.cjs')
const issuer=require('./keys.cjs')
const root=path.join(issuer.root,'release')
function document(bytes,version,minimum){
 if(!validVersion(version)||!validVersion(minimum))throw Error('请检查资源和客户端版本号')
 const chunks=parts(bytes)
 const body={product,kind:'resource',version,minimum,sha256:hash(bytes),bytes:bytes.length,
  parts:chunks.map(([id,b])=>[id,b.length])}
 return {chunks,body}
}
function publish(file,version,minimum,folder=root){
 if(issuer.publicKey()!==publicKey)throw Error('本机密钥与已发布的客户端不匹配')
 const bytes=fs.readFileSync(file)
 if(!bytes.includes('const ROOM_SCRIPT=')||bytes.includes('window.lab=')||!bytes.includes('name="monsoon-version" content="'+version+'"'))throw Error('请选择版本号匹配的游戏正式版单页')
 const {chunks,body}=document(bytes,version,minimum)
 const manifest=issuer.envelope(body)
 verified(manifest,'resource')
 fs.mkdirSync(folder,{recursive:true,mode:0o700})
 const current=path.join(folder,'manifest.json')
 if(fs.existsSync(current)){
  const before=verified(fs.readFileSync(current,'utf8'),'resource')
  const {compare}=require('../desktop/updates.cjs')
  if(compare(version,before.version)<0||version===before.version&&body.sha256!==before.sha256)throw Error('发布内容有变化时，请提升资源版本号')
 }
 for(const [id,bytes] of chunks){
  const f=path.join(folder,id+'.bin')
  if(fs.existsSync(f)&&hash(fs.readFileSync(f))===id)continue
  fs.writeFileSync(f+'.tmp',bytes,{mode:0o600})
  fs.renameSync(f+'.tmp',f)
 }
 fs.writeFileSync(current+'.tmp',manifest,{mode:0o600,flush:true})
 fs.renameSync(current+'.tmp',current)
 console.log('已发布',version,body.parts.length,'块',body.bytes,'字节',body.sha256)
 return body
}
if(require.main===module){
 const [file,version,minimum='1.5.0']=process.argv.slice(2)
 publish(file,version,minimum)
}
module.exports={root,publish,document}
