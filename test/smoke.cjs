const assert=require('node:assert/strict')
const {randomBytes,randomUUID}=require('node:crypto')
const {games}=require('../games.cjs')
const moves={k3:10,'5d':4,flight:'Climb',spin:'Red',trx:4,fishing:0,rummy:'Draw',ludo:0,mines:0,plinko:3,snakes:'Roll',chess:'e2e4',rps:0,cricket:1,'super-over':2,penalty:0,fruit:[0,1],memory:0,puzzle:null,wheel:1}
Object.assign(moves,{extreme:'Reveal',baccarat:'Player',roulette:'Black','patti-duel':0,'open-cards':1,'andar-bahar':1,'aviator-spribe':'Collect','teen-patti':'Peek',limbo:2,'chicken-road-2':'Cross',vortex:'Dive','dragon-tiger':'Tie',blackjack:'Stand',slots:'Spin',coinflip:'Heads',tower:0})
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
 assert.equal((await ok(guest,'/lobby')).games.length,36)
 await ok(admin,'/login',{username:process.env.ADMIN_USERNAME,password:process.env.ADMIN_PASSWORD})
 const testUser='tester_'+randomUUID().slice(0,8)
 const secondUser='tester_'+randomUUID().slice(0,8)
 const opUser='operator_'+randomUUID().slice(0,8)
 const password=randomBytes(24).toString('base64url')
 await ok(admin,'/account',{username:testUser,password})
 await ok(admin,'/account',{username:secondUser,password})
 await ok(admin,'/account',{username:opUser,password,role:'operator'})
 await ok(operator,'/login',{username:opUser,password})
 assert.equal((await operator('/difficulty',{enabled:false})).status,403)
 await ok(admin,'/difficulty',{enabled:false})
 assert.equal((await guest('/game/extreme')).status,404)
 await ok(admin,'/difficulty',{enabled:true})
 const extremeGuest=await ok(guest,'/practice',{create:true})
 const entry=await ok(guest,'/practice',{token:extremeGuest.token,game:'extreme',request:randomUUID()})
 assert.ok(entry.state.commit&&!entry.state.winners)
 const reveal=()=>ok(guest,'/practice',{token:extremeGuest.token,id:entry.id,version:0,move:'Reveal'})
 const paid=await Promise.all([reveal(),reveal()])
 assert.deepEqual(paid[0],paid[1])
 assert.equal(paid[0].state.winners.length,5)
 assert.equal(paid[0].pts,paid[0].state.winners.includes(entry.state.seat)?2000:0)
 assert.equal((await ok(admin,'/dashboard')).analytics.extreme.draws,1)
 console.log('PASS Extreme opt-in, authorization, guest replay, persistence')
 assert.equal((await operator('/points',{username:testUser,amount:100,request:randomUUID()})).status,403)
 assert.equal((await admin('/points',{username:testUser,amount:50,request:randomUUID()})).status,403)
 const fresh=client(p),credentials={username:'join_'+randomUUID().slice(0,8),password}
 assert.equal((await fresh('/register',credentials)).status,403)
 assert.equal((await fresh('/login',credentials)).status,401)
 await ok(admin,'/account',credentials)
 assert.equal((await admin('/account',credentials)).status,409)
 assert.equal((await fresh('/login',{...credentials,password:password+'x'})).status,401)
 await ok(fresh,'/login',credentials)
 assert.equal((await ok(fresh,'/me')).pts,1000)
 await ok(fresh,'/logout',{})
 assert.equal((await fresh('/profile')).status,401)
 console.log('PASS denied public registration, admin creation, uniqueness, invalid password and logout')
 assert.equal((await operator('/demo-reset',{})).status,403)
 const demo=await ok(guest,'/practice',{create:true})
 const request={token:demo.token,game:'aviator-spribe',stake:100,request:randomUUID()}
 const session=await ok(guest,'/practice',request)
 assert.equal((await ok(guest,'/practice',request)).id,session.id)
 assert.equal(session.pts,0)
 assert.equal((await guest('/practice',{...request,game:'k3',request:randomUUID()})).status,409)
 assert.equal((await guest('/practice',{id:session.id,token:demo.token,version:0,move:'Collect'})).status,400)
 assert.equal((await guest('/practice',{id:session.id,token:randomUUID(),version:0,move:'Collect'})).status,409)
 await ok(admin,'/demo-reset',{})
 await new Promise(r=>setTimeout(r,300))
 assert.equal((await guest('/practice',request)).status,409)
 console.log('PASS demo isolation, replay, underflow and premature collect')
 await ok(player,'/login',{username:testUser,password})
 await ok(second,'/login',{username:secondUser,password})
 assert.equal((await ok(player,'/me')).pts,1000)
 assert.equal((await player('/game/k3/start',{stake:99,request:randomUUID()})).status,400)
 const debit={username:secondUser,amount:100,reason:'Balance review',request:randomUUID()}
 assert.equal((await operator('/deduct',debit)).status,403)
 assert.equal((await admin('/deduct',debit)).status,403)
 const both=await Promise.all([ok(player,'/game/k3/start',{stake:100,request:randomUUID()}),ok(second,'/game/k3/start',{stake:100,request:randomUUID()})])
 assert.notEqual(both[0].id,both[1].id)
 assert.equal((await second('/round/'+both[0].id,{version:0,move:10})).status,404)
 for(const id of Object.keys(games)){
  const guestGame=await ok(guest,'/game/'+id)
  assert.equal(guestGame.game.template,id)
  assert.ok(guestGame.demo)
  if((await ok(player,'/me')).pts<100)await ok(player,'/refill',{})
  const first=await ok(player,'/game/'+id+'/start',{stake:100,request:randomUUID()})
  const repeated=await ok(player,'/game/'+id+'/start',{stake:100,request:first.id})
  assert.equal(first.id,repeated.id)
  let move=moves[id]
  if(id==='puzzle'){
   const b=first.state.board.indexOf(0)
   move=b%3===0?b+1:b-1
  }
  const submitted={version:0,move}
  if(id==='aviator-spribe'){
   assert.equal(first.state.phase,'WAITING')
   assert.ok(!first.state.seed&&!first.state.lifetime&&!first.expiresAt)
   assert.equal((await player('/round/'+first.id,submitted)).status,400)
   await new Promise(r=>setTimeout(r,3250))
   const results=await Promise.all([ok(player,'/round/'+first.id,submitted),ok(player,'/round/'+first.id,submitted)])
   assert.equal(results[0].reward,results[1].reward)
   assert.equal(results[0].state.phase,'SETTLED')
   assert.ok(results[0].reward>=100)
   assert.equal(require('crypto').createHash('sha256').update(results[0].state.seed).digest('hex'),first.state.commit)
   console.log('PASS flight commitment, premature denial, concurrent collect')
  }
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
 assert.equal(profile.ledger.filter(x=>x.delta===-100).length,36)
 assert.equal(profile.ledger.reduce((a,b)=>a+b.delta,0),profile.user.pts)
 const dashboard=await ok(admin,'/dashboard')
 const original=dashboard.rounds.find(x=>x.id===both[0].id)
 const correction={round:original.id,reason:'Void the test round',request:randomUUID(),result:'refund',version:original.version}
 assert.equal((await operator('/results',correction)).status,403)
 assert.equal((await admin('/results',correction)).status,403)
 const corrected=await ok(player,'/profile')
 assert.equal(corrected.user.pts,profile.user.pts)
 assert.equal((await operator('/person/'+profile.user.id)).status,403)
 assert.equal((await ok(admin,'/person/'+profile.user.id)).rounds.length,36)
 console.log('PASS staff outcome override and ledger edit denied')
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
 await ok(fresh,"/login",credentials)
 await require("./cricket.cjs")({admin,operator,guest,player:fresh,second,client,a,p,ok,password})
 console.log('PASS access control, concurrent players, replay protection, ledger reconciliation, favourite, avatar, scoreboard and session revocation')
}
run().catch(e=>{console.error(e);process.exitCode=1})
