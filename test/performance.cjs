// Run on a private local listener with the fictional league enabled.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const root=process.env.CAPTURES||'verification/screens'
fs.mkdirSync(root,{recursive:true})
const base='http://127.0.0.1:'+process.env.PORT+'/'
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']})
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  p.setDefaultTimeout(12000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(base)
  await p.waitForSelector('.card')
  const stats=await p.evaluate(()=>({browser:navigator.userAgent,domContentMs:performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,firstViewMs:Math.round(performance.now()),resources:performance.getEntriesByType('resource').length,bytes:performance.getEntriesByType('resource').reduce((a,b)=>a+b.transferSize,0)}))
  console.log('Lobby',JSON.stringify(stats))
  async function frames(name,selector){
   const frame=await p.evaluate(async selector=>{
    const samples=[],scene=document.querySelector(selector),start=performance.now()
    let previous=start,count=0,last=''
    await new Promise(resolve=>{
     function sample(now){
      if(now<start)return requestAnimationFrame(sample)
      samples.push(now-previous);previous=now
      const value=scene.dataset.motion||scene.style.left||scene.currentTime
      if(last!==value)count++
      last=value
      if(now-start<1650)requestAnimationFrame(sample)
      else resolve()
     }
     requestAnimationFrame(sample)
    })
    samples.sort((a,b)=>a-b)
    return {frames:samples.length,changes:count,elapsedMs:Math.round(previous-start),fps:Math.round(1000*samples.length/(previous-start)),p95FrameMs:+samples[Math.floor(samples.length*.95)].toFixed(1)}
   },selector)
   console.log(name,JSON.stringify(frame))
   assert.ok(frame.changes>2)
  }
  await p.goto(base+'#cricket')
  await p.locator('.trow a').first().click()
  await p.waitForSelector('.watch-play summary')
  if(!await p.locator('.watch-play').evaluate(t=>t.open))await p.click('.watch-play summary')
  await p.waitForSelector('.replay canvas')
  await p.selectOption('[data-quality]','HD')
  await p.click('[data-replay]')
  await frames('Cricket HD','.replay canvas')
  await p.goto(base+'#game/aviator-spribe')
  await p.waitForSelector('.airliner')
  await frames('Flight HD','.airliner')
  await p.goto(base+'#game/teen-patti')
  await p.waitForFunction(()=>document.querySelector('.patti video')?.currentTime>.05)
  await frames('Dealer HD','.patti video')
  for(const [name,width] of [['Standard',540],['Ultra HD',1080],['HD',720]]){
   await p.selectOption('[data-quality]',name)
   await p.waitForFunction(w=>{const v=document.querySelector('.patti video');return v.videoWidth===w&&v.currentTime>.05&&!v.paused},width)
   console.log('PASS dealer',name,width)
  }
  await p.goto(base+'#games')
  await p.waitForSelector('.all-titles')
  let reject=true
  await p.route('**/api/game/*',async route=>{
   if(!reject)return route.continue()
   await new Promise(r=>setTimeout(r,750))
   await route.fulfill({status:503,json:{error:'Service unavailable. Please retry.'}})
  })
  for(const id of Object.keys(require('../games.cjs').games)){
   reject=true
   await p.goto(base+'#game/'+id)
   await p.waitForSelector('.skeleton')
   await p.screenshot({path:root+'/'+id+'-loading.png'})
   await p.waitForSelector('[data-retry]')
   await p.screenshot({path:root+'/'+id+'-error.png'})
   reject=false
   await p.click('[data-retry]')
   await p.waitForFunction(key=>current?.game.id===key&&!!document.querySelector('#play'),id)
   console.log('PASS 503 recovery',id)
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
