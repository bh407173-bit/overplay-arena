// Isolated renderer tests only. Inject synthetic draw inputs into a separate canvas.
// No fixtures or scores are changed. The real-time path runs in match-centre.cjs.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const dest=process.env.CAPTURES||'verification/screens'
fs.mkdirSync(dest,{recursive:true})
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']})
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  await page.goto('http://127.0.0.1:'+process.env.PORT+'/#cricket')
  await page.waitForSelector('.trow')
  for(const [key,runs,wicket,caught,sec,label] of [
   ['release',0,false,false,.92,''],['drive',4,false,false,1.72,''],
   ['catch',0,true,true,2.81,'CAUGHT'],['wicket',0,true,false,3.2,'WICKET'],
   ['four',4,false,false,3.2,'FOUR'],['six',6,false,false,3.2,'SIX'],
   ['dot',0,false,false,3.2,'DOT BALL'],['over',1,false,false,4.1,'OVER END']
  ]){
   const {png,words,bails}=await page.evaluate(({runs,wicket,caught,sec})=>{
    const canvas=document.createElement('canvas')
    document.body.append(canvas)
    const ctx=canvas.getContext('2d'),words=[]
    const print=ctx.fillText.bind(ctx)
    const paths=[],move=ctx.moveTo.bind(ctx)
    ctx.moveTo=(x,y)=>{if(ctx.strokeStyle==='#ffffff'&&ctx.lineWidth===3)paths.push([x,y]);move(x,y)}
    ctx.fillText=(txt,...rest)=>{words.push(txt);print(txt,...rest)}
    const raf=window.requestAnimationFrame,previous=quality
    try{
     quality='HD'
     document.body.classList.add('big-pitch')
     let render
     window.requestAnimationFrame=cb=>{render=cb;return 0}
     playBall(canvas,{balls:[{id:3,ball:6,extra:'legal',runs,wicket,caught}]})
     render(performance.now()+sec*1000)
     const bails=paths[0]
     return {png:canvas.toDataURL('image/png').split(',')[1],words,bails}
    }finally{
     quality=previous;window.requestAnimationFrame=raf;canvas.remove();document.body.classList.remove('big-pitch')
    }
   },{runs,wicket,caught,sec})
   if(label)assert.ok(words.includes(label))
   assert.ok(png.length>40000)
   if(caught)assert.deepEqual(bails,[444,205])
   if(key==='wicket')assert.deepEqual(bails,[492,185])
   fs.writeFileSync(dest+'/replay-'+key+'.png',Buffer.from(png,'base64'))
   console.log('PASS replay',key,label,'far bail position',bails)
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
