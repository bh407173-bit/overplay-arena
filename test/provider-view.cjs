const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const assert=require('node:assert/strict')
const root='http://127.0.0.1:'+process.env.PORT+'/'
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']})
 try{
  const p=await browser.newPage({viewport:{width:320,height:740}})
  const now=new Date().toISOString()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/api/lobby',async route=>{
   const result=await route.fetch()
   await route.fulfill({json:{...await result.json(),scoreFeed:true}})
  })
  let lost=false
  await p.route('**/api/scores',route=>lost?route.abort():route.fulfill({json:{
   received:Date.now(),source:'QA fixture only',matches:[{
    id:'qa',status:'live',venue:'Test ground',competition:'QA Cup',starts:now,updated:now,
    teams:[{name:'North',score:'6/1'},{name:'South',score:'—'}],
    scorecard:['Six runs'],commentary:['Test <b>ball</b>'],summary:'Fixture for UI tests only'
   }]
  }}))
  await p.goto(root+'#cricket')
  await p.click('.feed-link')
  await p.waitForSelector('a.score-item')
  await p.fill('#score-search','missing')
  await p.getByText('No scores available for this view.').waitFor()
  await p.fill('#score-search','South')
  await p.selectOption('#score-competition','QA Cup')
  await p.click('.score-item')
  await p.getByText('Test <b>ball</b>',{exact:true}).waitFor()
  assert.equal(await p.locator('.provider-line b,[data-predict]').count(),0)
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320)
  lost=true
  await p.click('[data-update-scores]')
  await p.getByText(/Provider disconnected/).waitFor()
  assert.equal(await p.locator('.score-item').count(),0)
  lost=false
  await p.click('[data-update-scores]')
  await p.getByText('Six runs',{exact:true}).waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS mock feed at 320px, league filter, search, safe text, match page, disconnect, retry and practice separation')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
