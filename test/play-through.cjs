// Exercise one complete game per server engine, using each game's public state.
const {games,init,view,step}=require('../games.cjs')
const {Chess}=require('chess.js')
const assert=require('node:assert/strict')
function solution(board){
 const q=[[board,[]]],keys=new Set([board.join('')])
 for(let i=0;i<q.length;i++){
  const [v,path]=q[i],n=v.indexOf(0)
  if(v.join('')==='123456780')return path
  for(const a of [n+1,n-1,n+3,n-3]){
   if(a<0||a>8||Math.abs(a-n)===1&&Math.floor(a/3)!==Math.floor(n/3))continue
   const next=v.slice();next[n]=v[a];next[a]=0
   const key=next.join('')
   if(keys.has(key))continue
   keys.add(key);q.push([next,[...path,a]])
  }
 }
 throw Error('No solution')
}
const single={k3:11,'5d':2,spin:'Gold',trx:0,fishing:0,plinko:3,snakes:'Roll',rps:1,cricket:1,'super-over':2,penalty:1,fruit:[1,2],wheel:1,limbo:2,'dragon-tiger':'Tiger',blackjack:'Stand',slots:'Spin','open-cards':0,'patti-duel':1,'andar-bahar':0,baccarat:'Banker',roulette:0,'one-day':1,'lucky-seven':1,quiz:0,scripted:'Next',extreme:'Reveal'}
const paths={flight:['Climb','Land'],'teen-patti':['Peek','Show'],'chicken-road-2':['Cross','Collect'],tower:[2,'Collect'],mines:[0,'Collect'],coinflip:['Tails','Collect'],vortex:['Dive','Collect']}
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const dir=process.env.CAPTURES||'verification/screens'
require('node:fs').mkdirSync(dir,{recursive:true})
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']})
 const errors=[]
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
  page.setDefaultTimeout(9500)
  page.on('pageerror',e=>errors.push(e.message))
  for(const id of Object.keys(games)){
   if(process.env.ONLY&&!process.env.ONLY.split(',').includes(id))continue
   try{
    await page.goto('http://127.0.0.1:'+process.env.PORT+'/?play='+id+'#game/'+id)
    await page.click('#play')
    await page.waitForFunction(()=>current?.round&&!pending)
    const at=async()=>page.evaluate(()=>current.round)
    if(id==='puzzle')paths.puzzle=solution((await at()).state.board)
    let n=0
    for(;n<200;n++){
     const round=await at(),s=round.state
     if(round.done)break
     const tile=i=>page.locator('[data-tile="'+i+'"]').evaluate(b=>b.click())
     let action=paths[id]?.[n]??single[id]
     if(id==='chess'){
      const list=new Chess(s.fen).moves({verbose:true})
      const m=list.find(x=>x.captured)||list[0]
      const square=k=>(8-Number(k[1]))*8+k.charCodeAt(0)-97
      await tile(square(m.from));await tile(square(m.to))
     }else if(id==='fruit'){await tile(0);await tile(1)}
     else if(id==='memory')await tile(s.board.findIndex(x=>x==null))
     else if(id==='puzzle')await tile(action)
     else if(id==='mines'&&!n)await tile(0)
     else if(id==='aviator-spribe'){await page.click('.cashout:enabled')}
     else{
      if(id==='ludo')action=s.player.findIndex(x=>x<16)
      if(id==='rummy')action=s.hand.length===3?'Draw':1
      await page.locator('[data-move='+JSON.stringify(JSON.stringify(action))+']').first().evaluate(b=>b.click())
     }
     await page.waitForFunction(i=>current.round?.version>i&&!pending,n)
    }
    const final=await at()
    assert.ok(final.done&&final.reward>=0)
    await page.waitForSelector('.finish-bar,.flight-result')
    await page.locator('.game-area').scrollIntoViewIfNeeded()
    await page.screenshot({path:dir+'/'+id+'-settled-390.png'})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=390))
    console.log('PASS result',id,n,'moves')
   }catch(e){errors.push([id,e.message.slice(0,120)]);console.error('FAIL',errors.at(-1))}
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
