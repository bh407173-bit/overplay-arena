const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const root='http://127.0.0.1:'+process.env.PORT+'/'
const admin='http://127.0.0.1:'+process.env.ADMIN_PORT+'/'
const out=process.env.CAPTURES||'verification/local'
const widths=[320,360,390,430,768,1024,1440,1920]
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']})
 try{
  const errors=[]
  const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',timezoneId:'Asia/Kolkata'})
  p.setDefaultTimeout(20000)
  p.on('pageerror',e=>errors.push(e.message))
  let checks=0
  async function check(name,all=false){
   for(const width of widths){
    await p.setViewportSize({width,height:width<700?844:940})
    const scroll=await p.evaluate(()=>document.documentElement.scrollWidth)
    if(scroll!==width)errors.push(name+' horizontal overflow at '+width+' to '+scroll)
    checks++
    if([390,1440].includes(width)||all){
     if(name==='home')await p.evaluate(()=>{carouselPaused=true;banner=0;updateBanner()})
     await p.screenshot({path:out+'/'+name+'-'+width+'.jpg',quality:88})
    }
   }
   console.log('CHECK',name,checks,errors.length)
  }
  await p.goto(root)
  await p.waitForSelector('.library .card')
  await p.evaluate(()=>document.fonts.ready)
  await check('home',true)
  await p.goto(root+'#cricket')
  await p.waitForSelector('.compact-cricket')
  await check('cricket-lobby',true)
  const match=await p.evaluate(()=>fixtures.find(m=>m.balls.length&&m.status==='live')?.id||fixtures[0].id)
  await p.goto(root+'#match/'+match)
  await p.waitForSelector('.watch-play')
  await p.evaluate(()=>document.querySelector('.watch-play').open=true)
  await check('match',true)
  for(const id of ['games','history','profile','points','privacy']){
   await p.goto(root+'#'+id)
   await p.waitForFunction(id=>route()===id&&!document.querySelector('.watch-play'),id)
   await p.waitForTimeout(160)
   await check(id)
  }
  const games=await p.evaluate(()=>lobby.games.map(g=>g.id))
  assert.equal(games.length,40)
  if(!process.env.SKIP_CATALOG)for(const id of games){
   await p.goto(root+'#game/'+id)
   await p.waitForFunction(id=>current?.game.id===id&&document.querySelector('#play'),id)
   await check(id)
  }
  assert.equal((await p.request.post(admin+'api/login',{data:{username:process.env.ADMIN_USERNAME,password:process.env.ADMIN_PASSWORD}})).status(),200)
  await p.goto(admin+'#dashboard')
  await p.waitForSelector('.admin-nav a')
  for(const h of await p.locator('.admin-nav a').evaluateAll(aa=>aa.map(x=>x.hash))){
   await p.goto(admin+h)
   await p.waitForSelector('.admin-nav a[href="'+h+'"][aria-current=page]')
   await check('admin-'+h.slice(1))
  }
  assert.deepEqual(errors,[])
  console.log('PASS',checks,'viewport checks. No horizontal page overflow or uncaught exceptions')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
