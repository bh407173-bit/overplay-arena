const assert=require('node:assert/strict')
const {randomBytes,randomUUID}=require('node:crypto')
const {games}=require('../games.cjs')
const moves={k3:10,'5d':4,flight:'Climb',spin:'Red',trx:4,fishing:0,rummy:'Draw',ludo:0,mines:0,plinko:3,snakes:'Roll',chess:'e2e4',rps:0,cricket:1,'super-over':2,penalty:0,fruit:[0,1],memory:0,puzzle:null,wheel:1}
Object.assign(moves,{'aviator-spribe':'Glide','teen-patti':'Peek',limbo:2,'chicken-road-2':'Cross',vortex:'Dive','dragon-tiger':'Tie',blackjack:'Stand',slots:'Spin',coinflip:'Heads',tower:0})
function client(port){
 let cookie=''
 return async(path,body)=>{
  const r=await fetch('http://127.0.0.1:'+port+'/api'+path,{headers:{cookie,'Content-Type':'application/json'},...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)})})
  if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
  return {status:r.status,data:await r.json()}
 }
}
async function ok(c,path,body){const res=await c(path,body);assert.equal(res.status,200,JSON.stringify({path,...res}));return res.data}
async function run(){
 const p=process.env.PORT||3000,a=process.env.ADMIN_PORT||3001
 const guest=client(p),admin=client(a),player=client(p),second=client(p),operator=client(a)
 assert.equal((await guest('/game/k3/start',{stake:100,request:randomUUID()})).status,401)
 assert.equal((await ok(guest,'/lobby')).games.length,30)
 await ok(admin,'/login',{username:process.env.ADMIN_USERNAME,password:process.env.ADMIN_PASSWORD})
 const testUser='tester_'+randomUUID().slice(0,8)
 const secondUser='tester_'+randomUUID().slice(0,8)
 const opUser='operator_'+randomUUID().slice(0,8)
 const password=randomBytes(24).toString('base64url')
 await ok(admin,'/account',{username:testUser,password})
 await ok(admin,'/account',{username:secondUser,password})
 await ok(admin,'/account',{username:opUser,password,role:'operator'})
 await ok(operator,'/login',{username:opUser,password})
 assert.equal((await operator('/points',{username:testUser,amount:100,request:randomUUID()})).status,403)
 const grant={username:testUser,amount:10000,request:randomUUID()}
 await ok(admin,'/points',grant)
 await ok(admin,'/points',grant)
 await ok(admin,'/points',{username:secondUser,amount:1000,request:randomUUID()})
 await ok(player,'/login',{username:testUser,password})
 await ok(second,'/login',{username:secondUser,password})
 assert.equal((await ok(player,'/me')).pts,10000)
 assert.equal((await player('/game/k3/start',{stake:99,request:randomUUID()})).status,400)
 const debit={username:secondUser,amount:100,reason:'Balance review',request:randomUUID()}
 assert.equal((await operator('/deduct',debit)).status,403)
 await Promise.all([ok(admin,'/deduct',debit),ok(admin,'/deduct',debit)])
 assert.equal((await ok(second,'/me')).pts,900)
 assert.equal((await admin('/deduct',{...debit,amount:901,request:randomUUID()})).status,409)
 const both=await Promise.all([ok(player,'/game/k3/start',{stake:100,request:randomUUID()}),ok(second,'/game/k3/start',{stake:100,request:randomUUID()})])
 assert.notEqual(both[0].id,both[1].id)
 assert.equal((await second('/round/'+both[0].id,{version:0,move:10})).status,404)
 for(const id of Object.keys(games)){
  const guestGame=await ok(guest,'/game/'+id)
  assert.equal(guestGame.game.template,id)
  assert.ok(guestGame.demo)
  const first=await ok(player,'/game/'+id+'/start',{stake:100,request:randomUUID()})
  const repeated=await ok(player,'/game/'+id+'/start',{stake:100,request:first.id})
  assert.equal(first.id,repeated.id)
  let move=moves[id]
  if(id==='puzzle'){
   const b=first.state.board.indexOf(0)
   move=b%3===0?b+1:b-1
  }
  const submitted={version:0,move}
  const round=await ok(player,'/round/'+first.id,submitted)
  assert.equal(round.version,1)
  const again=await ok(player,'/round/'+first.id,submitted)
  assert.equal(again.version,1)
  if(!round.done){
   const resume=await ok(player,'/game/'+id)
   assert.equal(resume.round.id,round.id)
   assert.equal(resume.round.version,1)
   if(['aviator-spribe','teen-patti','chicken-road-2','vortex','coinflip','tower'].includes(id)){
    const settle={version:1,move:id==='teen-patti'?'Show':'Collect'}
    const settled=await ok(player,'/round/'+first.id,settle)
    assert.equal(settled.done,true)
    assert.deepEqual(await ok(player,'/round/'+first.id,settle),settled)
   }
  }
  console.log('PASS game guest/start/move/retry/resume '+id)
 }
 const profile=await ok(player,'/profile')
 assert.equal(profile.ledger.filter(x=>x.delta===-100).length,30)
 assert.equal(profile.ledger.reduce((a,b)=>a+b.delta,0),profile.user.pts)
 const dashboard=await ok(admin,'/dashboard')
 const original=dashboard.rounds.find(x=>x.id===both[0].id)
 const correction={round:original.id,reason:'Void the test round',request:randomUUID(),result:'refund',version:original.version}
 assert.equal((await operator('/results',correction)).status,403)
 assert.equal((await admin('/results',{...correction,reason:''})).status,400)
 assert.equal((await admin('/results',{...correction,round:both[1].id})).status,409)
 await Promise.all([ok(admin,'/results',correction),ok(admin,'/results',correction)])
 const corrected=await ok(player,'/profile')
 assert.equal(corrected.user.pts,profile.user.pts+original.stake-original.reward)
 assert.ok(corrected.history.find(r=>r.id===original.id).corrected)
 assert.equal(corrected.ledger.filter(x=>x.reason.startsWith('Result correction')).length,1)
 assert.equal((await admin('/results',{...correction,result:'loss',request:randomUUID()})).status,409)
 assert.equal((await ok(admin,'/dashboard')).logs.filter(l=>l.action==='round.correct'&&l.detail.round===original.id).length,1)
 console.log('PASS owner-only correction, stale version, concurrent retry, player history and audit')
 await ok(player,'/favorite',{game:'k3',on:true})
 assert.ok((await ok(player,'/profile')).favorites.includes('k3'))
 await ok(player,'/avatar',{avatar:'🐉'})
 await ok(admin,'/match',{home:'Falcons',away:'Tigers',format:'Custom',starts:new Date(Date.now()-1000).toISOString(),overs:1})
 const m=(await ok(guest,'/matches')).find(x=>x.home==='Falcons')
 assert.equal((await operator('/ball',{})).status,403)
 await ok(admin,'/ball',{match:m.id,revision:0,expected:0,runs:4,wicket:false,commentary:'Driven to the boundary.'})
 const scored=(await ok(guest,'/matches')).find(x=>x.id===m.id)
 assert.equal(scored.balls[0].runs,4)
 assert.equal(scored.status,'live')
 await ok(admin,'/account/status',{username:testUser,suspended:true})
 assert.equal((await player('/profile')).status,401)
 await ok(admin,'/account/status',{username:testUser,suspended:false})
 await ok(player,'/login',{username:testUser,password})
 assert.equal((await ok(player,'/profile')).user.pts,corrected.user.pts)
 await require('./cricket.cjs')({admin,operator,guest,player,second,client,a,p,ok,password})
 console.log('PASS access control, concurrent players, replay protection, ledger reconciliation, favourite, avatar, scoreboard and session revocation')
}
run().catch(e=>{console.error(e);process.exitCode=1})
