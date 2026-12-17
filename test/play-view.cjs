// Run against a local arena with the default catalogue.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const {games}=require('../games.cjs')
const assert=require('node:assert/strict')
const url='http://127.0.0.1:'+process.env.PORT+'/'
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']})
 const errors=[]
 try{
  const p=await browser.newPage({viewport:{width:360,height:640},reducedMotion:'reduce'})
  p.setDefaultTimeout(10000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(url+'#games')
  await p.waitForSelector('.library .card')
  await p.locator('.providers [data-provider="Card Studio"]').click()
  await p.locator('[data-category="Simulated tables"]').click()
  await p.fill('#search','Teen')
  await p.waitForSelector('.card')
  const filters=()=>p.evaluate(()=>[location.hash,document.querySelector('#search').value,document.querySelector('#studio').value,...[...document.querySelectorAll('.providers,.categories')].map(x=>x.scrollLeft),document.querySelectorAll('.card').length])
  const before=await filters()
  await p.locator('.card').first().click()
  await p.waitForSelector('.game-title a',{timeout:4000}).catch(async e=>{
   console.log(p.url(),errors,(await p.innerText('body')).slice(0,600))
   throw e
  })
  await p.click('.game-title a')
  await p.waitForSelector('.card')
  assert.deepEqual(await filters(),before)
  await p.goto(url+'#games')
  await p.waitForFunction(()=>document.querySelectorAll('.card').length===40)
  const last=p.locator('.card').last()
  await last.scrollIntoViewIfNeeded()
  const y=await p.evaluate(()=>scrollY)
  assert.ok(y>150)
  await last.click()
  await p.waitForSelector('#play')
  await p.goBack()
  await p.waitForSelector('.card')
  assert.ok(Math.abs(y-await p.evaluate(()=>scrollY))<2)
  console.log('PASS back button, browser back, search, studio, category and scroll restoration')
  const issues=[]
  for(const [width,height] of [[360,640],[844,390]]){
   await p.setViewportSize({width,height})
   for(const id of Object.keys(games)){
    await p.goto(url+'#game/'+id)
    await p.waitForFunction(id=>current?.game.id===id&&document.querySelector('#play'),id)
    const dims=await p.evaluate(async()=>{
     for(let i=0;i<2;i++)await new Promise(requestAnimationFrame)
     const root=document.documentElement
     return [root.scrollWidth-innerWidth,root.scrollHeight-innerHeight,Math.ceil(document.querySelector('#play').getBoundingClientRect().bottom-innerHeight),...[...document.querySelectorAll('.game-area,.stage,.actions,.board-tools,.prefs')].filter(x=>x.scrollWidth-x.clientWidth>3).map(x=>x.className+' +'+(x.scrollWidth-x.clientWidth))]
    })
    if(Math.max(...dims.slice(0,3))>1||dims.length>3)issues.push([width,id,dims])
    if(process.env.CAPTURES&&['teen-patti','aviator-spribe','k3','roulette','tower','chess','rummy','ludo','extreme'].includes(id))await p.screenshot({path:process.env.CAPTURES+'/preview-'+id+'-'+width+'.png'})
   }
   console.log('Preview',width,JSON.stringify(issues.filter(([w])=>w===width)))
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(issues,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
