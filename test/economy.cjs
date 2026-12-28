const assert=require('node:assert/strict')
const {randomBytes,randomUUID}=require('node:crypto')
const {games}=require('../games.cjs')
function client(port){
 let cookie=''
 return async(path,body)=>{
  const r=await fetch('http://127.0.0.1:'+port+'/api'+path,{headers:{cookie,'Content-Type':'application/json'},...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)})})
  if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
  return {status:r.status,data:await r.json()}
 }
}
async function ok(c,path,body){const res=await c(path,body);assert.equal(res.status,200,JSON.stringify({path,...res}));return res.data}
const ec=require('../economy.cjs'),flight=require('../flight.cjs')
const {accept}=require('../economy-store.cjs')
const term={mode:'target',rev:1,cap:1000000,bps:500}
const hex=n=>n.toString(16).padStart(8,'0')
function math(){
 let lines=0
 for(const id of Object.keys(games)){
  assert.ok(ec.info[id],id)
  const t=ec.targetable(id)?term:{...term,mode:'margin'}
  for(const m of ec.distributions[id]||[]){
   assert.ok(m.win>0&&m.win<=m.total,id)
   let expected=0
   for(const [base,w] of m.weights){
    const payout=ec.price(t,100,base,m)
    assert.ok(Number.isInteger(payout)&&payout>=0&&payout<=t.cap,id)
    if(id==='aviator-spribe')assert.equal(ec.price.flight(t,100,base,m.key),payout)
    if(id!=='aviator-spribe'&&m.normalize){
     const state={level:m.key,open:{length:m.key}}
     const r=ec.compute({economy:t,stake:100,template:id,state:{},reward:0},{state,multiple:base/100},m.key==='number'?7:m.key)
     assert.equal(r.reward,payout,id+' '+m.key)
    }
    if(m.normalize)expected+=ec.price({...t,cap:1e12},100,base,m)*w/m.total
   }
   if(m.normalize)assert.ok(expected>93.99999&&expected<=95.00001,id+' '+expected)
   lines++
  }
 }
 assert.equal(ec.price(null,100,555),555)
 assert.equal(ec.price({...term,mode:'margin'},100,201),195)
 assert.throws(()=>accept(term,{policyRev:1},1000001))
 let hits=0
 for(let i=0;i<1000;i++)hits+=flight.duration(hex(i)+hex(500))>23472
 assert.equal(hits,1)
 assert.equal(flight.duration(hex(4294967000)+hex(0)),null)
 assert.equal(flight.duration(hex(1)+hex(4294960000)),null)
 assert.equal(flight.duration(hex(0)+hex(999)),24999)
 assert.equal(flight.duration(hex(999)+hex(15999)),17799)
 assert.equal(ec.price.survivors(23473),16000)
 assert.equal(ec.price.survivors(24999),0)
 for(const mode of ['margin','target']){
  const round={stake:200,template:'aviator-spribe',reward:0,economy:{...term,mode,cap:245},state:{...flight.create(0),lifetime:17000,positions:[{stake:100},{stake:100}]}}
  for(const [index,move] of ['CollectB','Collect'].entries()){
   const result=flight.step(structuredClone(round.state),move,10000+index)
   const {reward,done}=ec.compute(round,result,move)
   assert.equal(done,!!index)
   assert.ok(reward>=round.reward&&reward<=245)
   Object.assign(round,{reward,state:result.state})
  }
  assert.equal(round.reward,245)
 }
 console.log('PASS probability and payout tables',lines,'lines, 1/1000 flight, both shared-cap modes')
}
async function run(){
 math()
 if(process.env.NODE_ENV!=='test')return
 const guest=client(process.env.PORT),owner=client(process.env.ADMIN_PORT),staff=client(process.env.ADMIN_PORT),player=client(process.env.PORT)
 await ok(owner,'/login',{username:process.env.ADMIN_USERNAME,password:process.env.ADMIN_PASSWORD})
 for(const [role,c] of [['operator',staff],['player',player]]){
  const acct={username:'econ_'+randomUUID().slice(0,8),password:randomBytes(12).toString('hex')}
  await ok(owner,'/account',{...acct,role})
  await ok(c,'/login',acct)
 }
 assert.equal((await staff('/economy')).status,403)
 assert.equal((await player('/economy')).status,404)
 const before=await ok(owner,'/economy')
 assert.equal(before.games.length,41)
 const id='economy-clone'
 await ok(owner,'/catalog',{id,template:'k3',name:'Disabled dice',enabled:false,position:98})
 const search=async game=>(await ok(owner,'/economy')).games.find(x=>x.id===game)
 assert.equal((await search(id)).targetable,true)
 const policy={...term,game:id,rev:0,note:'Initial validation'}
 assert.equal((await staff('/economy',policy)).status,403)
 for(const invalid of [{bps:-1},{cap:99},{cap:1000001},{note:' '},{game:'chess'},{game:'scripted',mode:'margin'}])assert.equal((await owner('/economy',{...policy,...invalid})).status,400)
 const responses=await Promise.all([owner('/economy',policy),owner('/economy',policy)])
 assert.deepEqual(responses.map(r=>r.status).sort(),[200,409])
 assert.equal((await search(id)).rev,1)
 assert.equal((await search('k3')).rev,0)
 const start={stake:100,request:randomUUID()}
 const round=await ok(player,'/game/k3/start',start)
 await ok(owner,'/economy',{...policy,game:'k3',cap:144})
 assert.equal((await ok(player,'/game/k3')).activeEconomy.rev,0)
 const action={move:11,version:0}
 const prev=await ok(player,'/round/'+round.id,action)
 assert.equal(prev.reward,prev.won?500:0)
 assert.equal((await player('/game/k3/start',{...start,request:randomUUID()})).status,409)
 const req={...start,request:randomUUID(),policyRev:1}
 const fresh=await ok(player,'/game/k3/start',req)
 assert.equal(fresh.economy.cap,144)
 const receipt=await ok(player,'/round/'+fresh.id,action)
 assert.equal(receipt.reward,receipt.won?144:0)
 assert.equal(JSON.parse((await ok(player,'/receipt/'+fresh.id)).record).economy.bps,500)
 assert.equal((await search('k3')).current.settled,1)
 console.log('PASS owner only, disabled clones, stale and concurrent revisions, snapshots and receipts')
 const demo=await ok(guest,'/practice',{create:true})
 const budget={...req,game:'k3',token:demo.token}
 const entries=await Promise.all([ok(guest,'/practice',budget),ok(guest,'/practice',budget)])
 assert.equal(entries[0].id,entries[1].id)
 const move={...action,id:entries[0].id,token:demo.token}
 const answers=await Promise.all([ok(guest,'/practice',move),ok(guest,'/practice',move)])
 assert.equal(answers[0].pts,answers[1].pts)
 assert.equal(answers[0].pts,answers[0].won?144:0)
 const cricket={...policy,game:'@picks',mode:'margin',cap:142}
 await ok(owner,'/economy',cricket)
 const {id:match}=await ok(owner,'/match',{home:'Sun XI',away:'Star XI',overs:5,format:'T20',addToss:'on',tossRate:15,starts:new Date(Date.now()+3600000).toISOString()})
 const q=(await ok(player,'/matches?id='+match))[0].challenges.find(x=>x.kind==='toss')
 assert.equal(q.economy.rev,1)
 const pick={side:'home',challenge:q.id,match,rate10:15,stake:100,gate:0,marketGate:0,request:randomUUID()}
 assert.equal((await player('/predict',pick)).status,409)
 const practice=await ok(guest,'/practice',{create:true})
 await ok(guest,'/practice',{...pick,token:practice.token,pick:true,policyRev:1})
 await ok(player,'/predict',{...pick,policyRev:1})
 await ok(owner,'/economy',{...cricket,rev:1,cap:1000})
 await ok(owner,'/toss',{match,side:'home',decision:'bat',revision:0})
 const settled=(await ok(player,'/matches?id='+match))[0].challenges.find(x=>x.kind==='toss')
 assert.equal(settled.mine.reward,142)
 assert.equal(settled.economy.rev,1)
 for(let i=0;i<2;i++)assert.equal((await ok(guest,'/practice',{token:practice.token,settle:q.id})).pts,142)
 const after=await ok(owner,'/economy')
 assert.equal(after.guest.starts-before.guest.starts,2)
 assert.equal(after.guest.settled-before.guest.settled,2)
 assert.equal(after.audit.length-before.audit.length,4)
 assert.equal(after.totals.spent-before.totals.spent,300)
 assert.equal(after.totals.returned-before.totals.returned,142+prev.reward+receipt.reward)
 console.log('PASS guest journal, duplicate prevention, locked match pricing, changes audited, RTP reconciliation')
}
run().catch(err=>{console.error(err);process.exitCode=1})
