// Run on a disposable local server. Check natural viewport dimensions before scrolling.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const {games}=require('../games.cjs')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']})
 try{
  const p=await browser.newPage()
  const failures=[]
  p.on('pageerror',err=>failures.push(err.message))
  p.setDefaultTimeout(7000)
  await p.goto('http://127.0.0.1:'+process.env.PORT)
  await p.waitForSelector('.card')
  let checks=0
  for(const id of Object.keys(games)){
   await p.evaluate(id=>location.hash='game/'+id,id)
   await p.waitForFunction(id=>current?.game?.id===id&&document.querySelector('#play'),id)
   for(const [width,height] of [[360,740],[390,844],[430,932],[768,1024],[1024,768],[1440,945],[1920,1080]]){
    await p.setViewportSize({width,height})
    const delta=await p.evaluate(async()=>{
     for(let i=0;i<3;i++)await new Promise(requestAnimationFrame)
     const root=document.documentElement,rect=document.querySelector('#play').getBoundingClientRect()
     return [root.scrollWidth-innerWidth,root.scrollHeight-innerHeight,Math.ceil(rect.bottom-innerHeight)]
    })
    if(Math.max(...delta)>1)failures.push([id,width,...delta])
    checks++
   }
   for(const key of ['rules','history']){
    await p.click('[data-info="'+key+'"]')
    await p.waitForSelector('#game-info[open] section')
    await p.click('#game-info button[aria-label=Close]')
    assert.equal(await p.locator('#game-info').isVisible(),false)
   }
  }
  console.log(checks,'layouts,',Object.keys(games).length,'pairs of rules/history controls',JSON.stringify(failures))
  assert.deepEqual(failures,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
