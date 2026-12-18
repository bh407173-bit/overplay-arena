// Run on a disposable local instance. Never use production accounts or data.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const {randomBytes,randomUUID}=require('node:crypto')
const assert=require('node:assert/strict')
const root='http://127.0.0.1:'
const admin=root+process.env.ADMIN_PORT,player=root+process.env.PORT
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']})
 const errors=[]
 const a=await browser.newPage({viewport:{width:1440,height:960},timezoneId:'Asia/Kolkata'})
 const p=await browser.newPage({viewport:{width:390,height:844},timezoneId:'Asia/Kolkata',hasTouch:true,isMobile:true})
 for(const page of [a,p]){
  page.on('pageerror',e=>errors.push(e.message))
  page.on('dialog',d=>d.accept())
  page.setDefaultTimeout(9000)
 }
 async function send(page,path,data,status=200){
  const r=await page.request.post((page===a?admin:player)+'/api/'+path,{data})
  assert.equal(r.status(),status,path+' '+(r.ok()?'':await r.text()))
  return r.json()
 }
 const get=async(page,path)=>(await page.request.get((page===a?admin:player)+'/api/'+path)).json()
 const save=async(page,name)=>{
  await page.waitForTimeout(225)
  if(process.env.CAPTURES)await page.screenshot({path:process.env.CAPTURES+'/'+name+'.png'})
 }
 try{
  await send(a,'login',{username:process.env.ADMIN_USERNAME,password:process.env.ADMIN_PASSWORD})
  const account={username:'runs_'+randomUUID().slice(0,7),password:randomBytes(16).toString('hex')}
  await send(a,'account',{...account,initial:3000})
  await send(p,'login',account)
  const {id:match}=await send(a,'match',{home:'Mumbai Waves',away:'Kolkata Royals',overs:20,competition:'Premier T20',venue:'Mumbai',format:'T20',starts:new Date(Date.now()-10000).toISOString()})
  const read=async(page=a)=>(await get(page,'matches?id='+match))[0]
  const add=opts=>send(a,'challenge',{match,innings:1,over:1,rate10:15,...opts})
  await add({kind:'total',over:10,target:80,rate10:18})
  await add({kind:'over',over:4,target:10})
  await a.goto(admin+'/#cricket')
  await a.selectOption('[name=fixture]',match)
  const build=a.locator('.builder')
  const type=k=>build.locator('[data-kind="'+k+'"]').click()
  const choose=(key,n)=>build.locator('[data-'+key+'="'+n+'"]').click()
  await choose('period',1)
  await choose('target',8)
  await choose('factor',15)
  assert.match(await build.innerText(),/100 → 150 PTS/)
  assert.match(await build.innerText(),/Yes · ≥ 8/)
  for(const [width,height] of [[1440,980],[1920,1080],[1024,800],[768,1024],[430,932],[390,844],[360,740]]){
   await a.setViewportSize({width,height})
   await a.evaluate(()=>window.scrollTo(0,0))
   await save(a,'admin-'+width)
   const overflow=await a.evaluate(()=>[document.documentElement,...document.querySelectorAll('.desk-columns,.managed,.builder,.fixture-panel,.over-map,.kinds,.ratebar,.choices')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className||el.tagName))
   assert.deepEqual(overflow,[],String(width))
   if(width===390||width===1440){
    await build.evaluate(el=>el.scrollIntoView({block:'start'}))
    await save(a,'builder-'+width)
   }
  }
  console.log('PASS admin desk and challenge builder across seven viewport widths')
  const publish=async k=>{
   await build.locator('.gold').click()
   await a.locator('[data-market-kind="'+k+'"]').last().waitFor()
   await a.waitForFunction(key=>currentFixture().challenges.some(q=>q.kind===key&&q.over_no===1),k)
  }
  await publish('over')
  for(const [k,t] of [['exact',14],['ov_fours',1],['ov_sixes',1],['ov_dots',3],['ov_wickets',1]]){
   await type(k)
   await choose('period',1)
   await build.locator('[name=target]').fill(String(t))
   await choose('factor',15)
   await publish(k)
  }
  await type('total')
  await choose('period',10)
  await choose('target',80)
  assert.equal(await build.locator('.gold').isEnabled(),false)
  await build.locator('[name=innings]').selectOption('2')
  assert.equal(await build.locator('.gold').isEnabled(),true)
  await a.fill('[data-find-pick]','exactly')
  assert.equal(await a.locator('[data-market-kind]:visible').count(),1)
  await a.fill('[data-find-pick]','')
  await a.click('[data-quick=batch]')
  await a.click('[data-series]')
  assert.equal(await a.locator('.target-line').count(),19)
  console.log('PASS publish five new types, duplicate prevention, innings, search and full innings planner')
  await a.reload()
  await a.selectOption('[name=fixture]',match)
  await p.goto(player+'/#match/'+match)
  await p.click('[data-market=exact] [data-side=yes]')
  assert.match(await p.innerText('.pick-side'),/Yes = 14/)
  await save(p,'exact')
  await p.click('#pick-slip .gold')
  await p.locator('[data-market=exact] .my-pick').waitFor()
  await a.waitForFunction(()=>document.querySelector('[data-entries]').textContent==='1')
  const fixture=await read(p)
  assert.ok(fixture.challenges.every(q=>!q.totals))
  for(const k of ['ov_dots','ov_fours','ov_sixes','ov_wickets','over']){
   const q=fixture.challenges.find(x=>x.kind===k&&x.over_no===1)
   await send(p,'predict',{match,challenge:q.id,request:randomUUID(),side:'yes',stake:100,rate10:15})
  }
  await a.waitForFunction(()=>document.querySelector('[data-volume]').textContent==='600')
  assert.equal((await get(p,'me')).pts,2400)
  await p.click('[data-feed="Over events"]')
  await save(p,'events')
  const ball=async(runs,extra='legal',wicket=false)=>{
   const m=await read()
   await send(a,'ball',{match,expected:m.balls.length,revision:m.revision,extra,runs,wicket,commentary:'Practice ball'})
  }
  await ball(0,'wide')
  await p.waitForSelector('[data-market=ov_fours] .answers.locked')
  await a.waitForSelector('.over-map [data-period="1"]:disabled')
  await send(a,'challenge',{kind:'exact',match,innings:1,over:1,target:0},409)
  await send(a,'challenge',{kind:'ov_dots',match,innings:1,over:2,target:7},400)
  await add({kind:'exact',over:2,target:0})
  await ball(6,'no-ball')
  await ball(4)
  await ball(0)
  await ball(0,'legal',true)
  await ball(2)
  await ball(0)
  await ball(1)
  const result=await read(p)
  assert.equal(result.scores[0].runs,15)
  for(const q of result.challenges.filter(x=>x.mine)){
   assert.equal(q.result,q.kind==='exact'?'no':'yes',q.kind)
   assert.equal(q.mine.reward,q.kind==='exact'?0:150,q.kind)
  }
  assert.equal((await get(p,'me')).pts,3150)
  await p.waitForSelector('[data-market=ov_wickets] .answers.settled')
  await save(p,'settled')
  for(let i=0;i<6;i++)await ball(0)
  assert.equal((await read()).challenges.find(x=>x.kind==='exact'&&x.target===0).result,'yes')
  await a.reload()
  await a.selectOption('[name=fixture]',match)
  await a.click('[data-desk=tracker]')
  assert.deepEqual(await a.locator('.report-measures strong').allTextContents(),['15','1','1','1','9','2'])
  await a.setViewportSize({width:390,height:844})
  await a.locator('.desk-tabs').evaluate(el=>el.scrollIntoView({block:'start'}))
  await save(a,'tracker-390')
  assert.equal(await a.evaluate(()=>document.documentElement.scrollWidth),390)
  assert.equal(await a.locator('[data-build-over="2"]').count(),0)
  await a.click('[data-report="2"]')
  await a.click('[data-build-over="7"]')
  assert.equal(await build.locator('[name=innings]').inputValue(),'2')
  assert.equal(await build.locator('[name=over]').inputValue(),'7')
  await build.locator('[name=target]').fill('12')
  await choose('factor',18)
  await build.locator('.gold').scrollIntoViewIfNeeded()
  await save(a,'preview-390')
  await build.locator('.gold').click()
  await a.locator('.managed').filter({hasText:'Innings 2 · Over 7 only · 12+'}).waitFor()
  console.log('PASS over tracker counts, closed over protection, direct setup of innings 2 over 7 at 1.8×')
  assert.deepEqual(errors,[])
  console.log('PASS socket counts, private admin totals, first-extra lock, wide, no-ball six, fours, dots, wicket, exact vs threshold, zero-run over, 3,150 PTS final balance')
 }catch(e){
  console.error(errors,(await a.locator('.local-check,.form-error,#toast').allTextContents()).filter(Boolean))
  throw e
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
