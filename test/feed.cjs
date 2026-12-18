const assert=require('node:assert/strict')
const {provider}=require('../feed.cjs')
const {mock}=require('node:test')
;(async()=>{
 const env={CRICKET_FEED_URL:'https://scores.invalid/fixtures',CRICKET_FEED_TOKEN:'test-token'}
 const now=new Date().toISOString()
 const match={id:'test_fixture',status:'live',starts:now,updated:now,teams:[{name:'Test A',score:'8/1'},{name:'Test B'}],venue:'Test venue',competition:'Test series',commentary:['One'],scorecard:['Test A 8/1'],private:'discard me'}
 let reads=0
 const request=async(url,options)=>{
  assert.equal(options.headers.Authorization,'Bearer '+env.CRICKET_FEED_TOKEN)
  assert.equal(options.redirect,'error')
  if(++reads>1)throw Error('provider down')
  return Response.json({matches:[match],source:'Isolated QA'})
 }
 assert.equal(provider({}),null)
 assert.throws(()=>provider({CRICKET_FEED_URL:'http://invalid.test/'}))
 const scores=provider(env,request)
 const [first]=await Promise.all([scores(),scores(),scores()])
 assert.equal(reads,1)
 assert.equal(first.matches[0].status,'live')
 assert.equal(first.matches[0].private,undefined)
 const expired=provider(env,async()=>Response.json({source:'QA',matches:[{...match,updated:'2020-01-01T00:00:00Z'}]}))
 assert.equal((await expired()).matches[0].status,'delayed')
 for(const raw of [{matches:[match,match],source:'QA'},{matches:[{...match,teams:[]}],source:'QA'}]){
  assert.equal((await provider(env,async()=>Response.json(raw))()).offline,true)
 }
 const time=Date.now()
 const clock=mock.method(Date,'now',()=>time+25000)
 const lost=await scores()
 assert.ok(lost.offline)
 assert.equal(lost.matches[0].status,'delayed')
 clock.mock.mockImplementation(()=>time+125000)
 assert.equal((await scores()).matches.length,0)
 mock.restoreAll()
 console.log('PASS provider TLS, bearer authorization, cache coalescing, validation, stale-data labelling and expiry')
})().catch(e=>{console.error(e);process.exitCode=1})
