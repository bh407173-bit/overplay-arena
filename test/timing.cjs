const assert=require('node:assert/strict')
const f=require('../flight.cjs')
for(let i=0;i<200;i++){
 const s=f.create(0),end=s.launch+s.lifetime
 assert.equal(s.launch,3000)
 assert.ok(s.lifetime>=1800&&s.lifetime<17800||s.lifetime>=24000&&s.lifetime<25000)
 assert.equal(s.lifetime,f.duration(s.seed))
 assert.equal(f.phase(s,2999),'WAITING')
 assert.throws(()=>f.step(s,'Collect',2999))
 assert.throws(()=>f.step(s,'Boost',3001))
 assert.equal(f.phase(s,3000),'RUNNING')
 assert.equal(f.phase(s,end),'FINISHED')
 assert.equal(f.step(s,'Sync',end-1).sync,true)
 assert.equal(f.step(s,'Collect',end).multiple,0)
 assert.equal(f.step(s,'Sync',end+1000).multiple,0)
 const won=f.step(s,'Collect',end-1)
 assert.equal(won.multiple,Math.floor(Math.exp((s.lifetime-1)/6000)*100)/100)
 assert.equal(f.view(won.state,end).phase,'SETTLED')
 assert.throws(()=>f.step(won.state,'Collect',end))
}
console.log('PASS 200 deadline, commitment-state and illegal-transition cases')
for(const first of ['Collect','CollectB']){
 const other=first==='Collect'?'CollectB':'Collect'
 const s={...f.create(0),positions:[{stake:100},{stake:150}]}
 assert.throws(()=>f.step(s,first,2999))
 const a=f.step(s,first,3400)
 assert.equal(a.multiple,undefined)
 assert.throws(()=>f.step(a.state,first,3550))
 const b=f.step(a.state,other,3710)
 assert.equal(b.paid,b.state.positions.reduce((n,p)=>n+p.paid,0))
 assert.equal(b.state.settled,true)
 assert.throws(()=>f.step(b.state,other,3800))
 const expired=f.step(a.state,'Sync',30000)
 assert.equal(expired.paid,a.paid)
 assert.equal(expired.state.settled,true)
}
console.log('PASS independent flight positions, reversed order, duplicate requests and partial expiry')
