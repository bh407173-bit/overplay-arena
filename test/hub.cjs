'use strict'
// Launched exclusively by test/integration.cjs on disposable local services.
const assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const source=require('../hub-games.json')
const {games}=require('../games.cjs')
const {matchPractice,challenges}=require('../hub-practice.cjs')
function client(port){
 let cookie=''
 return async(path,body,status=200)=>{
  const res=await fetch(`http://127.0.0.1:${port}/api${path}`,{
   headers:{cookie,'Content-Type':'application/json'},
   ...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)})
  })
  if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
  const value=await res.json()
  assert.equal(res.status,status,`${path} ${res.status} ${value.error||''}`)
  return value
 }
}
async function run(){
 const p=client(process.env.PORT),admin=client(process.env.ADMIN_PORT)
 const catalogue=await p('/hub')
 assert.equal(catalogue.games.length,source.length)
 const index=new Map(catalogue.games.map(g=>[g.id,g]))
 const samples=new Map()
 for(const g of source){
  const key=matchPractice(g)
  assert.ok(Object.hasOwn(games,key)||challenges.has(key))
  assert.equal(index.get(g.id).practice,key)
  assert.ok(catalogue.practice[key])
  samples.set(key,g.id)
 }
 assert.equal(index.size,source.length)
 assert.equal(matchPractice({name:'Aviator',category:'Mini Games'}),'aviator-spribe')
 console.log('PASS Hub mapping',index.size,'entries,',samples.size,'practice games')
 await p('/hub/play',{id:'not-a-listing'},404)
 const freeSessions=new Map()
 for(const [practice,id] of samples){
  const start=await p('/hub/play',{id})
  assert.equal(start.practice,practice)
  if(challenges.has(practice)){
   assert.equal(start.state.turn,0)
   assert.equal(start.state.kind,practice)
   freeSessions.set(practice,start.token)
  }else{
   assert.equal((await p('/game/'+practice)).game.id,practice)
   const {token}=await p('/practice',{create:true})
   const round=await p('/practice',{token,game:practice,stake:100,request:randomUUID()})
   assert.equal(round.game,practice)
   assert.equal(round.pts,0)
  }
 }
 console.log('PASS Hub launches and actual guest starts for all mapped native games')
 const token=freeSessions.get('gems')
 await p('/hub/move',{token,turn:0,action:0},400)
 const spin={token,turn:0,action:null}
 const [first,retry]=await Promise.all([p('/hub/move',spin),p('/hub/move',spin)])
 assert.deepEqual(first,retry)
 const second=await p('/hub/move',{token,turn:1,action:0})
 assert.deepEqual(first.state.reels[0],second.state.reels[0])
 await p('/hub/move',spin,409)
 let s=second.state
 while(!s.done)s=(await p('/hub/move',{token,turn:s.turn,action:null})).state
 assert.equal(s.won,s.score>=16)
 await p('/hub/move',{token,turn:s.turn,action:1},409)
 const higher=freeSessions.get('higher')
 for(let turn=0;turn<5;turn++){
  const {state}=await p('/hub/move',{token:higher,turn,action:'lower'})
  assert.notEqual(state.previous,state.card)
  assert.equal(state.correct,state.card<state.previous)
  assert.equal(state.done,turn===4)
 }
 const grid=freeSessions.get('grid')
 await p('/hub/move',{token:grid,turn:0,action:[1,1,3,4,5]},400)
 const result=(await p('/hub/move',{token:grid,turn:0,action:[1,2,3,4,5]})).state
 assert.equal(new Set(result.draw).size,10)
 assert.equal(result.score,result.draw.filter(n=>n<=5).length)
 assert.equal(result.won,result.score>=3)
 await p('/hub/move',{token:randomUUID(),turn:0,action:null},410)
 console.log('PASS Hub holds, duplicate moves, invalid turns, final states, draws and session isolation')
 await admin('/hub-admin',undefined,401)
 await admin('/login',{username:process.env.ADMIN_USERNAME,password:process.env.ADMIN_PASSWORD})
 const id=samples.get('gems')
 const running=await p('/hub/play',{id})
 await admin('/hub-admin/game',{id,enabled:false})
 await p('/hub/play',{id},404)
 await p('/hub/move',{token:running.token,turn:0,action:null},404)
 assert.equal((await p('/hub')).total,index.size-1)
 await admin('/hub-admin/game',{id,enabled:true})
 const sport=source.find(g=>g.category==='Sports')
 await admin('/hub-admin/settings',{showSports:false})
 await p('/hub/play',{id:sport.id},404)
 assert.ok(!(await p('/hub')).categories.some(c=>c.id==='Sports'))
 await admin('/hub-admin/settings',{showSports:true})
 assert.ok((await admin('/hub-admin')).games.every(g=>g.practice))
 console.log('PASS Hub admin authorization, visibility and launch restrictions')
}
run().catch(e=>{console.error(e);process.exitCode=1})
