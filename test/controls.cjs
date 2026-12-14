// Additional first-turn choices on an isolated local service.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const assert=require('node:assert/strict')
const range=(n,b=0)=>Array.from({length:n},(_,i)=>i+b)
const options={
 'one-day':[0,1],'lucky-seven':[0,1,2],quiz:[0,1,2],scripted:['Next'],
 baccarat:['Player','Banker','Tie'],roulette:['Red','Black','Odd','Even',0,1,36],
 'dragon-tiger':['Dragon','Tiger','Tie'],'open-cards':[0,1],'patti-duel':[0,1],
 'andar-bahar':[0,1],limbo:[1.5,2,3,5,10,20],rps:[0,1,2],cricket:[0,1,2],
 'super-over':[0,1,2],penalty:[0,1,2],plinko:[3,4,5],fishing:[0,1,2],
 spin:['Red','Black','Gold'],tower:[0,1,2],ludo:[0,1],coinflip:['Heads','Tails'],
 rummy:['Draw','Take discard'],wheel:range(6,1),trx:range(10),'5d':range(10),k3:range(16,3),
 blackjack:['Hit','Stand'],'teen-patti':['Peek','Show']
}
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']})
 const errors=[]
 let count=0
 try{
  const p=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
  p.setDefaultTimeout(5500)
  p.on('pageerror',e=>errors.push(e.message))
  for(const [game,choices] of Object.entries(options)){
   for(const choice of choices){
    try{
     for(let attempt=0;attempt<4;attempt++){
      await p.goto('http://127.0.0.1:'+process.env.PORT+'/?case='+count+'-'+attempt+'#game/'+game)
      await p.click('#play')
      await p.waitForFunction(()=>practice&&current.round&&!pending)
      if(game!=='blackjack'||choice!=='Hit'||await p.evaluate(()=>current.round.state.total<21))break
     }
     const move=async x=>{
      const moveButton=p.locator('[data-move='+JSON.stringify(JSON.stringify(x))+']').first()
      const before=await p.evaluate(()=>current.round.version)
      await moveButton.click()
      await p.waitForFunction(v=>current.round.version===v+1&&!pending,before)
      count++
     }
     await move(choice)
     if(game==='rummy')await move(2)
     if(game==='teen-patti'&&choice==='Peek')await move('Fold')
     if(['coinflip','tower'].includes(game)&&await p.evaluate(()=>!current.round.done))await move('Collect')
     assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=360))
    }catch(e){errors.push([game,choice,e.message.slice(0,200)])}
   }
   console.log(game,count,'actions',errors.length,'errors')
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()
