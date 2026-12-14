// Capture real, isolated guest rounds. Run against a disposable server only.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const assert=require('node:assert/strict')
const {games}=require('../games.cjs')
const fs=require('node:fs')
const root=process.env.CAPTURES||'verification/screens'
const base='http://127.0.0.1:'+process.env.PORT+'/'
const url=id=>base+'#game/'+id
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']})
 const failures=[]
 fs.mkdirSync(root,{recursive:true})
 try{
  for(const w of [390,1440]){
   const p=await b.newPage({viewport:{width:w,height:w===390?844:945},isMobile:w===390,hasTouch:w===390})
   p.setDefaultTimeout(9500)
   p.on('pageerror',e=>failures.push(e.message))
   const capture=async name=>p.screenshot({path:root+'/'+name+'-'+w+'.png',timeout:6500})
   await p.goto(base)
   await p.waitForSelector('.card')
   await capture('home')
   await p.click('[data-provider="Card Studio"]')
   assert.equal(await p.locator('.card').count(),5)
   await p.goto(base+'#games')
   await p.waitForSelector('.all-titles')
   await capture('library')
   for(const id of Object.keys(games)){
    try{
     await p.goto(url(id))
     await p.reload()
     await p.waitForFunction(id=>current?.game.id===id&&!!document.querySelector('#play'),id)
     await p.click('#play')
     await p.waitForFunction(()=>practice&&current?.round?.id&&!pending)
     if(id==='teen-patti')await p.waitForSelector('.patti:not(.dealing)')
     if(id==='aviator-spribe'){
      assert.ok(await p.isDisabled('.cashout'))
      await p.click('[data-wide]')
      await p.waitForSelector('.cinema')
      await p.click('[data-wide]')
      await p.waitForSelector('.cashout:enabled')
     }
     if(id==='tower'||id==='roulette')await p.locator('.game-area').scrollIntoViewIfNeeded()
     await p.waitForTimeout(id==='aviator-spribe'?840:460)
     const dims=await p.evaluate(()=>[document.documentElement.scrollWidth,...Array.from(document.querySelectorAll('.stage,.choices,.game-area')).filter(e=>e.scrollWidth-e.clientWidth>3).map(e=>e.className+' +'+(e.scrollWidth-e.clientWidth))])
     await capture(id)
     if(dims.length>1||dims[0]>w)failures.push([w,id,dims])
     if(id==='chess'||id==='fruit'){
      for(const i of id==='chess'?[52,36]:[0,1])await p.click('[data-tile="'+i+'"]')
     }else if(id==='puzzle'){
      const n=await p.evaluate(()=>current.round.state.board.indexOf(0))
      await p.click('[data-tile="'+(n%3?n-1:n+1)+'"]')
     }else{
      const target=p.locator('.game-area [data-move]:enabled, .game-area [data-tile]:enabled').first()
      await target.click()
     }
     await p.waitForFunction(()=>current.round?.version>0&&!pending)
     if(id==='teen-patti'){
      await p.getByRole('button',{name:'Show',exact:true}).click()
      await p.waitForSelector('.winner')
     }
     if(['one-day','lucky-seven','teen-patti','extreme','roulette','baccarat','patti-duel','dragon-tiger','andar-bahar','plinko'].includes(id)){
      await p.waitForTimeout(id==='roulette'?1800:700);await capture(id+'-result')
     }
     console.log('PASS',w,id)
    }catch(e){failures.push([w,id,e.message.slice(0,180)]);console.log('ERROR',w,id,e.message.slice(0,130))}
   }
   await p.close()
  }
 }finally{await b.close()}
 console.log('Issues',JSON.stringify(failures))
 assert.deepEqual(failures,[])
})()
