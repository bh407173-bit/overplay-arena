// Only start practice rounds on a disposable local server.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const {games}=require('../games.cjs')
const assert=require('node:assert/strict')
const dir=process.env.CAPTURES
const sizes=[[390,844],[360,640],[844,390],[1440,945]]
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']})
 const issues=[]
 try{
  const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
  p.on('pageerror',e=>issues.push(e.message))
  p.setDefaultTimeout(12000)
  for(const id of Object.keys(games)){
   if(process.env.ONLY&&!process.env.ONLY.split(',').includes(id))continue
   await p.setViewportSize({width:390,height:844})
   await p.goto('http://127.0.0.1:'+process.env.PORT+'/?fit='+id+'#game/'+id)
   await p.click('#play')
   await p.waitForFunction(()=>current?.round&&!pending)
   for(const [width,height] of sizes){
    await p.setViewportSize({width,height})
    const checks=await p.evaluate(async()=>{
     for(let n=0;n<2;n++)await new Promise(requestAnimationFrame)
     const root=document.documentElement
     const errors=[root.scrollWidth-innerWidth,root.scrollHeight-innerHeight]
     for(const x of document.querySelectorAll('.game-area,.stage,.choices,.actions,.air-tools,.board-tools,.prefs,.number-felt')){
      if(x.scrollWidth-x.clientWidth>3)errors.push(x.className+' +'+(x.scrollWidth-x.clientWidth))
     }
     return errors
    })
    if(checks.length>2||Math.max(...checks)>1){issues.push([id,width,checks]);console.log('Issue',id,width,checks)}
    if(dir&&(width===390||width===1440||['roulette','extreme','aviator-spribe','teen-patti','k3','tower','patti-duel'].includes(id)))await p.screenshot({path:dir+'/active-'+id+'-'+width+'.png'})
   }
   console.log('Checked',id)
  }
  console.log('Issues',JSON.stringify(issues))
  assert.deepEqual(issues,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
