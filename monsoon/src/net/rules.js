// Round-state adaptation from CHalfLifeMultiplay (ReGameDLL_CS, MIT).
// https://github.com/rehlds/ReGameDLL_CS/blob/856e0d2361cf1f07bc004ad1c7f9aa3871030d33/regamedll/dlls/multiplay_gamerules.cpp
// Based on CheckWinLimit, TeamExterminationCheck, HasRoundTimeExpired and
// Round_Draw. The signal relay, scoring clock and side exchange are Monsoon rules.
// Copyright (c) 2015–2025 ReGameDLL_CS Contributors. See REGAMEDLL-LICENSE.txt.
export const version='estuary-15-1'
export const teams=['灰鹭','红隼']
export const modes={bomb:{name:'爆破模式',limit:10},relay:{name:'夺讯对抗',limit:10},story:{name:'合作战役',limit:4}}
export const POINTS=5,COUNT_IN=3,SECONDS=90,SECURE=12,INTERVAL=4
export const signals=[
 {x:.78,z:.06,name:'中央街市'},
 {x:-14.10,z:1.2,name:'木屋东街'},
 {x:14.2,z:-1.42,name:'锯木场'}
]
export function checkWinLimit(wins,limit=POINTS,margin=1){
 if(limit===0||wins[0]<limit&&wins[1]<limit)return -1
 if(wins[0]-wins[1]>=margin)return 0
 if(wins[1]-wins[0]>=margin)return 1
 return -1
}
export function extermination(present,alive){
 if(!present[0]||!present[1])return null
 if(!alive[0]&&!alive[1])return {winner:-1,reason:'双方同时出局'}
 if(!alive[0]||!alive[1])return {winner:alive[0]?0:1,reason:'对方全员出局'}
 return null
}
export function victory(s,present,alive){
 if(s.stage!=='active')return null
 const result=extermination(present,alive)
 if(result)return result
 if(s.owner!==-1&&s.hold<=0)return {winner:s.owner,reason:'传输完成'}
 if(s.left>0)return null
 if(s.owner!==-1)return {winner:s.owner,reason:'倒计时结束时控制信标'}
 return {winner:-1,reason:'时间到，信标无人控制'}
}
export const alias=v=>typeof v==='string'?Array.from(v.normalize('NFKC').replace(/[^a-zA-Z0-9_\-\u3400-\u9fff]/g,'')).slice(0,10).join(''):''
export const tuple=(x,n)=>Array.isArray(x)&&x.length===n&&x.every(t=>Number.isFinite(t)&&Math.abs(t)<1e7)
export const bounded=(n,l,h)=>Number.isInteger(n)&&n>=l&&n<=h
export const validKey=v=>typeof v==='string'&&/^[0-9a-f]{24}$/.test(v)
export function header(m){return m&&typeof m==='object'&&!Array.isArray(m)&&typeof m.t==='string'}
export function slotRow(s){
 const p=s.game?.p
 return [s.id,s.name,s.team,Number(s.link!==null),s.kills,s.deaths,s.captures,s.ping||0,Number(p?.hp>0),s.kind]
}
export function validRow(a){
 return Array.isArray(a)&&a.length===10&&bounded(a[0],0,100000)&&a[1]&&alias(a[1])===a[1]&&bounded(a[2],0,1)&&a.slice(3).every(n=>bounded(n,0,1e6))
}
