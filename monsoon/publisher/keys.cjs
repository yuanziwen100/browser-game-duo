'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {generateKeyPairSync,createPublicKey,createPrivateKey,sign}=require('node:crypto')
const root=path.join(os.homedir(),'Library','Application Support','MonsoonPublisher')
function key(){
 const name=path.join(root,'release-key.pem')
 fs.mkdirSync(root,{mode:0o700,recursive:true})
 if(!fs.existsSync(name)){
  const {privateKey}=generateKeyPairSync('ed25519')
  fs.writeFileSync(name,privateKey.export({format:'pem',type:'pkcs8'}),{mode:0o600,flag:'wx'})
 }
 if(fs.lstatSync(name).isSymbolicLink()||fs.statSync(name).mode&0o077)throw Error('请核对本机更新密钥权限')
 return createPrivateKey(fs.readFileSync(name))
}
function envelope(data,privateKey=key()){
 const raw=Buffer.from(JSON.stringify(data))
 return JSON.stringify({payload:raw.toString('base64'),signature:sign(null,raw,privateKey).toString('base64')})+'\n'
}
const publicKey=()=>createPublicKey(key()).export({type:'spki',format:'der'}).toString('base64')
module.exports={envelope,publicKey,root}
